/* Onyx hero book. Model: onyx-book.glb (made in Blender). Needs three.js r128 and GLTFLoader.js.
   The model is stored closed. Each frame this script bends the cover and the pages in cross-section:
     beta  angle of the front cover (0 closed, about 180 degrees open)
     psi   angle of the spine (0 closed, 90 degrees open flat)
     theta angle of one page bundle between the back (0) and the front cover (beta)
   Pages run on circles around the joints, so bundles never cut through each other. */
(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.THREE || !THREE.GLTFLoader) return;
  var heroEl = document.querySelector('.hero-obj'), makeEl = document.querySelector('.art-obj'), makeSec = document.querySelector('.make');
  if (!heroEl || !makeEl || !makeSec) return;
  var canvas = document.createElement('canvas');
  canvas.className = 'book3d'; canvas.setAttribute('aria-hidden','true');
  var renderer;
  try { renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true, alpha:true}); } catch(e){ return; }
  if (!renderer.getContext()) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = .92;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  /* studio: large softbox top left, cool strip right, low fill */
  (function(){
    var env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({color:0x2a3038, side:THREE.BackSide})));
    function panel(w, h, color, gain, x, y, z){
      var m = new THREE.MeshBasicMaterial({color:color, side:THREE.DoubleSide}); m.color.multiplyScalar(gain);
      var p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p);
    }
    panel(11, 7, 0xffffff, 2.6, -7, 7, 9);
    panel(3, 14, 0xbfeaff, 2.2, 11, 1, 1);
    panel(3, 12, 0xbfeaff, 1.6, -12, 0, -3);
    panel(14, 3, 0x8c98a8, 1, 0, -9, 6);
    var pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, .03).texture;
    pm.dispose();
  })();
  var key = new THREE.DirectionalLight(0xffffff, .6);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 4;
  scene.add(key); scene.add(key.target);
  var rim = new THREE.DirectionalLight(0x9fdcff, .8); rim.position.set(5, 2, -3); scene.add(rim);

  function tex(w, h, draw){
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.flipY = false; /* glTF texture direction */
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  /* the pages show a real spread of an Onyx e-book, in the page language */
  function LB(sx){ return window.I18N ? I18N.bt(sx, I18N.lang()) : sx; }
  function TT(sx){ return window.I18N ? I18N.t(sx) : sx; }
  function wrap(g, text, x, y, maxW, lh, maxLines, justify){
    var words = String(text).split(/\s+/), line = [], n = 0;
    function out(last){
      if (justify && !last && line.length > 1){ var gap = (maxW - g.measureText(line.join('')).width) / (line.length - 1), xx = x; line.forEach(function(wd){ g.fillText(wd, xx, y); xx += g.measureText(wd).width + gap; }); }
      else g.fillText(line.join(' '), x, y);
      y += lh; n++; line = [];
    }
    for (var i = 0; i < words.length; i++){
      if (line.length && g.measureText(line.concat(words[i]).join(' ')).width > maxW){ out(false); if (maxLines && n >= maxLines) return y; }
      line.push(words[i]);
    }
    if (line.length) out(true);
    return y;
  }
  var SERIF = 'Georgia, "Times New Roman", serif', INK = '#1f2328', BODY = '#383c42', SOFT = '#7a7e85', ACC = '#2F8F6E';
  var PARA = 'Viele wissen eigentlich, was zu tun wäre, aber der Alltag kommt dazwischen. Darum setzen wir auf kleine, klare Schritte, die du sofort umsetzen kannst. Du brauchst keine perfekte Planung, sondern einen Ablauf, der zu deinem Leben passt.';
  function drawRight(g, w, h){
    g.fillStyle = '#F4F1EA'; g.fillRect(0, 0, w, h);
    var gr = g.createLinearGradient(0, 0, 90, 0); gr.addColorStop(0, 'rgba(60,50,30,.18)'); gr.addColorStop(1, 'rgba(60,50,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 90, h);
    var x = 196, mw = w - 282, y = 170;
    g.fillStyle = INK; g.font = '700 46px ' + SERIF; y = wrap(g, LB('Was wirklich zählt'), x, y, mw, 56, 2) + 22;
    g.fillStyle = BODY; g.font = '400 26px ' + SERIF; y = wrap(g, LB(PARA), x, y, mw, 40, 7, true) + 34;
    g.fillStyle = '#E8F1EB'; g.fillRect(x, y, mw, 200); g.fillStyle = ACC; g.fillRect(x, y, 6, 200);
    g.font = '600 19px "DM Mono", monospace'; g.fillText(LB('Kurz gesagt').toUpperCase(), x + 34, y + 50);
    g.fillStyle = '#2b2f34'; g.font = 'italic 400 26px ' + SERIF; wrap(g, LB('So sieht das im echten Leben aus, Schritt für Schritt erklärt.'), x + 34, y + 98, mw - 68, 38, 3);
    y += 260; g.fillStyle = BODY; g.font = '400 26px ' + SERIF; wrap(g, LB(PARA), x, y, mw, 40, 7, true);
    g.fillStyle = SOFT; g.font = '500 19px "DM Mono", monospace'; g.fillText('7', w - 120, h - 80);
  }
  function drawLeft(g, w, h){
    g.fillStyle = '#F4F1EA'; g.fillRect(0, 0, w, h);
    var gr = g.createLinearGradient(w - 90, 0, w, 0); gr.addColorStop(0, 'rgba(60,50,30,0)'); gr.addColorStop(1, 'rgba(60,50,30,.2)'); g.fillStyle = gr; g.fillRect(w - 90, 0, 90, h);
    var x = 84, mw = w - 284, y = 250;
    g.fillStyle = ACC; g.font = '600 21px "DM Mono", monospace'; g.fillText((LB('Modul') + ' 01').toUpperCase(), x, y); y += 78;
    g.fillStyle = INK; g.font = '700 62px ' + SERIF; y = wrap(g, TT('Warum Schichtarbeit dein Essen durcheinanderbringt'), x, y, mw, 72, 4) + 18;
    g.fillStyle = ACC; g.fillRect(x, y, 80, 5); y += 70;
    g.fillStyle = BODY; g.font = '400 26px ' + SERIF; y = wrap(g, LB(PARA), x, y, mw, 40, 6, true) + 56;
    g.fillStyle = INK; g.font = '700 28px ' + SERIF; g.fillText(LB('Checkliste'), x, y); y += 56;
    g.font = '400 26px ' + SERIF;
    [LB('Ersten Schritt planen'), LB('Zeitfenster markieren')].forEach(function(tx){ g.strokeStyle = ACC; g.lineWidth = 3; g.strokeRect(x, y - 22, 24, 24); g.fillStyle = BODY; g.fillText(tx, x + 46, y); y += 52; });
    g.fillStyle = SOFT; g.font = '500 19px "DM Mono", monospace'; g.fillText('6', x, h - 80);
  }
  var pageR = tex(1024, 1440, drawRight), pageL = tex(1024, 1440, drawLeft);
  function redrawPages(){ [[pageR, drawRight], [pageL, drawLeft]].forEach(function(x){ var c = x[0].image; x[1](c.getContext('2d'), c.width, c.height); x[0].needsUpdate = true; }); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawPages);
  if (window.I18N) I18N.on(redrawPages);

  /* ---------- model ---------- */
  var TB = .30, G = .085, W = 1.5, H = 2.16; /* same numbers as blender/build_book.py */
  var OPEN = Math.PI - .12;
  var book = new THREE.Group(), inner = new THREE.Group();
  book.add(inner); scene.add(book);
  var parts = [], LEAVES = 9;

  function clamp(x){ return Math.min(1, Math.max(0, x)); }
  function sm(a, b, x){ x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function lerp(a, b, t){ return a + (b - a) * t; }

  function setup(root){
    root.updateMatrixWorld(true);
    var meshes = []; root.traverse(function(o){ if (o.isMesh) meshes.push(o); });
    meshes.forEach(function(m){
      var name = m.name, p = m.parent;
      while (p && p !== root && !/^(Case|Block|Leaf|Ribbon|Band|Front|Spine)/.test(name)){ name = p.name; p = p.parent; }
      /* GLTFLoader names the pieces of a multi-material mesh after the mesh, the group after the node */
      if (m.parent && /^(Case|Block|Leaf)/.test(m.parent.name)) name = m.parent.name;
      var mat = m.material, mn = mat.name;
      if (mn === 'PageRight' || mn === 'PageLeft'){
        var t = mn === 'PageRight' ? pageR : pageL;
        mat.color.set(0xffffff); mat.map = t; mat.emissive.set(0xffffff); mat.emissiveMap = t; mat.emissiveIntensity = .46; mat.envMapIntensity = .6;
      }
      if (mn === 'Edge' || mn === 'Endpaper'){ mat.emissive.set(0xffffff); mat.emissiveMap = mat.map; mat.emissiveIntensity = .16; mat.envMapIntensity = .7; }
      if (/^Foil/.test(mn)){ mat.envMapIntensity = mn === 'FoilMint' ? 1 : 1.5; mat.roughness = .38; mat.emissive.copy(mat.color); mat.emissiveIntensity = mn === 'FoilMint' ? .45 : .22; }
      if (mn === 'Cloth') { mat.normalScale.set(.38, .38); mat.envMapIntensity = .5; mat.roughness = .8; }
      if (mat.map) mat.map.anisotropy = 8;
      if (mat.normalMap) mat.normalMap.anisotropy = 8;
      mat.side = mn === 'Ribbon' ? THREE.DoubleSide : THREE.FrontSide;
      mat.shadowSide = THREE.DoubleSide;
      mat.needsUpdate = true;
      m.castShadow = !/^(Foil)/.test(mn); m.receiveShadow = true; m.frustumCulled = false;
      var g = m.geometry, pos = g.attributes.position, nor = g.attributes.normal;
      pos.setUsage(THREE.DynamicDrawUsage); nor.setUsage(THREE.DynamicDrawUsage);
      var kind = /^Case/.test(name) ? 'case' : /^Front/.test(name) ? 'front' : /^(Spine|Band)/.test(name) ? 'spine' : 'page';
      var leaf = /^Leaf_(\d+)/.exec(name);
      parts.push({geo:g, kind:kind, leaf:leaf ? +leaf[1] : -1, p:pos.array.slice(), n:nor.array.slice(), key:''});
      inner.add(m);
    });
  }

  var out = [0, 0, 0]; /* x, z, turn of the normal */
  /* turn the closed point (x, z) around the front joint, which itself sits on the turned spine */
  function aroundFront(x, z, psi, ang){
    var dz = z - TB, c = Math.cos(ang), s = Math.sin(ang);
    out[0] = -TB * Math.sin(psi) + x * c - dz * s; out[1] = TB * Math.cos(psi) + x * s + dz * c; out[2] = ang;
  }
  function aroundBack(x, z, ang){
    var c = Math.cos(ang), s = Math.sin(ang);
    out[0] = x * c - z * s; out[1] = x * s + z * c; out[2] = ang;
  }
  function bendCase(x, z, psi, beta){
    var w = sm(0, G, x);
    if (z > TB / 2) aroundFront(x, z, psi, psi + (beta - psi) * w); else aroundBack(x, z, psi * (1 - w));
  }
  /* s runs along the page; curl lets the free end lag while a page turns */
  function bendPage(s, z, psi, theta, curl){
    if (s <= 0){ aroundBack(s, z, psi); return; }
    var front = theta > psi, r = front ? TB - z : z, len = r * Math.abs(theta - psi), ang, x, y;
    if (s < len){
      ang = front ? psi + s / r : psi - s / r;
      x = -r * Math.sin(ang); y = r * Math.cos(ang);
      if (front){ x = -TB * Math.sin(psi) - x; y = TB * Math.cos(psi) - y; }
      out[0] = x; out[1] = y; out[2] = ang; return;
    }
    x = -r * Math.sin(theta); y = r * Math.cos(theta);
    if (front){ x = -TB * Math.sin(psi) - x; y = TB * Math.cos(psi) - y; }
    var d = s - len;
    if (Math.abs(curl) > 1e-3){
      ang = theta + curl * d;
      x += (Math.sin(ang) - Math.sin(theta)) / curl; y -= (Math.cos(ang) - Math.cos(theta)) / curl;
    } else { ang = theta; x += d * Math.cos(theta); y += d * Math.sin(theta); }
    out[0] = x; out[1] = y; out[2] = ang;
  }
  function pose(psi, beta, theta, curl){
    for (var k = 0; k < parts.length; k++){
      var q = parts[k], th = q.leaf < 0 ? 0 : theta[q.leaf], cu = q.leaf < 0 ? 0 : curl[q.leaf];
      var id = psi.toFixed(4) + (q.kind === 'page' ? '|' + th.toFixed(4) + '|' + cu.toFixed(3) : '|' + beta.toFixed(4));
      if (id === q.key) continue;
      q.key = id;
      var P = q.p, N = q.n, a = q.geo.attributes, po = a.position.array, no = a.normal.array;
      for (var i = 0; i < P.length; i += 3){
        var x = P[i], z = P[i + 2];
        if (q.kind === 'page') bendPage(x, z, psi, th, cu);
        else if (q.kind === 'case') bendCase(x, z, psi, beta);
        else if (q.kind === 'front') aroundFront(x, z, psi, beta);
        else aroundBack(x, z, psi);
        po[i] = out[0]; po[i + 1] = P[i + 1]; po[i + 2] = out[1];
        var c = Math.cos(out[2]), s = Math.sin(out[2]), nx = N[i], nz = N[i + 2];
        no[i] = nx * c - nz * s; no[i + 1] = N[i + 1]; no[i + 2] = nx * s + nz * c;
      }
      a.position.needsUpdate = true; a.normal.needsUpdate = true;
    }
  }

  /* the three example cards, drawn from the page's own card text */
  var cardEls = Array.prototype.slice.call(document.querySelectorAll('.make .card'));
  var cardTargets = [{x:-1.12, y:1.05, r:.025}, {x:1.02, y:.22, r:-.02}, {x:-.82, y:-1.08, r:.012}];
  var cards = cardEls.map(function(el, i){
    var c = document.createElement('canvas'), PAD = 26; c.width = 620 + PAD * 2; c.height = (el.querySelector('.meter') ? 236 : 206) + PAD * 2;
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    function rrect(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function draw(){
      var g = c.getContext('2d'), w = c.width - PAD * 2, h = c.height - PAD * 2;
      g.clearRect(0, 0, c.width, c.height);
      g.save(); g.translate(PAD, PAD);
      g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
      g.fillStyle = '#F8FAFC'; rrect(g, 0, 0, w, h, 26); g.fill();
      g.shadowColor = 'transparent';
      var eb = el.querySelector('.eyebrow'), st = el.querySelector('strong'), me = el.querySelector('.meta'), ls = 'letterSpacing' in g;
      g.fillStyle = '#6A778C'; g.font = '500 20px "DM Mono", monospace'; if (ls) g.letterSpacing = '2px'; g.fillText((eb ? eb.textContent : '').toUpperCase(), 38, 58); if (ls) g.letterSpacing = '0px';
      g.fillStyle = '#0B1E36'; g.font = '600 40px "Instrument Sans", Arial, sans-serif'; g.fillText(st ? st.textContent : '', 38, 114);
      g.fillStyle = '#56637A'; g.font = '400 27px "Instrument Sans", Arial, sans-serif'; g.fillText(me ? me.textContent : '', 38, 160);
      if (el.querySelector('.meter')){ g.fillStyle = 'rgba(11,30,54,.1)'; rrect(g, 38, 190, w - 76, 10, 5); g.fill(); var mg = g.createLinearGradient(38, 0, w - 38, 0); mg.addColorStop(0, '#7FC4FF'); mg.addColorStop(1, '#5FE3B3'); g.fillStyle = mg; rrect(g, 38, 190, (w - 76) * .87, 10, 5); g.fill(); }
      g.restore();
      t.needsUpdate = true;
    }
    draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    if (window.I18N) I18N.on(function(){ draw(); });
    var cw = 1.3 * c.width / 620, mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, cw * c.height / c.width), new THREE.MeshBasicMaterial({map:t, transparent:true, opacity:0, depthTest:false, toneMapped:false}));
    mesh.renderOrder = 10 + i; mesh.visible = false; scene.add(mesh);
    return mesh;
  });

  /* soft floor shadow, fades to nothing well inside its plane */
  var shadowTex = tex(256, 256, function(g){
    var gr = g.createRadialGradient(128, 128, 0, 128, 128, 127);
    for (var i = 0; i <= 12; i++){ var f = i / 12; gr.addColorStop(f, 'rgba(11,30,54,' + (.62 * Math.pow(1 - f, 2.2)).toFixed(4) + ')'); }
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
  var shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map:shadowTex, transparent:true, depthWrite:false, toneMapped:false}));
  shadow.renderOrder = -1; scene.add(shadow);

  var wpp = 1;
  function resize(){
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    wpp = 2 * Math.tan(THREE.MathUtils.degToRad(15)) * 10 / h;
  }
  window.addEventListener('resize', resize); resize();

  var mx = 0, my = 0, cmx = 0, cmy = 0;
  window.addEventListener('pointermove', function(e){ mx = e.clientX / window.innerWidth - .5; my = e.clientY / window.innerHeight - .5; }, {passive:true});

  /* drag in the hero: turn the book by hand, it swings out and then comes home */
  var drag = {on:false, id:0, x:0, y:0, yaw:0, pitch:0, vy:0, vp:0, idle:9};
  heroEl.style.cursor = 'grab'; heroEl.style.touchAction = 'pan-y';
  heroEl.addEventListener('dragstart', function(e){ e.preventDefault(); });
  heroEl.addEventListener('pointerdown', function(e){
    if (e.button) return;
    drag.on = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.vy = drag.vp = 0;
    try { heroEl.setPointerCapture(e.pointerId); } catch(err){}
    heroEl.style.cursor = 'grabbing';
  });
  heroEl.addEventListener('pointermove', function(e){
    if (!drag.on || e.pointerId !== drag.id) return;
    var dx = (e.clientX - drag.x) * .009, dy = (e.clientY - drag.y) * .006;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.yaw += dx; drag.pitch = Math.max(-.7, Math.min(.7, drag.pitch + dy));
    drag.vy = lerp(drag.vy, dx * 60, .4); drag.vp = dy * 60;
  });
  function release(){ if (!drag.on) return; drag.on = false; drag.idle = 0; heroEl.style.cursor = 'grab'; }
  heroEl.addEventListener('pointerup', release); heroEl.addEventListener('pointercancel', release);
  function dragStep(dt, t){
    if (drag.on) return;
    drag.idle += dt;
    drag.yaw += drag.vy * dt; drag.vy *= Math.exp(-dt * 2.4);
    if (t > .02 || drag.idle > 1.6){
      var home = Math.round(drag.yaw / (2 * Math.PI)) * 2 * Math.PI, k = 1 - Math.exp(-dt * (t > .02 ? 7 : 2.2));
      drag.vy *= 1 - k; drag.yaw += (home - drag.yaw) * k; drag.pitch *= 1 - k;
      if (Math.abs(home - drag.yaw) < 1e-4) drag.yaw = 0;
    }
  }

  var clock = new THREE.Clock(), sT = -1, sU = 0, theta = [], curl = [];
  function frame(){
    requestAnimationFrame(frame);
    if (document.hidden || document.documentElement.classList.contains('ox-open')) return;
    var dt = Math.min(.05, clock.getDelta()), time = clock.elapsedTime, vh = window.innerHeight;
    var st = window.__makeST, y = window.scrollY, t, u;
    if (st){ t = clamp(y / Math.max(1, st.start)); u = clamp((y - st.start) / Math.max(1, st.end - st.start)); }
    else { var top = makeSec.getBoundingClientRect().top; t = clamp(1 - top / vh); u = clamp(-top / (vh * .9) + .15); }
    var ease = 1 - Math.exp(-dt * 9);
    if (sT < 0){ sT = t; sU = u; } else { sT += (t - sT) * ease; sU += (u - sU) * ease; }
    var k = sm(0, 1, t); t = sT; u = sU;
    dragStep(dt, t);
    var a = heroEl.getBoundingClientRect(), b = makeEl.getBoundingClientRect();
    var cx = lerp(a.left + a.width / 2, b.left + b.width / 2, k);
    var cy = lerp(a.top + a.height / 2, b.top + b.height / 2, k);
    var hh = lerp(a.height, b.height, k);
    if (cy < -hh || cy > vh + hh){ canvas.style.visibility = 'hidden'; return; }
    canvas.style.visibility = 'visible';

    cmx += (mx - cmx) * .06; cmy += (my - cmy) * .06;
    var face = sm(0, .55, u), s = hh * .9 * wpp / H * (1 - .05 * face);
    /* cover: ajar at rest, a bit more after the spin, fully open in the dark scene */
    var openFrac = .1 + sm(.5, 1, t) * .12 + sm(0, .55, u) * .78;
    var beta = openFrac * OPEN, flat = sm(.3, 1, openFrac), psi = flat * Math.PI / 2;
    /* bundles turn one after another; the first few lean along with the cover */
    for (var i = 0; i < LEAVES; i++){
      var j = LEAVES - 1 - i, st0 = .24 + j * .045, f = sm(st0, st0 + .34, u);
      var lean = beta * .3 * Math.exp(-j * .8) * (1 - flat);
      theta[i] = Math.min(beta, lerp(lean, beta, f));
      curl[i] = -.62 * Math.sin(Math.PI * f);
    }
    pose(psi, beta, theta, curl);

    var spin = sm(0, 1, t);
    book.rotation.y = -.45 + spin * Math.PI * 2 + face * .4 + Math.sin(time * .7) * .06 * (1 - t) + cmx * .45 * (1 - face * .6) + drag.yaw;
    book.rotation.x = .1 + face * .1 + cmy * .22 + Math.sin(time * .9) * .02 + drag.pitch;
    book.rotation.z = -.2 * (1 - spin * .5) * (1 - face);
    inner.position.set(lerp(-W / 2, TB / 2, flat), 0, lerp(-TB / 2, -.08, flat));
    book.scale.setScalar(s);
    book.position.set((cx - window.innerWidth / 2) * wpp, -(cy - vh / 2) * wpp + Math.sin(time * 1.2) * .035 * s, 0);

    key.target.position.copy(book.position);
    key.position.set(book.position.x - 3.4, book.position.y + 4.6, 6);
    var sc = key.shadow.camera, ext = 2 * s;
    if (Math.abs(sc.right - ext) > .01){ sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 1; sc.far = 16; sc.updateProjectionMatrix(); }

    /* cards rise out of the open book (desktop only; phones keep the cards in the page flow) */
    var cards3d = !!st;
    document.documentElement.classList.toggle('three-cards', cards3d);
    for (var ci = 0; ci < cards.length; ci++){
      var cm = cards[ci], tg = cardTargets[ci], pc = sm(.42 + ci * .1, .8 + ci * .06, u);
      cm.visible = cards3d && pc > 0;
      if (!cm.visible) continue;
      var csc = s * (.35 + pc * .65), half = .65 * csc + 28 * wpp, edge = window.innerWidth / 2 * wpp;
      var px = Math.max(-edge + half, Math.min(edge - half, book.position.x + tg.x * s * pc));
      cm.position.set(px, book.position.y + tg.y * s * pc + Math.sin(time * 1.3 + ci * 2) * .03 * s * pc, .3 + pc * 1.2);
      cm.scale.setScalar(csc);
      cm.rotation.set(0, 0, tg.r * pc);
      cm.material.opacity = sm(0, .35, pc);
    }

    shadow.material.opacity = 1 - k;
    shadow.position.set(book.position.x, book.position.y - H * .6 * s, -1.2);
    shadow.scale.set(W * 2 * s, .5 * s, 1);

    renderer.render(scene, camera);
  }

  /* the still image stays visible until the model is ready, and for good if loading fails */
  new THREE.GLTFLoader().load(window.ONYX_BOOK_GLB || 'onyx-book.glb', function(gltf){
    setup(gltf.scene);
    document.body.appendChild(canvas);
    document.documentElement.classList.add('three-on');
    requestAnimationFrame(frame);
  }, undefined, function(err){ if (window.console) console.warn('Onyx book:', err); });
})();
