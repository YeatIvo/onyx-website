/* Onyx outside claude.ai: gives the app the same window.claude interface it uses inside claude.ai,
   but the AI runs through our own server (/api/claude) and downloads are normal browser downloads. */
(function(){
  window.ONYX_STANDALONE = true;
  function err(code, message, text){ var e = new Error(message || code); e.code = code; if (text) e.text = text; return e; }
  function accessCode(){ try { return localStorage.getItem('onyx.key') || ''; } catch(e){ return ''; } }
  function parseJson(text){
    var t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(t); } catch(e){}
    var a = t.search(/[\{\[]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (a >= 0 && b > a){ try { return JSON.parse(t.slice(a, b + 1)); } catch(e){} }
    throw err('invalid_json', 'The answer was not valid JSON.', text);
  }
  function run(input, opts){
    opts = opts || {};
    var prompt = typeof input === 'string' ? input : (input || []).map(function(m){ return m.content; }).join('\n\n');
    var text = '', cut = false, no = false;
    return fetch('/api/claude', {
      method:'POST', signal:opts.signal,
      headers:{'content-type':'application/json', 'x-onyx-code':accessCode()},
      body:JSON.stringify({prompt:prompt, tier:opts.modelTier || 'default'})
    }).then(function(res){
      if (!res.ok){
        return res.json().catch(function(){ return {}; }).then(function(j){
          var c = j.error || 'upstream_error';
          if (res.status === 401 || res.status === 403) c = 'not_granted';
          if (res.status === 429) c = 'rate_limited';
          throw err(c, 'AI request failed (' + res.status + ')');
        });
      }
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = '';
      function pump(){
        return reader.read().then(function(r){
          if (r.done){ if (no) throw err('refused', 'Refused', text); if (!text) throw err('empty_completion', 'Empty answer'); return {text:text, truncated:cut}; }
          buf += dec.decode(r.value, {stream:true});
          var parts = buf.split('\n\n'); buf = parts.pop();
          for (var i = 0; i < parts.length; i++){
            var line = parts[i].split('\n').filter(function(l){ return l.indexOf('data:') === 0; }).map(function(l){ return l.slice(5).trim(); }).join('');
            if (!line) continue;
            var ev; try { ev = JSON.parse(line); } catch(e){ continue; }
            if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta'){
              text += ev.delta.text;
              if (opts.onText) try { opts.onText({text:text, delta:ev.delta.text}); } catch(e){}
            } else if (ev.type === 'message_delta' && ev.delta){
              if (ev.delta.stop_reason === 'max_tokens') cut = true; if (ev.delta.stop_reason === 'refusal') no = true;
            } else if (ev.type === 'error'){
              throw err(ev.error && ev.error.type === 'overloaded_error' ? 'rate_limited' : 'upstream_error', ev.error && ev.error.message, text);
            }
          }
          return pump();
        });
      }
      return pump();
    }, function(e){
      if (e && e.name === 'AbortError') throw err('cancelled', 'Cancelled');
      throw err('upstream_error', 'Network error');
    }).catch(function(e){
      if (e && e.name === 'AbortError') throw err('cancelled', 'Cancelled', text);
      throw e;
    });
  }
  var sample = function(input, opts){ return run(input, opts); };
  sample.json = function(input, opts){ return run(input, opts).then(function(r){ return parseJson(r.text); }); };
  sample.limits = function(){ return Promise.resolve({images:false}); };
  var downloads = {
    save: function(o){
      try {
        var url = URL.createObjectURL(o.data instanceof Blob ? o.data : new Blob([o.data]));
        var a = document.createElement('a'); a.href = url; a.download = o.filename || 'onyx-download'; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
        return Promise.resolve();
      } catch(e){ return Promise.reject(err('error', 'Download failed')); }
    }
  };
  window.claude = {use:function(name){
    if (name === 'sample') return fetch('/api/claude', {headers:{'x-onyx-code':accessCode()}, cache:'no-store'}).then(function(r){ return r.ok ? r.json() : {}; }).then(function(j){ return j.ready && j.access ? sample : null; }, function(){ return null; });
    if (name === 'downloads') return Promise.resolve(downloads);
    return Promise.resolve(null);
  }};
})();
