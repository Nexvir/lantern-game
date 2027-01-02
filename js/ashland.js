'use strict';
/* سرزمین خاکستر (مپ ۲): لودر سازگار با three r128 + file://
   - ashland.glb بالادست با three r170 و EXT_mesh_gpu_instancing ساخته شده؛
     tools/embed_ashland.py آن را به نسخه‌ی r128 تبدیل و در js/ashland-data.js (base64) بسته‌بندی کرده است.
   - این فایل لودر بالادست (ashland/ashland-loader.js) را روی r128 پیاده می‌کند:
     کلون اسکلت بدون SkeletonUtils، InstancedMesh از extras.inst، و emissive_strength از extras متریال.
   - مپ ۲ صحنه‌ی جدا دارد تا نور/مه/آسمان مپ ۱ دست‌نخورده بمانند؛ مبارزه و AI هیولاها این‌جاست (لودر فقط ارائه است). */
const ASH={in:false,loading:false,built:false,scene:null,rt:null,audio:null,monsters:[],ret:null,zone:null,portal:null,lavaT:0,windT:3,heartT:0,mapImg:null};

function ashCloneRig(source){
  /* جایگزین SkeletonUtils.clone برای r128: بعد از clone عمیق، استخوان‌های هر SkinnedMesh به نمونه‌های کلون‌شده وصل می‌شوند */
  const clone=source.clone(true), src=[], cln=[];
  source.traverse(o=>src.push(o)); clone.traverse(o=>cln.push(o));
  const map=new Map();
  for(let i=0;i<src.length;i++) map.set(src[i].uuid,cln[i]);
  for(let i=0;i<src.length;i++){
    const o=src[i], c=cln[i];
    if(c.isSkinnedMesh&&o.skeleton){
      c.skeleton=new THREE.Skeleton(o.skeleton.bones.map(b=>map.get(b.uuid)||b),o.skeleton.boneInverses);
      c.bindMatrix.copy(o.bindMatrix);
      if(o.bindMatrixInverse) c.bindMatrixInverse.copy(o.bindMatrixInverse);
    }
  }
  return clone;
}
function ashB64f32(s){
  const bin=atob(s), b=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i);
  return new Float32Array(b.buffer);
}
function ashPrepare(gltfScene){
  /* KHR_materials_emissive_strength که embed_ashland.py در extras گذاشته، روی emissiveIntensity اعمال می‌شود */
  const seen=new Set();
  gltfScene.traverse(o=>{
    const m=o.material;
    if(m&&!seen.has(m)){ seen.add(m); const s=m.userData&&m.userData.emissiveStrength;
      if(s) m.emissiveIntensity=(m.emissiveIntensity==null?1:m.emissiveIntensity)*s; }
  });
  /* EXT_mesh_gpu_instancing که embed_ashland.py در extras.inst گذاشته → InstancedMesh */
  const list=[];
  gltfScene.traverse(o=>{ if(o.isMesh&&o.userData&&o.userData.inst) list.push(o); });
  const m4=new THREE.Matrix4(), p=new THREE.Vector3(), q=new THREE.Quaternion(), s=new THREE.Vector3();
  for(const o of list){
    const d=o.userData.inst, T=ashB64f32(d.t), Q=ashB64f32(d.q), S=ashB64f32(d.s);
    const im=new THREE.InstancedMesh(o.geometry,o.material,d.c);
    im.position.copy(o.position); im.rotation.copy(o.rotation); im.scale.copy(o.scale);
    im.castShadow=o.castShadow&&d.c<=600; /* instancedهای خیلی پرجمعیت سایه نمی‌اندازند (فریم‌ریت) */ im.receiveShadow=true; im.frustumCulled=false;
    for(let i=0;i<d.c;i++){
      p.fromArray(T,i*3); q.fromArray(Q,i*4); s.fromArray(S,i*3);
      m4.compose(p,q,s); im.setMatrixAt(i,m4);
    }
    im.instanceMatrix.needsUpdate=true;
    if(o.parent){ o.parent.add(im); o.parent.remove(o); }
  }
}

/* لودر بالادست، اقتباس روی r128 (بدون ES Module و SkeletonUtils) */
function ashCreate(gltf, targetScene, opts){
  const root=gltf.scene.getObjectByName('ASHLAND')||gltf.scene;
  const D=root.userData, N=D.seg+1, half=D.size/2, H=D.heights;
  const prevBg=targetScene.background, prevFog=targetScene.fog, added=[];
  const add=(...o)=>{ targetScene.add(...o); added.push(...o); };
  add(gltf.scene);
  gltf.scene.updateMatrixWorld(true);

  const markers=[], spawns=[], protos={}, monMarkers=[];
  let lavaMat=null;
  root.traverse(o=>{
    if(o.isMesh){
      o.castShadow=!/^(TERRAIN|WATER|LAVA|DECAL|grass)/.test(o.name);
      o.receiveShadow=true;
      if(o.material&&o.material.name==='MAT_lava') lavaMat=o.material;
    }
    if(o.userData.light) markers.push({p:o.getWorldPosition(new THREE.Vector3()),...o.userData.light});
    if(o.userData.enemy) spawns.push({position:o.getWorldPosition(new THREE.Vector3()),...o.userData.enemy});
    const md=o.userData.monster;
    if(md) md.proto?(protos[md.type]=o):monMarkers.push(o);
  });

  const mixer=new THREE.AnimationMixer(gltf.scene), clipsByType={};
  for(const c of gltf.animations||[]){
    const i=c.name.indexOf('.');
    if(i>0) (clipsByType[c.name.slice(0,i)]||(clipsByType[c.name.slice(0,i)]=[])).push(c);
    else mixer.clipAction(c).play();
  }

  const monsters=[], skipped=[], cloneGroup=new THREE.Group();
  cloneGroup.name='ASHLAND_MONSTERS';
  add(cloneGroup);
  function setupMonster(node, md){
    const info=(D.monsters||{})[md.type]||{}, mx=new THREE.AnimationMixer(node), actions={};
    for(const c of clipsByType[md.type]||[]) actions[c.name.slice(md.type.length+1)]=mx.clipAction(c);
    node.traverse(o=>{ if(o.isMesh){ o.castShadow=o.receiveShadow=true; o.frustumCulled=false; } });
    const m={
      type:md.type, name:info.name||md.type, zone:info.zone, info, root:node, position:node.position, mixer:mx, actions,
      state:'idle', dead:false, current:null, boss:md.boss||null, lineup:!!md.lineup, scale:node.scale.x,
      play(name, fade){
        if(fade===undefined) fade=.25;
        const a=actions[name];
        if(!a||m.dead) return null;
        const once=name!=='idle'&&name!=='walk';
        a.reset().setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,Infinity);
        a.clampWhenFinished=once; a.enabled=true;
        if(m.current&&m.current!==a) m.current.crossFadeTo(a,fade,false); else a.fadeIn(fade);
        a.play(); m.current=a; m.state=name;
        if(name==='death') m.dead=true;
        return a;
      },
      revive(){ m.dead=false; m.play('idle',.4); },
      face(target,dt,speed){
        if(speed===undefined) speed=3;
        const want=Math.atan2(target.x-node.position.x,target.z-node.position.z);
        const d=Math.atan2(Math.sin(want-node.rotation.y),Math.cos(want-node.rotation.y));
        node.rotation.y+=d*Math.min(1,dt*speed);
      },
      distanceTo:p=>node.position.distanceTo(p)
    };
    mx.addEventListener('finished',e=>{ if(e.action!==actions.death&&!m.dead) m.play('idle',.3); });
    m.play('idle',0);
    mx.update(Math.random()*3);
    monsters.push(m);
    return m;
  }
  for(const t in protos) setupMonster(protos[t],protos[t].userData.monster);
  for(const mk of monMarkers){
    const md=mk.userData.monster, p=protos[md.type];
    if(md.lineup&&opts.lineup===false){ skipped.push(mk.getWorldPosition(new THREE.Vector3())); continue; }
    if(!p) continue;
    const c=ashCloneRig(p);
    mk.matrixWorld.decompose(c.position,c.quaternion,c.scale);
    c.userData={};
    cloneGroup.add(c);
    setupMonster(c,md);
  }

  function terrainAt(x,z){
    const gx=THREE.MathUtils.clamp((x+half)/D.size*D.seg,0,D.seg-.001);
    const gz=THREE.MathUtils.clamp((z+half)/D.size*D.seg,0,D.seg-.001);
    const i=Math.floor(gx), j=Math.floor(gz), fx=gx-i, fz=gz-j;
    const a=H[j*N+i], b=H[j*N+i+1], c=H[(j+1)*N+i], d=H[(j+1)*N+i+1];
    return (fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz))/100;
  }
  function heightAt(x,z){
    for(const b of D.bridges){
      if(Math.abs(x-b.x)<=b.w/2&&z<=b.z0&&z>=b.z1)
        return b.y-Math.sin(Math.PI*(b.z0-z)/(b.z0-b.z1))*b.sag;
    }
    return terrainAt(x,z);
  }
  const cells=new Map();
  for(const c of D.colliders){
    const [x,z,r]=c;
    if(skipped.some(p=>Math.hypot(p.x-x,p.z-z)<.1)) continue;
    for(let i=Math.floor((x-r-1)/8);i<=Math.floor((x+r+1)/8);i++)
      for(let j=Math.floor((z-r-1)/8);j<=Math.floor((z+r+1)/8);j++){
        const k=i+','+j;
        if(!cells.has(k)) cells.set(k,[]);
        cells.get(k).push(c);
      }
  }
  function isFree(x,z,rad){
    if(rad===undefined) rad=.45;
    if(Math.abs(x)>half-45||Math.abs(z)>half-8) return false;
    const list=cells.get(Math.floor(x/8)+','+Math.floor(z/8));
    return !list||!list.some(([cx,cz,r])=>(x-cx)**2+(z-cz)**2<(r+rad)**2);
  }
  function move(pos,dx,dz,rad){
    if(rad===undefined) rad=.45;
    const stuck=!isFree(pos.x,pos.z,rad);
    const ok=(x,z)=>{
      if(!stuck&&!isFree(x,z,rad)) return false;
      const dist2=Math.hypot(x-pos.x,z-pos.z), dh=heightAt(x,z)-heightAt(pos.x,pos.z);
      return Math.abs(dh)<dist2*1.3+.04;
    };
    if(ok(pos.x+dx,pos.z+dz)){ pos.x+=dx; pos.z+=dz; }
    else if(ok(pos.x+dx,pos.z)) pos.x+=dx;
    else if(ok(pos.x,pos.z+dz)) pos.z+=dz;
    pos.y=heightAt(pos.x,pos.z);
    return pos;
  }
  function lineDist(line,x,z){
    let best=1e9;
    for(let i=0;i<line.length-1;i++){
      const [ax,az]=line[i], [bx,bz]=line[i+1];
      const vx=bx-ax, vz=bz-az;
      const t=THREE.MathUtils.clamp(((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz),0,1);
      best=Math.min(best,Math.hypot(x-ax-vx*t,z-az-vz*t));
    }
    return best;
  }
  function hazardAt(x,z){
    if(D.lava.some(l=>lineDist(l,x,z)<D.lavaWidth/2)) return 'lava';
    const w=D.water;
    if((x-w.x)**2+(z-w.z)**2<w.r*w.r&&terrainAt(x,z)<w.y-.4) return 'water';
    return null;
  }
  const zoneAt=(x,z)=>D.zones.find(q=>Math.hypot(x-q.x,z-q.z)<q.r)||null;

  const fogColor=new THREE.Color(0x2b1f28);
  targetScene.background=fogColor.clone();
  targetScene.fog=new THREE.FogExp2(fogColor,.0056);
  const hemi=new THREE.HemisphereLight(0xb6a6cc,0x46281e,2.0);
  const moon=new THREE.DirectionalLight(0xffc4ae,2.3);
  moon.castShadow=true;
  moon.shadow.mapSize.set(2048,2048);
  Object.assign(moon.shadow.camera,{left:-55,right:55,top:55,bottom:-55,near:1,far:260});
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias=-.0004; moon.shadow.normalBias=.35;
  const rim=new THREE.DirectionalLight(0xff4a38,.9);
  rim.position.set(-.4,.35,-1);
  add(hemi,moon,moon.target,rim);

  const sky=new THREE.Mesh(new THREE.SphereGeometry(850,32,16),new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false,
    uniforms:{t:{value:0},flash:{value:0},fogC:{value:fogColor}},
    vertexShader:'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:['uniform float t, flash; uniform vec3 fogC; varying vec3 d;',
      'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
      'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);',
      '  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }',
      'float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }',
      'void main(){',
      '  vec3 v = normalize(d); float y = max(v.y, 0.);',
      '  vec3 c = mix(vec3(.06,.012,.014), vec3(.004,.003,.01), smoothstep(0.,.6,y));',
      '  vec3 m = normalize(vec3(-.4,.3,-.86)); float md = dot(v,m);',
      '  c += vec3(.5,.05,.02)*pow(max(md,0.),40.);',
      '  if(md > .9975) c = vec3(1.,.22,.1)*(.55+.8*fb(v.xy*70.));',
      '  vec2 uv = v.xz/(y+.18);',
      '  float cl = smoothstep(.42,.82, fb(uv*1.6 + vec2(t*.012, t*.005) + fb(uv*3.)));',
      '  c = mix(c, vec3(.035,.022,.035) + vec3(.1,.015,.01)*pow(max(md,0.),6.), cl*.85);',
      '  c += flash*vec3(.25,.22,.4)*cl;',
      '  c = mix(fogC, c, smoothstep(-.01,.16,v.y));',
      '  gl_FragColor = vec4(c,1.);',
      '  #include <tonemapping_fragment>',
      '  #include <encodings_fragment>',
      '}'].join('\n')
  }));
  sky.frustumCulled=false; sky.renderOrder=-1;
  add(sky);

  function particles(count,color,size,vy,blending,height){
    const pos=new Float32Array(count*3);
    for(let i=0;i<count;i++) pos.set([(Math.random()-.5)*90,Math.random()*height,(Math.random()-.5)*90],i*3);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const pts=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity:.75,depthWrite:false,blending}));
    pts.frustumCulled=false;
    add(pts);
    return {pos,geo,count,vy,height};
  }
  const dust=[particles(2200,0xb8aeb0,.13,-1.1,THREE.NormalBlending,34),particles(350,0xff6a22,.16,1.4,THREE.AdditiveBlending,20)];
  const wrap=(v,c,s)=>c+((((v-c+s/2)%s)+s)%s)-s/2;
  const pool=Array.from({length:8},()=>{ const l=new THREE.PointLight(0xffffff,0,30,1.7); add(l); return l; });
  let time=0, lightTimer=0, flash=0, nextFlash=7;

  function update(dt,focus){
    time+=dt;
    mixer.update(dt);
    for(const m of monsters) if(m.root.position.distanceToSquared(focus)<62500) m.mixer.update(dt);
    if(lavaMat){
      if(lavaMat.map){ lavaMat.map.offset.y-=dt*.05; if(lavaMat.emissiveMap&&lavaMat.emissiveMap!==lavaMat.map) lavaMat.emissiveMap.offset.y=lavaMat.map.offset.y; }
      if(lavaMat.emissiveIntensity!==undefined) lavaMat.emissiveIntensity=1.9+Math.sin(time*1.7)*.35;
    }
    if((lightTimer-=dt)<=0){
      lightTimer=.3;
      markers.sort((a,b)=>a.p.distanceToSquared(focus)-b.p.distanceToSquared(focus));
      pool.forEach((l,i)=>{
        const m=markers[i];
        l.userData.base=m?m.intensity:0;
        if(m){ l.position.copy(m.p); l.color.set(m.color); l.distance=m.distance; }
      });
    }
    pool.forEach((l,i)=>{ l.intensity=(l.userData.base||0)*(1+Math.sin(time*9+i*7)*.08+Math.sin(time*23+i)*.05); });
    moon.position.set(focus.x+45,focus.y+85,focus.z+35);
    moon.target.position.copy(focus);
    sky.position.copy(focus);
    for(const s of dust){
      for(let i=0;i<s.count;i++){
        const k=i*3;
        s.pos[k]=wrap(s.pos[k]+Math.sin(time*.6+i)*dt*.8+dt*.7,focus.x,90);
        s.pos[k+1]=wrap(s.pos[k+1]+s.vy*dt*(.5+(i%7)/7),focus.y+s.height/2-3,s.height);
        s.pos[k+2]=wrap(s.pos[k+2]+Math.cos(time*.4+i)*dt*.6,focus.z,90);
      }
      s.geo.attributes.position.needsUpdate=true;
    }
    if((nextFlash-=dt)<=0){ nextFlash=7+Math.random()*14; flash=1; }
    flash=Math.max(0,flash-dt*2.5);
    const f=flash*(Math.sin(time*55)>0?1:.25);
    hemi.intensity=2.0+f*3;
    sky.material.uniforms.t.value=time;
    sky.material.uniforms.flash.value=f;
  }
  function dispose(){
    targetScene.remove(...added);
    targetScene.background=prevBg; targetScene.fog=prevFog;
    mixer.stopAllAction();
    monsters.forEach(m=>m.mixer.stopAllAction());
  }
  const spawn=new THREE.Vector3(D.spawn.x,0,D.spawn.z);
  spawn.y=heightAt(spawn.x,spawn.z);
  const monstersNear=(p,r)=>monsters.filter(m=>!m.dead&&m.root.position.distanceTo(p)<r);
  return {root,data:D,mixer,spawn,enemySpawns:spawns,monsters,monstersNear,heightAt,isFree,move,hazardAt,zoneAt,update,dispose};
}

/* صدای سرزمین خاکستر: اقتباس createAshlandAudio بالادست روی باس SFX تا دکمه‌ی صدا و بلندی هم روی آن اثر کند */
function ashCreateAudio(ctx,dest){
  const sr=ctx.sampleRate, master=ctx.createGain();
  master.gain.value=.8;
  master.connect(dest||ctx.destination);
  const conv=ctx.createConvolver(), ir=ctx.createBuffer(2,sr*2.5|0,sr);
  for(let c=0;c<2;c++){ const d=ir.getChannelData(c); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3); }
  conv.buffer=ir;
  const wet=ctx.createGain(); wet.gain.value=.45;
  conv.connect(wet).connect(master);
  const NB=ctx.createBuffer(1,sr*2|0,sr);
  { const d=NB.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }
  const R=(a,b)=>a+Math.random()*(b-a);
  function voice(t0,out){
    const ramp=(p,f,dur)=>{ p.setValueAtTime(Math.max(f[0],1),t0); for(let i=1;i<f.length;i++) p.exponentialRampToValueAtTime(Math.max(f[i],1),t0+dur*i/(f.length-1)); };
    return {
      t0,
      gain(a,h,r,peak,to){
        if(peak===undefined) peak=1; if(!to) to=out;
        const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t0); g.gain.exponentialRampToValueAtTime(peak,t0+a); g.gain.setValueAtTime(peak,t0+a+h); g.gain.exponentialRampToValueAtTime(.0001,t0+a+h+r); g.connect(to); return g;
      },
      osc(type,f,dur,to){ const o=ctx.createOscillator(); o.type=type; ramp(o.frequency,f,dur); o.connect(to); o.start(t0); o.stop(t0+dur+.1); return o; },
      noise(dur,to,type,f,q){
        if(!type) type='bandpass'; if(!f) f=[800,200]; if(!q) q=1;
        const s=ctx.createBufferSource(); s.buffer=NB; s.loop=true; s.playbackRate.value=R(.85,1.15);
        const fl=ctx.createBiquadFilter(); fl.type=type; fl.Q.value=q; ramp(fl.frequency,f,dur); s.connect(fl).connect(to); s.start(t0); s.stop(t0+dur+.1); return fl;
      },
      lfo(param,rate,depth,dur){ if(!dur) dur=6; const o=ctx.createOscillator(); o.frequency.value=rate; const g=ctx.createGain(); g.gain.value=depth; o.connect(g).connect(param); o.start(t0); o.stop(t0+dur); },
      drive(k,to){ const ws=ctx.createWaveShaper(), c=new Float32Array(512); for(let i=0;i<512;i++){ const x=i/255.5-1; c[i]=Math.tanh(x*k)/Math.tanh(k); } ws.curve=c; ws.oversample='2x'; ws.connect(to); return ws; },
      filt(type,f,q,to){ const fl=ctx.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; fl.connect(to); return fl; },
      click(t,dur,f,peak,to){
        if(!to) to=out;
        const g=ctx.createGain(); g.gain.setValueAtTime(peak,t0+t); g.gain.exponentialRampToValueAtTime(.0001,t0+t+dur); g.connect(to);
        const s=ctx.createBufferSource(); s.buffer=NB; const fl=ctx.createBiquadFilter(); fl.type='bandpass'; fl.frequency.value=f; fl.Q.value=3; s.connect(fl).connect(g); s.start(t0+t); s.stop(t0+t+dur+.02);
      },
      blip(t,f0,f1,dur,peak,type){
        if(peak===undefined) peak=.4; if(!type) type='sine';
        const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t0+t); g.gain.exponentialRampToValueAtTime(peak,t0+t+.01); g.gain.exponentialRampToValueAtTime(.0001,t0+t+dur); g.connect(out);
        const o=ctx.createOscillator(); o.type=type; o.frequency.setValueAtTime(f0,t0+t); o.frequency.exponentialRampToValueAtTime(f1,t0+t+dur); o.connect(g); o.start(t0+t); o.stop(t0+t+dur+.02);
      }
    };
  }
  const LIB={
    roar(v,k){
      if(k===undefined) k=1;
      const d=v.drive(5,v.gain(.12,.6,.9,.9)), m=v.filt('bandpass',420*k,1.3,d);
      v.lfo(m.frequency,6.5,140*k);
      v.osc('sawtooth',[60*k,80*k,48*k],1.6,m); v.osc('sawtooth',[62*k,81*k,49*k],1.6,v.filt('lowpass',900*k,.7,d)); v.osc('square',[121*k,160*k,96*k],1.6,m);
      v.noise(1.6,v.gain(.2,.5,.8,.35,d),'bandpass',[700*k,1100*k,300*k],.8);
      v.osc('sine',[42*k,34*k],1.7,v.gain(.05,.7,.9,.9));
      return 1.9;
    },
    swing(v){ v.noise(.38,v.gain(.04,.06,.26,.9),'bandpass',[250,2400,400],1.6); return .45; },
    impact(v){
      v.osc('sine',[130,32],.6,v.gain(.004,.05,.55,1.2));
      v.noise(.45,v.gain(.002,.03,.4,.9),'lowpass',[3500,120],.6);
      v.noise(.3,v.gain(.001,.02,.25,.45),'highpass',[1200,5000],1);
      for(let i=0;i<6;i++) v.click(R(.05,.4),.05,R(800,2500),.25);
      return .7;
    },
    grunt(v,k){
      if(k===undefined) k=1;
      const d=v.drive(3,v.gain(.02,.12,.3,.8)), f=v.filt('bandpass',380*k,1.5,d);
      v.osc('sawtooth',[115*k,150*k,70*k],.45,f); v.noise(.45,v.gain(.02,.1,.3,.4,d),'bandpass',[900*k,400*k],1); return .55;
    },
    death(v,k){
      if(k===undefined) k=1;
      const d=v.drive(4,v.gain(.1,.4,1.7,.9)), f=v.filt('bandpass',380*k,1.1,d);
      v.lfo(f.frequency,4,120*k);
      v.osc('sawtooth',[95*k,105*k,42*k,26*k],2.3,f); v.osc('square',[92*k,102*k,40*k,25*k],2.3,f);
      v.noise(2.3,v.gain(.1,.4,1.7,.35,d),'lowpass',[1300,180],.6);
      return 2.5;
    },
    stalker(v){ const g=v.gain(.4,1.4,1.4,.6); [55,58.3,82.4,110.9].forEach(f=>v.osc('sine',[f,f*1.03,f*.97],3.2,g)); v.noise(3.2,v.gain(.6,1,1.4,.22),'bandpass',[1800,2800,1400],5); for(let i=0;i<9;i++) v.click(R(.2,2.8),.12,R(2000,4000),.12); return 3.3; },
    gurgle(v){ const g=v.gain(.05,1.1,.6,.7), f=v.filt('lowpass',500,3,g); v.lfo(f.frequency,9,320); v.osc('sawtooth',[72,55,64],1.7,f); for(let i=0;i<14;i++) v.blip(R(0,1.5),R(250,700),R(900,1600),.1,.3); return 1.8; },
    whisper(v){ const g=v.gain(.15,1.8,.6,.55); v.lfo(g.gain,6.5,.3,3); v.noise(2.6,g,'bandpass',[1500,3200,1100,2700,900],7); v.noise(2.6,v.gain(.3,1.5,.7,.3),'bandpass',[600,1300,500],9); v.osc('sine',[900,180],2.6,v.gain(.4,1,1,.07)); for(let i=0;i<6;i++) v.click(R(.1,2.3),.08,R(2500,5000),.1); return 2.8; },
    ghoul(v){ const d=v.drive(6,v.gain(.03,.5,.6,.7)), f=v.filt('bandpass',1100,2,d); v.lfo(f.frequency,14,400); v.osc('sawtooth',[380,620,250],1.1,f); v.osc('square',[190,310,125],1.1,f); v.noise(1.1,v.gain(.03,.5,.6,.4,d),'highpass',[1500,3000],1); return 1.3; },
    chitter(v){ for(let i=0;i<22;i++) v.click(i*.055+R(0,.02),.03,R(1800,4200),.5); v.noise(1.3,v.gain(.05,.9,.3,.2),'bandpass',[3000,5000,2500],4); v.osc('sawtooth',[90,70],1.3,v.gain(.1,.8,.4,.15)); return 1.4; },
    rattle(v){ for(let i=0;i<16;i++) v.click(R(0,1.1),.06,R(500,1600),.6); v.noise(1.2,v.gain(.02,.8,.4,.15),'bandpass',[900,1400,700],2); v.osc('square',[70,60],1.2,v.filt('lowpass',200,1,v.gain(.05,.8,.4,.12))); return 1.3; },
    chant(v){ const g=v.gain(.3,2.2,1,.5); [98,110,146.8,196].forEach((f,i)=>{ const o=v.osc('sawtooth',[f,f*1.01,f*.99,f],3.4,v.filt('lowpass',500+i*100,1,g)); v.lfo(o.frequency,5+i,2); }); v.noise(3.4,v.gain(.4,2,1,.12),'bandpass',[400,700,350],3); return 3.6; },
    king(v){
      const d=v.drive(7,v.gain(.2,1.2,1.6,1)), m=v.filt('bandpass',260,1.2,d);
      v.lfo(m.frequency,5,90);
      v.osc('sawtooth',[38,52,30],3,m); v.osc('sawtooth',[39,53,31],3,v.filt('lowpass',600,.7,d)); v.osc('square',[76,104,60],3,m);
      v.noise(3,v.gain(.3,1,1.6,.4,d),'bandpass',[500,900,200],.8); v.osc('sine',[30,24],3.2,v.gain(.1,1.5,1.6,1.1));
      for(let i=0;i<6;i++) v.click(.1+i*.5,.2,R(80,160),.4);
      return 3.4;
    },
    heartbeat(v){ v.blip(0,70,40,.22,1); v.blip(.28,62,38,.2,.7); return .6; },
    hurt(v){ v.noise(.3,v.gain(.003,.03,.25,.8),'lowpass',[2500,300],1); v.osc('sine',[180,60],.3,v.gain(.003,.03,.25,.8)); return .4; },
    wind(v){ v.noise(6,v.gain(1.5,3,1.5,.35),'bandpass',[300,700,250,600,350],.8); v.noise(6,v.gain(2,2,2,.12),'bandpass',[1200,900,1400],3); return 6.2; }
  };
  function play(name,o){
    o=o||{};
    const fn=LIB[name];
    if(!fn||!ctx||ctx.state!=='running') return 0;
    const t0=ctx.currentTime+(o.delay||0), out=ctx.createGain(), pan=ctx.createStereoPanner(), send=ctx.createGain();
    out.gain.value=o.volume===undefined?1:o.volume;
    pan.pan.value=Math.max(-1,Math.min(1,o.pan||0));
    send.gain.value=o.reverb===undefined?.5:o.reverb;
    out.connect(pan); pan.connect(master); pan.connect(send).connect(conv);
    return fn(voice(t0,out),o.pitch===undefined?1:o.pitch);
  }
  return {play,names:Object.keys(LIB)};
}

/* ---- آمار مبارزه (متادیتای GLB آسیب/برد/سرعت حمله را داده؛ جان و سرعت حرکت و پاداش این‌جاست) ---- */
const ASH_STATS={
  ogre:{hp:260,sp:3.4,xp:120,coin:45}, troll:{hp:280,sp:3.8,xp:140,coin:50},
  stalker:{hp:115,sp:6.2,xp:70,coin:25}, drowned:{hp:65,sp:3.8,xp:35,coin:12},
  shade:{hp:60,sp:4.6,xp:40,coin:15}, ghoul:{hp:55,sp:5.4,xp:35,coin:12},
  spider:{hp:95,sp:5.8,xp:60,coin:22}, skeleton:{hp:145,sp:4.4,xp:80,coin:30},
  cultist:{hp:65,sp:3.6,xp:70,coin:35}, king:{hp:950,sp:4.8,xp:1000,coin:500}
};

function ashMenuButtons(inAsh){ document.querySelectorAll('#menuBtns button').forEach(b=>{ if(['build','army','jobs'].includes(b.dataset.act)) b.style.display=inAsh?'none':''; }); }
ASH.enter=function(){
  if(this.in||this.loading||!started) return;
  SFX.unlock();
  if(this.built){ this._activate(); return; }
  this.loading=true;
  toast('دروازه‌ی خاکستر باز می‌شود…');
  setTimeout(()=>{
    try{
      const s=atob(ASHLAND_DATA), b=new Uint8Array(s.length);
      for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i);
      new THREE.GLTFLoader().parse(b.buffer,'',g=>{ this._build(g); },e=>{
        this.loading=false; console.error(e); toast('سرزمین خاکستر بارگذاری نشد','bad');
      });
    }catch(e){ this.loading=false; console.error(e); toast('خطا در بارگذاری سرزمین خاکستر','bad'); }
  },60);
};
ASH._build=function(g){
  this.scene=new THREE.Scene();
  this.rt=ashCreate(g,this.scene,{lineup:false});
  ashPrepare(g.scene);
  this._makeMapImage();
  this.built=true; this.loading=false;
  /* پوشش مبارزه روی هیولاهای لودر */
  const df=.6+.2*(S.diff||2);
  this.monsters=this.rt.monsters.map(m=>{
    const st=ASH_STATS[m.type]||{hp:80,sp:4,xp:50,coin:15}, info=m.info||{};
    const maxHp=Math.round(st.hp*df);
    return {
      m, type:m.type, name:info.name||m.name||m.type, info,
      hp:maxHp, maxHp, dmg:Math.max(1,Math.round((info.dmg||10)*df)),
      range:info.range||5, heavy:!!info.heavy, voice:info.voice||'grunt', pitch:info.pitch||1,
      speed:st.sp, r:(info.r||.8)*(m.scale>2?3:1), xp:st.xp, coin:st.coin, /* عنکبوت مادر پروتوتایپ بزرگ است */
      home:m.root.position.clone(), aggro:false, cool:1+Math.random()*2, strikeT:-1, swingPlayed:false,
      stun:0, lastHit:-99, gruntT:0, voiceCd:2+Math.random()*4, dead:false, deadT:0,
      boss:m.type==='king', gateBoss:!!m.boss,
      k:{name:info.name||m.type,hp:maxHp}
    };
  });
  if(S.ashDone){ const k=this.monsters.find(w=>w.boss); if(k){ k.dead=true; k.hp=0; k.m.dead=true; k.m.play('death',0); } }
  this._stageSync();
  /* پرتال بازگشت، پشت نقطه‌ی ورود */
  const sp=this.rt.spawn, g2=new THREE.Group();
  g2.position.set(sp.x,this.rt.heightAt(sp.x,sp.z+7),sp.z+7);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.35,10,40),new THREE.MeshBasicMaterial({color:0xffb451}));
  ring.position.y=3.2; g2.add(ring);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(2.7,40),new THREE.MeshBasicMaterial({color:0xff8f3a,transparent:true,opacity:.35,side:THREE.DoubleSide}));
  disc.position.y=3.2; g2.add(disc);
  this.scene.add(g2);
  this.portal={x:sp.x,z:sp.z+7,g:g2,disc};
  if(SFX.ctx&&!this.audio) this.audio=ashCreateAudio(SFX.ctx,SFX.master||SFX.sfxBus);
  this._activate();
};
ASH._makeMapImage=function(){
  /* تصویر نقشه از ارتفاعات GLB برای مینی‌مپ و پنل نقشه (مثل mapImg مپ ۱) */
  const D=this.rt.data, c=document.createElement('canvas'); c.width=c.height=300;
  const g=c.getContext('2d'), img=g.createImageData(300,300);
  for(let j=0;j<300;j++) for(let i=0;i<300;i++){
    const x=-400+i/299*800, z=-400+j/299*800, h=this.rt.heightAt(x,z);
    let r,gr,b;
    if(h<-1){ r=38; gr=52; b=58; } else if(h<1){ r=74; gr=58; b=44; } else if(h<4){ r=96; gr=76; b=56; } else if(h<8){ r=112; gr=94; b=74; } else { r=134; gr=126; b=114; }
    const sd=1+Math.max(-.25,Math.min(.25,(this.rt.heightAt(x-6,z-6)-h)*-.05));
    const k=(j*300+i)*4; img.data[k]=r*sd; img.data[k+1]=gr*sd; img.data[k+2]=b*sd; img.data[k+3]=255;
  }
  g.putImageData(img,0,0);
  const tx=(x,z)=>[(x+400)/800*300,(z+400)/800*300];
  g.strokeStyle='#ff5a1f'; g.lineWidth=Math.max(1,D.lavaWidth/800*300); g.lineCap='round';
  for(const line of D.lava){ g.beginPath(); line.forEach((p,idx)=>{ const a=tx(p[0],p[1]); idx?g.lineTo(a[0],a[1]):g.moveTo(a[0],a[1]); }); g.stroke(); }
  const wa=tx(D.water.x,D.water.z); g.fillStyle='rgba(60,110,130,.85)';
  g.beginPath(); g.arc(wa[0],wa[1],D.water.r/800*300,0,7); g.fill();
  this.mapImg=c;
};
ASH._stageSync=function(){
  /* مرحله خاکستر بر اساس هیولاهای زنده همگام می‌شود (بار اول و ورود دوباره) */
  if(S.ashDone||STAGE_ORDER.indexOf(S.stage)<STAGE_ORDER.indexOf('ash_land')) return;
  const ogre=this.monsters.find(w=>!w.dead&&w.type==='ogre'), troll=this.monsters.find(w=>!w.dead&&w.type==='troll'), king=this.monsters.find(w=>!w.dead&&w.boss);
  const want=ogre?'ash_gate':troll?'ash_bridge':king?'ash_king':'ash_land';
  if(S.stage!==want) setStage(want);
};
ASH._activate=function(){
  this.ret={x:hero.position.x,z:hero.position.z,yaw:P.yaw,camYaw:cam.yaw};
  this.in=true;
  if(typeof clearArrows==='function') clearArrows();
  ashMenuButtons(true);
  this.scene.add(hero); /* آرمان به صحنه‌ی مپ ۲ می‌رود؛ صحنه‌ی مپ ۱ پشت سر می‌ماند */
  const sp=this.rt.spawn;
  hero.position.set(sp.x,sp.y,sp.z);
  P.yaw=Math.PI; cam.yaw=0; cam.pitch=.38; /* دوربین پشت آرمان، رو به مپ (-z)؛ مثل شروع مپ ۱ */
  P.atk=null; P.dodge=0; P.target=null;
  camera.far=1600; camera.updateProjectionMatrix();
  this.zone=null; this.lavaT=0; this.windT=2;
  SFX.play('gate');
  this._sound('wind',{volume:.5,reverb:.15});
  toast('سرزمین خاکستر — پادشاه خاکستر را در تخت‌گاه وحشت (شمال) پیدا کن','gold');
  save();
};
ASH.exit=function(){
  if(!this.in) return;
  this.in=false;
  if(typeof clearArrows==='function') clearArrows();
  ashMenuButtons(false);
  scene.add(hero);
  const r=this.ret||{x:2,z:12,yaw:Math.PI,camYaw:0};
  hero.position.set(r.x,W.height(r.x,r.z),r.z);
  P.yaw=r.yaw; cam.yaw=r.camYaw;
  P.target=null;
  for(const w of this.monsters){ w.aggro=false; w.strikeT=-1; }
  camera.far=900; camera.updateProjectionMatrix();
  SFX.play('gate');
  toast('به نیزارده برگشتی');
  save();
};
ASH.respawn=function(){
  const sp=this.rt.spawn;
  hero.position.set(sp.x,sp.y,sp.z);
  P.hp=maxHp(); P.dead=false; P.atk=null; P.dodge=0; P.inv=1;
  P.yaw=Math.PI; cam.yaw=0;
  P.target=null;
  for(const w of this.monsters){ w.aggro=false; w.strikeT=-1; w.cool=2; if(!w.dead) w.m.play('idle',.3); }
  toast('کنار دروازه‌ی خاکستر بیدار شدی');
};
ASH._sound=function(name,o){
  if(!this.audio) return;
  o=o||{};
  let vol=o.volume===undefined?1:o.volume, pan=0;
  if(o.pos){
    const dx=o.pos.x-hero.position.x, dz=o.pos.z-hero.position.z, d=Math.hypot(dx,dz), maxD=o.maxDist||55;
    if(d>maxD) return;
    vol*=Math.pow(1-d/maxD,1.4)+.04;
    const rx=Math.cos(cam.yaw), rz=-Math.sin(cam.yaw);
    pan=Math.max(-1,Math.min(1,(dx*rx+dz*rz)/Math.max(d,1)))*.85;
  }
  this.audio.play(name,{volume:vol,pan,pitch:o.pitch,reverb:o.reverb});
};
ASH._step=function(pos,dx,dz,rad){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
  for(let i=0;i<n;i++) this.rt.move(pos,dx/n,dz/n,rad);
};
ASH.aggroNear=function(r){
  const p=hero.position;
  return this.monsters.some(w=>w.aggro&&!w.dead&&dist(w.m.root.position.x,w.m.root.position.z,p.x,p.z)<r);
};
ASH.kingAggro=function(){ return this.monsters.some(w=>w.boss&&w.aggro&&!w.dead); };
ASH.melee=function(reach,heavy){
  const p=hero.position;
  for(const w of this.monsters){
    if(w.dead) continue;
    const pos=w.m.root.position, d=dist(pos.x,pos.z,p.x,p.z);
    if(d<reach+w.r&&Math.abs(diff(Math.atan2(pos.x-p.x,pos.z-p.z),P.yaw))<(heavy?1.5:1.1))
      this.hurt(w,power()*(heavy?2.3:1),heavy);
  }
};
ASH.flame=function(dmg){
  const p=hero.position;
  for(const w of this.monsters){
    if(w.dead) continue;
    const pos=w.m.root.position, d=dist(pos.x,pos.z,p.x,p.z);
    if(d<11&&Math.abs(diff(Math.atan2(pos.x-p.x,pos.z-p.z),P.yaw))<.75) this.hurt(w,dmg,true);
  }
};
ASH.hurt=function(w,dmg,heavy){
  if(w.dead||w.hp<=0) return;
  w.hp-=dmg; w.aggro=true; w.lastHit=clock; P.target=w;
  w.m.play('hit',heavy?.35:.08);
  w.gruntT-=1;
  if(w.gruntT<=0){ this._sound('grunt',{pos:w.m.root.position,pitch:w.pitch,volume:.6}); w.gruntT=1.6; }
  if(heavy) w.stun=Math.max(w.stun,w.boss?.25:.55);
  const pos=w.m.root.position, y=pos.y+1.2;
  for(let i=0;i<(heavy?12:7);i++){ const a=Math.random()*6.28, s=3+Math.random()*6;
    particle(pos.x,y,pos.z,Math.cos(a)*s,2+Math.random()*3,Math.sin(a)*s,i%3?0xffcf6a:0xff7a3a,.28); }
  shake=Math.max(shake,heavy?.35:.18); hitstop=Math.max(hitstop,heavy?.055:.03); SFX.play('hit',heavy);
  if(w.hp<=0) this._kill(w);
};
ASH._kill=function(w){
  w.dead=true; w.hp=0; w.aggro=false; w.strikeT=-1;
  w.m.play('death',.15);
  this._sound('death',{pos:w.m.root.position,pitch:w.pitch,volume:1,maxDist:80});
  if(P.target===w) P.target=null;
  S.xp+=w.xp; S.coins+=w.coin; S.ashKills=(S.ashKills||0)+1;
  if(!S.ashDone&&STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('ash_gate')){
    if(w.type==='ogre'&&S.stage==='ash_gate') setStage('ash_bridge');
    else if(w.type==='troll'&&S.stage==='ash_bridge') setStage('ash_king');
  }
  SFX.play('die');
  toast(w.name+' از پا افتاد (+'+w.coin+' سکه)');
  if(w.boss){ w.deadT=2.4; toast('پادشاه خاکستر افتاد!','gold'); shake=1; }
  levelCheck(); save();
};
ASH._aggro=function(w){
  w.aggro=true;
  w.m.play('roar',.15);
  this._sound(w.voice,{pos:w.m.root.position,pitch:w.pitch,volume:.95,maxDist:80});
  if(w.boss){ toast('پادشاه خاکستر بیدار شد!','gold'); SFX.play('boss'); shake=1; }
  else if(w.gateBoss) toast('غول دروازه‌بان جلوی راهت ایستاده','gold');
  else toast(w.name+' حمله می‌کند');
};
ASH._startAttack=function(w){
  if(!w.m.play('attack',.12)) return;
  const dur=w.info.attackDur||1.5;
  w.strikeT=dur*(w.info.strike||.5); w.swingPlayed=false;
  w.cool=dur+(w.heavy?1.7:1.2)+Math.random()*1.2;
  this._sound(w.voice,{pos:w.m.root.position,pitch:w.pitch,volume:.75,maxDist:70});
};
ASH._strike=function(w){
  const pos=w.m.root.position, p=hero.position;
  const reach=w.range*Math.min(1.5,Math.max(.8,w.m.scale||1));
  const d=dist(pos.x,pos.z,p.x,p.z);
  this._sound(w.heavy?'impact':'swing',{pos,volume:w.heavy?1.1:.6,maxDist:60});
  if(w.heavy){
    shake=Math.max(shake,.5); SFX.play('thud');
    for(let i=0;i<18;i++){ const a=i/18*6.28; particle(pos.x,pos.y+.4,pos.z,Math.cos(a)*9,2,Math.sin(a)*9,0xb8a88c,.4); }
  }
  if(d<reach*1.2+1.2&&Math.abs(diff(Math.atan2(p.x-pos.x,p.z-pos.z),pos.rotation.y))<(w.heavy?1.7:1.25))
    hurtPlayer(w.dmg);
};
ASH.update=function(dt){
  const p=hero.position;
  this.rt.update(dt,p);
  if(this.portal) this.portal.disc.material.opacity=.3+.1*Math.sin(clock*3);
  /* منطقه‌ها */
  const z=this.rt.zoneAt(p.x,p.z);
  if(z!==this.zone){
    this.zone=z;
    if(z){ toast(z.name,'gold'); toast('«'+z.fear+'»'); SFX.play('zone'); }
  }
  /* محیط: باد و تپش قلب هنگام نبرد با پادشاه */
  this.windT-=dt;
  if(this.windT<=0){ this._sound('wind',{volume:.4,reverb:.2}); this.windT=5+Math.random()*4; }
  if(this.kingAggro()){ this.heartT-=dt; if(this.heartT<=0){ this._sound('heartbeat',{volume:.55,reverb:0}); this.heartT=.95; } }
  /* خطرات زمین */
  const hz=this.rt.hazardAt(p.x,p.z);
  if(hz==='lava'){
    this.lavaT+=dt;
    if(this.lavaT>.5){ this.lavaT=0; hurtPlayer(10);
      particle(p.x,p.y+.5,p.z,0,2,0,0xff6a22,.35); }
  } else this.lavaT=0;
  /* هیولاها */
  for(const w of this.monsters){
    const pos=w.m.root.position;
    if(w.dead){
      if(w.deadT>0){ w.deadT-=dt;
        if(w.deadT<=0&&w.boss&&!S.ashDone){
          ashKingSlain();
          dialog('پایان ترس','پادشاه خاکستر خاموش شد و مه‌ی سرزمینش فرو نشست. حمله‌های شبانه‌ی نیزارده تمام شد. از پرتال پشت دروازه برگرد.',[{t:'بازگشت به نیزارده',f:()=>{ closeModal(); ASH.exit(); }}]);
        } }
      continue;
    }
    const d=dist(pos.x,pos.z,p.x,p.z);
    w.cool-=dt; w.stun-=dt;
    if(!w.aggro&&!P.dead&&d<(w.boss?28:15)) this._aggro(w);
    /* صدای محیطی هر هیولا */
    w.voiceCd-=dt;
    if(w.voiceCd<=0){
      w.voiceCd=4+Math.random()*5;
      if(d<45){ this._sound(w.voice,{pos,pitch:w.pitch,volume:w.aggro?.5:.35}); if(Math.random()<.3) w.m.play('roar'); }
    }
    if(w.stun>0) continue;
    if(w.aggro){
      const dh=dist(pos.x,pos.z,w.home.x,w.home.z);
      if(!w.boss&&(d>58||dh>62)){ w.aggro=false; w.strikeT=-1; if(P.target===w) P.target=null; }
      else{
        w.m.face(p,dt,w.heavy?1.8:3);
        const reach=w.range*Math.min(1.5,Math.max(.8,w.m.scale||1));
        if(w.strikeT>=0){
          if(!w.swingPlayed&&w.strikeT<=.2){ w.swingPlayed=true; this._sound('swing',{pos,volume:.7,maxDist:50}); }
          w.strikeT-=dt;
          if(w.strikeT<=0){ w.strikeT=-1; this._strike(w); }
        } else if(d<=reach){
          if(w.cool<=0&&!P.dead) this._startAttack(w);
        } else if(d>.01){
          this._step(pos,(p.x-pos.x)/d*w.speed*dt,(p.z-pos.z)/d*w.speed*dt,w.r+.2);
          if(w.m.state!=='walk'&&w.m.state!=='attack') w.m.play('walk',.2);
        }
      }
    } else {
      if(clock-w.lastHit>6) w.hp=Math.min(w.maxHp,w.hp+4*dt);
      const dh=dist(pos.x,pos.z,w.home.x,w.home.z);
      if(dh>2){
        this._step(pos,(w.home.x-pos.x)/dh*w.speed*.6*dt,(w.home.z-pos.z)/dh*w.speed*.6*dt,w.r+.2);
        w.m.face(w.home,dt,2);
        if(w.m.state!=='walk') w.m.play('walk',.25);
      } else if(w.m.state==='walk') w.m.play('idle',.3);
    }
    /* گدازه زیر پای هیولا */
    if(this.rt.hazardAt(pos.x,pos.z)==='lava'){
      w.hp-=9*dt;
      if(w.hp<=0){ this._kill(w); continue; }
    }
  }
  /* جدایی هیولاها از هم */
  for(let i=0;i<this.monsters.length;i++){
    const a=this.monsters[i]; if(a.dead) continue;
    for(let j=i+1;j<this.monsters.length;j++){
      const b=this.monsters[j]; if(b.dead) continue;
      const pa=a.m.root.position, pb=b.m.root.position;
      const d=dist(pa.x,pa.z,pb.x,pb.z), min=a.r+b.r+.4;
      if(d<min&&d>.01){
        const push=(min-d)*.5, ux=(pb.x-pa.x)/d, uz=(pb.z-pa.z)/d;
        this._step(pa,-ux*push*.5,-uz*push*.5,a.r+.2);
        this._step(pb,ux*push*.5,uz*push*.5,b.r+.2);
      }
    }
  }
};
ASH.openPanel=function(){
  dialog('سرزمین خاکستر','این نقشه فقط برای دیدن است؛ هیچ تلپورتی ندارد. راه برگشت همان دروازه‌ای است که پشت سرت گذاشتی.',[{t:'بستن',f:closeModal}]);
  const c=document.createElement('canvas'); c.id='map'; c.width=c.height=600; $('box').insertBefore(c,$('box').querySelector('.choices'));
  const g=c.getContext('2d'), tx=(x,z)=>[(x+400)/800*600,(z+400)/800*600];
  if(this.mapImg) g.drawImage(this.mapImg,0,0,600,600); else { g.fillStyle='#1c0f16'; g.fillRect(0,0,600,600); }
  g.font='15px Tahoma'; g.textAlign='center'; g.fillStyle='#fff'; g.strokeStyle='rgba(0,0,0,.7)'; g.lineWidth=3;
  for(const z of this.rt.data.zones){ const a=tx(z.x,z.z); g.strokeText(z.name,a[0],a[1]); g.fillText(z.name,a[0],a[1]); }
  const dot=(x,z,col,r)=>{ const a=tx(x,z); g.fillStyle=col; g.beginPath(); g.arc(a[0],a[1],r,0,7); g.fill(); };
  for(const w of this.monsters){ if(w.dead) continue; const pos=w.m.root.position; dot(pos.x,pos.z,w.boss?'#ffd23c':w.gateBoss?'#ff8f3a':(w.aggro?'#f22':'#a06048'),w.boss?6:3); }
  if(this.portal) dot(this.portal.x,this.portal.z,'#ffb451',5);
  const t=stageTarget(); if(t) dot(t.x,t.z,'#9fe8ff',6);
  const a=tx(hero.position.x,hero.position.z); drawHeroArrow(g,a[0],a[1],12);
};
ASH.interaction=function(){
  if(!this.in||!this.portal) return null;
  const p=hero.position;
  if(dist(p.x,p.z,this.portal.x,this.portal.z)<4.5)
    return {label:'بازگشت به نیزارده',f:()=>dialog('پرتال بازگشت','از دروازه‌ی خاکستر برگردی، به قله‌ی برفی نیزارده بازمی‌گردی.',[{t:'برگرد.',f:()=>{ closeModal(); ASH.exit(); }},bye])};
  return null;
};
