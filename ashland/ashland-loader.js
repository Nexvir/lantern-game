// Ashland (map 2) runtime loader
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';

// opts.lineup = false  → skip the showcase line-up at the gate
export async function loadAshland(scene, url = './ashland.glb', opts = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  return createAshland(gltf, scene, opts);
}

export function createAshland(gltf, scene, opts = {}) {
  const root = gltf.scene.getObjectByName('ASHLAND') || gltf.scene;
  const D = root.userData, N = D.seg + 1, half = D.size / 2, H = D.heights;
  const prevBg = scene.background, prevFog = scene.fog;
  const added = [];
  const add = (...o) => { scene.add(...o); added.push(...o); };
  add(gltf.scene);
  gltf.scene.updateMatrixWorld(true);

  const markers = [], spawns = [], protos = {}, monMarkers = [];
  let lavaMat = null;
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = !/^(TERRAIN|WATER|LAVA|DECAL|grass)/.test(o.name);
      o.receiveShadow = true;
      if (o.material.name === 'MAT_lava') lavaMat = o.material;
    }
    if (o.userData.light) markers.push({ p: o.getWorldPosition(new THREE.Vector3()), ...o.userData.light });
    if (o.userData.enemy) spawns.push({ position: o.getWorldPosition(new THREE.Vector3()), ...o.userData.enemy });
    const md = o.userData.monster;
    if (md) md.proto ? (protos[md.type] = o) : monMarkers.push(o);
  });

  // clips named "type.anim" belong to monsters, the rest is world ambience
  const mixer = new THREE.AnimationMixer(gltf.scene), clipsByType = {};
  for (const c of gltf.animations || []) {
    const i = c.name.indexOf('.');
    if (i > 0) (clipsByType[c.name.slice(0, i)] || (clipsByType[c.name.slice(0, i)] = [])).push(c);
    else mixer.clipAction(c).play();
  }

  /* ---- monsters: one rigged prototype per type, clones at the markers ---- */
  const monsters = [], skipped = [], cloneGroup = new THREE.Group();
  cloneGroup.name = 'ASHLAND_MONSTERS';
  add(cloneGroup);
  function setupMonster(node, md) {
    const info = (D.monsters || {})[md.type] || {}, mx = new THREE.AnimationMixer(node), actions = {};
    for (const c of clipsByType[md.type] || []) actions[c.name.slice(md.type.length + 1)] = mx.clipAction(c);
    node.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    const m = {
      type: md.type, name: info.name || md.type, zone: info.zone, info, root: node, position: node.position, mixer: mx, actions,
      state: 'idle', dead: false, current: null, boss: md.boss || null, lineup: !!md.lineup, scale: node.scale.x,
      play(name, fade = 0.25) {
        const a = actions[name];
        if (!a || m.dead) return null;
        const once = name !== 'idle' && name !== 'walk';
        a.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
        a.clampWhenFinished = once;
        a.enabled = true;
        if (m.current && m.current !== a) m.current.crossFadeTo(a, fade, false); else a.fadeIn(fade);
        a.play();
        m.current = a;
        m.state = name;
        if (name === 'death') m.dead = true;
        return a;
      },
      revive() { m.dead = false; m.play('idle', 0.4); },
      face(target, dt, speed = 3) {
        const want = Math.atan2(target.x - node.position.x, target.z - node.position.z);
        const d = Math.atan2(Math.sin(want - node.rotation.y), Math.cos(want - node.rotation.y));
        node.rotation.y += d * Math.min(1, dt * speed);
      },
      distanceTo: p => node.position.distanceTo(p)
    };
    mx.addEventListener('finished', e => { if (e.action !== actions.death && !m.dead) m.play('idle', 0.3); });
    m.play('idle', 0);
    mx.update(Math.random() * 3);
    monsters.push(m);
    return m;
  }
  for (const t in protos) setupMonster(protos[t], protos[t].userData.monster);
  for (const mk of monMarkers) {
    const md = mk.userData.monster, p = protos[md.type];
    if (md.lineup && opts.lineup === false) { skipped.push(mk.getWorldPosition(new THREE.Vector3())); continue; }
    if (!p) continue;
    const c = cloneRig(p);
    mk.matrixWorld.decompose(c.position, c.quaternion, c.scale);
    c.userData = {};
    cloneGroup.add(c);
    setupMonster(c, md);
  }

  /* ---- ground & collision ---- */
  function terrainAt(x, z) {
    const gx = THREE.MathUtils.clamp((x + half) / D.size * D.seg, 0, D.seg - 0.001);
    const gz = THREE.MathUtils.clamp((z + half) / D.size * D.seg, 0, D.seg - 0.001);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
    return (fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz)) / 100;
  }
  function heightAt(x, z) {
    for (const b of D.bridges) {
      if (Math.abs(x - b.x) <= b.w / 2 && z <= b.z0 && z >= b.z1) {
        return b.y - Math.sin(Math.PI * (b.z0 - z) / (b.z0 - b.z1)) * b.sag;
      }
    }
    return terrainAt(x, z);
  }
  const cells = new Map();
  for (const c of D.colliders) {
    const [x, z, r] = c;
    if (skipped.some(p => Math.hypot(p.x - x, p.z - z) < 0.1)) continue;
    for (let i = Math.floor((x - r - 1) / 8); i <= Math.floor((x + r + 1) / 8); i++)
      for (let j = Math.floor((z - r - 1) / 8); j <= Math.floor((z + r + 1) / 8); j++) {
        const k = i + ',' + j;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(c);
      }
  }
  function isFree(x, z, rad = 0.45) {
    if (Math.abs(x) > half - 45 || Math.abs(z) > half - 8) return false;
    const list = cells.get(Math.floor(x / 8) + ',' + Math.floor(z / 8));
    return !list || !list.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < (r + rad) ** 2);
  }
  function move(pos, dx, dz, rad = 0.45) {
    const stuck = !isFree(pos.x, pos.z, rad);
    const ok = (x, z) => {
      if (!stuck && !isFree(x, z, rad)) return false;
      const dist = Math.hypot(x - pos.x, z - pos.z), dh = heightAt(x, z) - heightAt(pos.x, pos.z);
      return Math.abs(dh) < dist * 1.3 + 0.04; // symmetric: never walk into a place you cannot climb out of
    };
    if (ok(pos.x + dx, pos.z + dz)) { pos.x += dx; pos.z += dz; }
    else if (ok(pos.x + dx, pos.z)) pos.x += dx;
    else if (ok(pos.x, pos.z + dz)) pos.z += dz;
    pos.y = heightAt(pos.x, pos.z);
    return pos;
  }
  function lineDist(line, x, z) {
    let best = 1e9;
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1];
      const vx = bx - ax, vz = bz - az;
      const t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
    }
    return best;
  }
  function hazardAt(x, z) {
    if (D.lava.some(l => lineDist(l, x, z) < D.lavaWidth / 2)) return 'lava';
    const w = D.water;
    if ((x - w.x) ** 2 + (z - w.z) ** 2 < w.r * w.r && terrainAt(x, z) < w.y - 0.4) return 'water';
    return null;
  }
  const zoneAt = (x, z) => D.zones.find(q => Math.hypot(x - q.x, z - q.z) < q.r) || null;

  /* ---- atmosphere ---- */
  const fogColor = new THREE.Color(0x2b1f28);
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor, 0.0056);
  const hemi = new THREE.HemisphereLight(0xb6a6cc, 0x46281e, 2.0);
  const moon = new THREE.DirectionalLight(0xffc4ae, 2.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.35;
  const rim = new THREE.DirectionalLight(0xff4a38, 0.9);
  rim.position.set(-0.4, 0.35, -1);
  add(hemi, moon, moon.target, rim);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(850, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { t: { value: 0 }, flash: { value: 0 }, fogC: { value: fogColor } },
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t, flash; uniform vec3 fogC; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
      float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(vec3(.06,.012,.014), vec3(.004,.003,.01), smoothstep(0.,.6,y));
        vec3 m = normalize(vec3(-.4,.3,-.86)); float md = dot(v,m);
        c += vec3(.5,.05,.02)*pow(max(md,0.),40.);
        if(md > .9975) c = vec3(1.,.22,.1)*(.55+.8*fb(v.xy*70.));
        vec2 uv = v.xz/(y+.18);
        float cl = smoothstep(.42,.82, fb(uv*1.6 + vec2(t*.012, t*.005) + fb(uv*3.)));
        c = mix(c, vec3(.035,.022,.035) + vec3(.1,.015,.01)*pow(max(md,0.),6.), cl*.85);
        c += flash*vec3(.25,.22,.4)*cl;
        c = mix(fogC, c, smoothstep(-.01,.16,v.y));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  add(sky);

  function particles(count, color, size, vy, blending, height) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) pos.set([(Math.random() - 0.5) * 90, Math.random() * height, (Math.random() - 0.5) * 90], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.75, depthWrite: false, blending }));
    pts.frustumCulled = false;
    add(pts);
    return { pos, geo, count, vy, height };
  }
  const dust = [
    particles(2200, 0xb8aeb0, 0.13, -1.1, THREE.NormalBlending, 34),
    particles(350, 0xff6a22, 0.16, 1.4, THREE.AdditiveBlending, 20)
  ];
  const wrap = (v, c, s) => c + ((((v - c + s / 2) % s) + s) % s) - s / 2;

  const pool = Array.from({ length: 8 }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 30, 1.7);
    add(l);
    return l;
  });
  let time = 0, lightTimer = 0, flash = 0, nextFlash = 7;

  function update(dt, focus) {
    time += dt;
    mixer.update(dt);
    for (const m of monsters) if (m.root.position.distanceToSquared(focus) < 62500) m.mixer.update(dt);
    if (lavaMat) {
      lavaMat.map.offset.y -= dt * 0.05;
      if (lavaMat.emissiveMap !== lavaMat.map) lavaMat.emissiveMap.offset.y = lavaMat.map.offset.y;
      lavaMat.emissiveIntensity = 1.9 + Math.sin(time * 1.7) * 0.35;
    }
    if ((lightTimer -= dt) <= 0) {
      lightTimer = 0.3;
      markers.sort((a, b) => a.p.distanceToSquared(focus) - b.p.distanceToSquared(focus));
      pool.forEach((l, i) => {
        const m = markers[i];
        l.userData.base = m ? m.intensity : 0;
        if (m) { l.position.copy(m.p); l.color.set(m.color); l.distance = m.distance; }
      });
    }
    pool.forEach((l, i) => {
      l.intensity = (l.userData.base || 0) * (1 + Math.sin(time * 9 + i * 7) * 0.08 + Math.sin(time * 23 + i) * 0.05);
    });
    moon.position.set(focus.x + 45, focus.y + 85, focus.z + 35);
    moon.target.position.copy(focus);
    sky.position.copy(focus);
    for (const s of dust) {
      for (let i = 0; i < s.count; i++) {
        const k = i * 3;
        s.pos[k] = wrap(s.pos[k] + Math.sin(time * 0.6 + i) * dt * 0.8 + dt * 0.7, focus.x, 90);
        s.pos[k + 1] = wrap(s.pos[k + 1] + s.vy * dt * (0.5 + (i % 7) / 7), focus.y + s.height / 2 - 3, s.height);
        s.pos[k + 2] = wrap(s.pos[k + 2] + Math.cos(time * 0.4 + i) * dt * 0.6, focus.z, 90);
      }
      s.geo.attributes.position.needsUpdate = true;
    }
    if ((nextFlash -= dt) <= 0) { nextFlash = 7 + Math.random() * 14; flash = 1; }
    flash = Math.max(0, flash - dt * 2.5);
    const f = flash * (Math.sin(time * 55) > 0 ? 1 : 0.25);
    hemi.intensity = 2.0 + f * 3;
    sky.material.uniforms.t.value = time;
    sky.material.uniforms.flash.value = f;
  }

  function dispose() {
    scene.remove(...added);
    scene.background = prevBg;
    scene.fog = prevFog;
    mixer.stopAllAction();
    monsters.forEach(m => m.mixer.stopAllAction());
  }

  const spawn = new THREE.Vector3(D.spawn.x, 0, D.spawn.z);
  spawn.y = heightAt(spawn.x, spawn.z);
  const monstersNear = (p, r) => monsters.filter(m => !m.dead && m.root.position.distanceTo(p) < r);
  return { root, data: D, mixer, spawn, enemySpawns: spawns, monsters, monstersNear, heightAt, isFree, move, hazardAt, zoneAt, update, dispose };
}

export function createAshlandAudio(ctx) {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  const sr = ctx.sampleRate, master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  const conv = ctx.createConvolver(), ir = ctx.createBuffer(2, sr * 2.5 | 0, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  conv.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.45;
  conv.connect(wet).connect(master);
  const NB = ctx.createBuffer(1, sr * 2 | 0, sr);
  { const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const R = (a, b) => a + Math.random() * (b - a);
  function voice(t0, out) {
    const ramp = (p, f, dur) => { p.setValueAtTime(Math.max(f[0], 1), t0); for (let i = 1; i < f.length; i++) p.exponentialRampToValueAtTime(Math.max(f[i], 1), t0 + dur * i / (f.length - 1)); };
    return {
      t0,
      gain(a, h, r, peak = 1, to = out) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + h); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + h + r); g.connect(to); return g; },
      osc(type, f, dur, to) { const o = ctx.createOscillator(); o.type = type; ramp(o.frequency, f, dur); o.connect(to); o.start(t0); o.stop(t0 + dur + 0.1); return o; },
      noise(dur, to, type = 'bandpass', f = [800, 200], q = 1) { const s = ctx.createBufferSource(); s.buffer = NB; s.loop = true; s.playbackRate.value = R(0.85, 1.15); const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; ramp(fl.frequency, f, dur); s.connect(fl).connect(to); s.start(t0); s.stop(t0 + dur + 0.1); return fl; },
      lfo(param, rate, depth, dur = 6) { const o = ctx.createOscillator(); o.frequency.value = rate; const g = ctx.createGain(); g.gain.value = depth; o.connect(g).connect(param); o.start(t0); o.stop(t0 + dur); },
      drive(k, to) { const ws = ctx.createWaveShaper(), c = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } ws.curve = c; ws.oversample = '2x'; ws.connect(to); return ws; },
      filt(type, f, q, to) { const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; fl.connect(to); return fl; },
      click(t, dur, f, peak, to = out) { const g = ctx.createGain(); g.gain.setValueAtTime(peak, t0 + t); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur); g.connect(to); const s = ctx.createBufferSource(); s.buffer = NB; const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 3; s.connect(fl).connect(g); s.start(t0 + t); s.stop(t0 + t + dur + 0.02); },
      blip(t, f0, f1, dur, peak = 0.4, type = 'sine') { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(peak, t0 + t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur); g.connect(out); const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 + t); o.frequency.exponentialRampToValueAtTime(f1, t0 + t + dur); o.connect(g); o.start(t0 + t); o.stop(t0 + t + dur + 0.02); }
    };
  }
  const LIB = {
    roar(v, k = 1) {
      const d = v.drive(5, v.gain(0.12, 0.6, 0.9, 0.9)), m = v.filt('bandpass', 420 * k, 1.3, d);
      v.lfo(m.frequency, 6.5, 140 * k);
      v.osc('sawtooth', [60 * k, 80 * k, 48 * k], 1.6, m); v.osc('sawtooth', [62 * k, 81 * k, 49 * k], 1.6, v.filt('lowpass', 900 * k, 0.7, d)); v.osc('square', [121 * k, 160 * k, 96 * k], 1.6, m);
      v.noise(1.6, v.gain(0.2, 0.5, 0.8, 0.35, d), 'bandpass', [700 * k, 1100 * k, 300 * k], 0.8);
      v.osc('sine', [42 * k, 34 * k], 1.7, v.gain(0.05, 0.7, 0.9, 0.9));
      return 1.9;
    },
    swing(v) { v.noise(0.38, v.gain(0.04, 0.06, 0.26, 0.9), 'bandpass', [250, 2400, 400], 1.6); return 0.45; },
    impact(v) {
      v.osc('sine', [130, 32], 0.6, v.gain(0.004, 0.05, 0.55, 1.2));
      v.noise(0.45, v.gain(0.002, 0.03, 0.4, 0.9), 'lowpass', [3500, 120], 0.6);
      v.noise(0.3, v.gain(0.001, 0.02, 0.25, 0.45), 'highpass', [1200, 5000], 1);
      for (let i = 0; i < 6; i++) v.click(R(0.05, 0.4), 0.05, R(800, 2500), 0.25);
      return 0.7;
    },
    grunt(v, k = 1) { const d = v.drive(3, v.gain(0.02, 0.12, 0.3, 0.8)), f = v.filt('bandpass', 380 * k, 1.5, d); v.osc('sawtooth', [115 * k, 150 * k, 70 * k], 0.45, f); v.noise(0.45, v.gain(0.02, 0.1, 0.3, 0.4, d), 'bandpass', [900 * k, 400 * k], 1); return 0.55; },
    death(v, k = 1) {
      const d = v.drive(4, v.gain(0.1, 0.4, 1.7, 0.9)), f = v.filt('bandpass', 380 * k, 1.1, d);
      v.lfo(f.frequency, 4, 120 * k);
      v.osc('sawtooth', [95 * k, 105 * k, 42 * k, 26 * k], 2.3, f); v.osc('square', [92 * k, 102 * k, 40 * k, 25 * k], 2.3, f);
      v.noise(2.3, v.gain(0.1, 0.4, 1.7, 0.35, d), 'lowpass', [1300, 180], 0.6);
      return 2.5;
    },
    stalker(v) { const g = v.gain(0.4, 1.4, 1.4, 0.6); [55, 58.3, 82.4, 110.9].forEach(f => v.osc('sine', [f, f * 1.03, f * 0.97], 3.2, g)); v.noise(3.2, v.gain(0.6, 1, 1.4, 0.22), 'bandpass', [1800, 2800, 1400], 5); for (let i = 0; i < 9; i++) v.click(R(0.2, 2.8), 0.12, R(2000, 4000), 0.12); return 3.3; },
    gurgle(v) { const g = v.gain(0.05, 1.1, 0.6, 0.7), f = v.filt('lowpass', 500, 3, g); v.lfo(f.frequency, 9, 320); v.osc('sawtooth', [72, 55, 64], 1.7, f); for (let i = 0; i < 14; i++) v.blip(R(0, 1.5), R(250, 700), R(900, 1600), 0.1, 0.3); return 1.8; },
    whisper(v) { const g = v.gain(0.15, 1.8, 0.6, 0.55); v.lfo(g.gain, 6.5, 0.3, 3); v.noise(2.6, g, 'bandpass', [1500, 3200, 1100, 2700, 900], 7); v.noise(2.6, v.gain(0.3, 1.5, 0.7, 0.3), 'bandpass', [600, 1300, 500], 9); v.osc('sine', [900, 180], 2.6, v.gain(0.4, 1, 1, 0.07)); for (let i = 0; i < 6; i++) v.click(R(0.1, 2.3), 0.08, R(2500, 5000), 0.1); return 2.8; },
    ghoul(v) { const d = v.drive(6, v.gain(0.03, 0.5, 0.6, 0.7)), f = v.filt('bandpass', 1100, 2, d); v.lfo(f.frequency, 14, 400); v.osc('sawtooth', [380, 620, 250], 1.1, f); v.osc('square', [190, 310, 125], 1.1, f); v.noise(1.1, v.gain(0.03, 0.5, 0.6, 0.4, d), 'highpass', [1500, 3000], 1); return 1.3; },
    chitter(v) { for (let i = 0; i < 22; i++) v.click(i * 0.055 + R(0, 0.02), 0.03, R(1800, 4200), 0.5); v.noise(1.3, v.gain(0.05, 0.9, 0.3, 0.2), 'bandpass', [3000, 5000, 2500], 4); v.osc('sawtooth', [90, 70], 1.3, v.gain(0.1, 0.8, 0.4, 0.15)); return 1.4; },
    rattle(v) { for (let i = 0; i < 16; i++) v.click(R(0, 1.1), 0.06, R(500, 1600), 0.6); v.noise(1.2, v.gain(0.02, 0.8, 0.4, 0.15), 'bandpass', [900, 1400, 700], 2); v.osc('square', [70, 60], 1.2, v.filt('lowpass', 200, 1, v.gain(0.05, 0.8, 0.4, 0.12))); return 1.3; },
    chant(v) { const g = v.gain(0.3, 2.2, 1, 0.5); [98, 110, 146.8, 196].forEach((f, i) => { const o = v.osc('sawtooth', [f, f * 1.01, f * 0.99, f], 3.4, v.filt('lowpass', 500 + i * 100, 1, g)); v.lfo(o.frequency, 5 + i, 2); }); v.noise(3.4, v.gain(0.4, 2, 1, 0.12), 'bandpass', [400, 700, 350], 3); return 3.6; },
    king(v) {
      const d = v.drive(7, v.gain(0.2, 1.2, 1.6, 1)), m = v.filt('bandpass', 260, 1.2, d);
      v.lfo(m.frequency, 5, 90);
      v.osc('sawtooth', [38, 52, 30], 3, m); v.osc('sawtooth', [39, 53, 31], 3, v.filt('lowpass', 600, 0.7, d)); v.osc('square', [76, 104, 60], 3, m);
      v.noise(3, v.gain(0.3, 1, 1.6, 0.4, d), 'bandpass', [500, 900, 200], 0.8); v.osc('sine', [30, 24], 3.2, v.gain(0.1, 1.5, 1.6, 1.1));
      for (let i = 0; i < 6; i++) v.click(0.1 + i * 0.5, 0.2, R(80, 160), 0.4);
      return 3.4;
    },
    heartbeat(v) { v.blip(0, 70, 40, 0.22, 1); v.blip(0.28, 62, 38, 0.2, 0.7); return 0.6; },
    hurt(v) { v.noise(0.3, v.gain(0.003, 0.03, 0.25, 0.8), 'lowpass', [2500, 300], 1); v.osc('sine', [180, 60], 0.3, v.gain(0.003, 0.03, 0.25, 0.8)); return 0.4; },
    wind(v) { v.noise(6, v.gain(1.5, 3, 1.5, 0.35), 'bandpass', [300, 700, 250, 600, 350], 0.8); v.noise(6, v.gain(2, 2, 2, 0.12), 'bandpass', [1200, 900, 1400], 3); return 6.2; }
  };
  function play(name, o = {}) {
    const fn = LIB[name];
    if (!fn) return 0;
    const t0 = ctx.currentTime + (o.delay || 0), out = ctx.createGain(), pan = ctx.createStereoPanner(), send = ctx.createGain();
    out.gain.value = o.volume ?? 1;
    pan.pan.value = Math.max(-1, Math.min(1, o.pan || 0));
    send.gain.value = o.reverb ?? 0.5;
    out.connect(pan);
    pan.connect(master);
    pan.connect(send).connect(conv);
    return fn(voice(t0, out), o.pitch ?? 1);
  }
  async function render(name, o = {}) {
    const off = new OfflineAudioContext(2, sr * 8, sr), dur = createAshlandAudio(off).play(name, o) + 1.4;
    const full = await off.startRendering(), n = Math.min(full.length, Math.ceil(dur * sr)), out = off.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) out.copyToChannel(full.getChannelData(c).slice(0, n), c);
    return out;
  }
  function wav(buf) {
    const n = buf.length, ch = buf.numberOfChannels, dv = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ch * 2, true);
    let p = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, buf.getChannelData(c)[i])); dv.setInt16(p, s < 0 ? s * 32768 : s * 32767, true); p += 2; }
    return new Blob([dv], { type: 'audio/wav' });
  }
  return { ctx, master, play, render, wav, names: Object.keys(LIB), resume: () => ctx.resume() };
}