'use strict';
/* صدای رویه‌ای با WebAudio: بدون فایل خارجی تا بازی با file:// کار کند.
   برای جایگزینی با صداهای ساخته‌شده توسط AI:پوشه sounds/ بساز، فایل‌ها را همان‌جا بگذار و usePack را true کن. */
const SFX={
  ctx:null,master:null,sfxBus:null,ambBus:null,usePack:false,
  muted:false,vol:.75,pack:{},noise:null,amb:null,timer:null,lastStep:0,lastAmbient:0,
  packNames:['swing','bow','hit','heavy','hurt','flame','ward','potion','pickup','lamp','howl','boss','level','ui','build','zone','wind','fire','night'],
  init(){
    if(this.ctx) return;
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    try{ this.ctx=new AC(); }catch(e){ return; }
    const c=this.ctx;
    this.master=c.createGain(); this.sfxBus=c.createGain(); this.ambBus=c.createGain();
    const comp=c.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=4;
    this.sfxBus.connect(this.master); this.ambBus.connect(this.master); this.master.connect(comp); comp.connect(c.destination);
    this.applyVolume();
    /* بافر نویز مشترک */
    const n=c.sampleRate*2, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
    let last=0; for(let i=0;i<n;i++){ const w=Math.random()*2-1; last=(last+.08*w)/1.08; d[i]=w*.55+last*1.8; }
    this.noise=b;
    this.buildAmbient();
    if(this.usePack) this.loadPack();
  },
  unlock(){ this.init(); if(this.ctx&&this.ctx.state==='suspended') this.ctx.resume().catch(()=>{}); },
  applyVolume(){ if(!this.master) return; this.master.gain.setTargetAtTime(this.muted?0:this.vol,this.ctx.currentTime,.04); },
  setMuted(v){ this.muted=!!v; try{ localStorage.setItem('lantern-mute',this.muted?'1':'0'); }catch(e){} this.applyVolume(); },
  toggle(){ this.setMuted(!this.muted); return this.muted; },
  setVolume(v){ this.vol=Math.max(0,Math.min(1,v)); try{ localStorage.setItem('lantern-vol',String(this.vol)); }catch(e){} this.applyVolume(); },
  loadSettings(){ try{ this.muted=localStorage.getItem('lantern-mute')==='1'; const v=+localStorage.getItem('lantern-vol'); if(v>0) this.vol=Math.min(1,v); }catch(e){} },
  loadPack(){
    for(const name of this.packNames){
      const a=new Audio('sounds/'+name+'.mp3'); a.preload='auto'; a.volume=.9;
      a.addEventListener('error',()=>{ this.pack[name]=null; });
      this.pack[name]=a;
    }
  },
  /* ---- ابزارهای سنتز ---- */
  gain(v,at,a,d){ const g=this.ctx.createGain(); g.gain.setValueAtTime(.0001,at);
    g.gain.linearRampToValueAtTime(v,at+a); g.gain.exponentialRampToValueAtTime(.0001,at+a+d); return g; },
  tone(f,dur,type,v,o){
    if(!this.ctx||this.muted) return; o=o||{}; const c=this.ctx,t=c.currentTime+(o.delay||0);
    const osc=c.createOscillator(); osc.type=type||'triangle'; osc.frequency.setValueAtTime(f,t);
    if(o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20,o.to),t+dur);
    const g=this.gain(v||.06,t,o.atk||.005,dur);
    let node=osc;
    if(o.low){ const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=o.low; node.connect(lp); node=lp; }
    node.connect(g); g.connect(this.sfxBus); osc.start(t); osc.stop(t+dur+.06);
  },
  burst(dur,v,type,f,q,o){
    if(!this.ctx||this.muted||!this.noise) return; o=o||{}; const c=this.ctx,t=c.currentTime+(o.delay||0);
    const s=c.createBufferSource(); s.buffer=this.noise; s.loop=true;
    const flt=c.createBiquadFilter(); flt.type=type||'bandpass'; flt.frequency.setValueAtTime(f,t);
    if(o.to) flt.frequency.exponentialRampToValueAtTime(Math.max(40,o.to),t+dur);
    flt.Q.value=q||1;
    const g=this.gain(v,t,o.atk||.006,dur);
    s.connect(flt); flt.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t+dur+.06);
  },
  /* ---- محیط: باد، آتش فانوس، بمِ شب ---- */
  buildAmbient(){
    const c=this.ctx;
    const windSrc=c.createBufferSource(); windSrc.buffer=this.noise; windSrc.loop=true;
    const windF=c.createBiquadFilter(); windF.type='bandpass'; windF.frequency.value=380; windF.Q.value=.7;
    const windG=c.createGain(); windG.gain.value=.018;
    const wLfo=c.createOscillator(); wLfo.frequency.value=.09; const wLfoG=c.createGain(); wLfoG.gain.value=180;
    wLfo.connect(wLfoG); wLfoG.connect(windF.frequency);
    windSrc.connect(windF); windF.connect(windG); windG.connect(this.ambBus); windSrc.start(); wLfo.start();

    const fireSrc=c.createBufferSource(); fireSrc.buffer=this.noise; fireSrc.loop=true;
    const fireF=c.createBiquadFilter(); fireF.type='bandpass'; fireF.frequency.value=2600; fireF.Q.value=.9;
    const fireG=c.createGain(); fireG.gain.value=.004;
    fireSrc.connect(fireF); fireF.connect(fireG); fireG.connect(this.ambBus); fireSrc.start();

    const droneG=c.createGain(); droneG.gain.value=0;
    const droneF=c.createBiquadFilter(); droneF.type='lowpass'; droneF.frequency.value=240;
    [55,82.41,110].forEach((f,i)=>{ const o=c.createOscillator(); o.type=i===2?'triangle':'sine'; o.frequency.value=f; o.detune.value=i*4-4;
      const g=c.createGain(); g.gain.value=i===2?.3:.55; o.connect(g); g.connect(droneF); o.start(); });
    droneF.connect(droneG); droneG.connect(this.ambBus);
    this.amb={windG,fireG,droneG,droneF};
    this.timer=setInterval(()=>{
      if(!this.ctx||this.ctx.state!=='running'||this.muted) return;
      if(Math.random()<.6) this.burst(.04+Math.random()*.05,.008,'highpass',1800+Math.random()*2200,1,{atk:.002});
      if(this.night&&Math.random()<.18){
        const scale=[293.66,311.13,369.99,392,440,466.16,554.37];
        const f=scale[(Math.random()*scale.length)|0];
        this.tone(f,1.3,'triangle',.011,{atk:.04,low:1400});
        if(Math.random()<.4) this.tone(f*1.5,.9,'sine',.006,{delay:.28,atk:.05});
      }
    },700);
  },
  /* night/raid/boss/lantern: وضعیت محیط را هر چند فریم یک‌بار به‌روزرسانی می‌کند */
  setAmbient(o){
    if(!this.ctx) return; this.night=!!o.night;
    const t=this.ctx.currentTime, a=this.amb; if(!a) return;
    const tense=o.boss?1:o.raid?.7:0;
    a.windG.gain.setTargetAtTime(o.night?.032:.017,t,.8);
    a.fireG.gain.setTargetAtTime(o.lantern===false?.001:.005,t,.4);
    a.droneG.gain.setTargetAtTime(tense? .045*tense : (o.night?.016:0),t,1.2);
    a.droneF.frequency.setTargetAtTime(tense?420:240,t,1.2);
  },
  /* ---- افکت‌های بازی ---- */
  play(name,opt){
    this.unlock(); if(!this.ctx||this.muted) return;
    const p=this.pack[name]; if(this.usePack&&p&&p.readyState>=2){ try{ p.currentTime=0; p.play().catch(()=>{}); return; }catch(e){} }
    switch(name){
      case 'swing': { const h=!!opt; this.burst(h?.32:.18,h?.085:.055,'bandpass',h?1500:2100,.8,{to:h?320:520});
        if(h) this.tone(110,.2,'sine',.045,{to:60}); break; }
      case 'bow': this.burst(.16,.09,'bandpass',820,.7,{to:2400,atk:.002}); this.tone(330,.13,'triangle',.05,{to:105,low:1200}); break;
      case 'hit': { const h=!!opt; this.burst(h?.22:.12,h?.11:.07,'lowpass',2800,1,{atk:.002});
        [430,690,1180,1720].forEach((f,i)=>this.tone(f*(h?.85:1),(h?.28:.16)/(i*.35+1),'triangle',.045/(i+1),{atk:.002,low:4200}));
        this.tone(h?72:105,h?.26:.16,'sine',h?.14:.09,{to:40}); break; }
      case 'hurt': this.tone(115,.26,'sawtooth',.08,{to:52,low:400});
        this.burst(.18,.08,'lowpass',650,1); break;
      case 'flame': this.burst(.6,.13,'bandpass',700,.6,{to:2600,atk:.02});
        this.tone(95,.45,'sawtooth',.05,{to:55,low:500});
        for(let i=0;i<5;i++) this.burst(.06,.02,'highpass',2400,'',{delay:.08+i*.09,atk:.002}); break;
      case 'ward': [523.25,783.99,1046.5,1567.98].forEach((f,i)=>this.tone(f,1.1-i*.12,'sine',.038/(1+i*.3),{delay:i*.045,atk:.015}));
        this.burst(.3,.025,'highpass',3200,1,{atk:.02}); break;
      case 'potion': [420,560,740].forEach((f,i)=>this.tone(f,.18,'sine',.045,{delay:i*.07,atk:.005}));
        this.tone(988,.4,'triangle',.025,{delay:.22,atk:.01}); break;
      case 'pickup': this.tone(520,.13,'triangle',.045,{to:660,low:2200});
        this.burst(.05,.02,'bandpass',1800,2); break;
      case 'lamp': [392,587.33,783.99].forEach((f,i)=>this.tone(f,1.0,'sine',.035/(i*.5+1),{delay:i*.08,atk:.03})); break;
      case 'howl': { const c=this.ctx,t=c.currentTime;
        const o=c.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(210,t);
        o.frequency.linearRampToValueAtTime(370,t+.45); o.frequency.linearRampToValueAtTime(195,t+1.5);
        const vib=c.createOscillator(); vib.frequency.value=5.2; const vg=c.createGain(); vg.gain.value=11; vib.connect(vg); vg.connect(o.frequency);
        const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=680; f.Q.value=2.2;
        const g=this.gain(.07,t,.2,1.35); o.connect(f); f.connect(g); g.connect(this.sfxBus);
        o.start(t); vib.start(t); o.stop(t+1.7); vib.stop(t+1.7);
        this.burst(1.2,.015,'bandpass',900,1,{atk:.2}); break; }
      case 'boss': case 'raid': case 'horn': { const h=name==='boss';
        [55,82.41,110].forEach((f,i)=>this.tone(f*(h?1:1.12),h?1.9:1.2,'sawtooth',.055/(i+1),{atk:.25,low:340}));
        this.burst(h?.8:.5,.035,'lowpass',500,1,{atk:.2}); break; }
      case 'level': [293.66,369.99,440,587.33].forEach((f,i)=>this.tone(f,.42,'triangle',.045,{delay:i*.085,atk:.01,low:2400})); break;
      case 'zone': [293.66,440,587.33,880].forEach((f,i)=>this.tone(f,1.5,'sine',.03,{delay:i*.11,atk:.12})); break;
      case 'build': this.tone(180,.16,'triangle',.08,{to:90}); this.burst(.12,.06,'bandpass',1400,2);
        this.tone(620,.22,'triangle',.04,{delay:.09,low:2600}); break;
      case 'gate': case 'thud': this.tone(name==='gate'?140:80,.24,'sine',.1,{to:42});
        this.burst(.18,.06,'lowpass',name==='gate'?1100:500,1); break;
      case 'windup': this.tone(180,.16,'sine',.03,{to:320}); break;
      case 'die': this.tone(260,.45,'sawtooth',.06,{to:65,low:700}); this.burst(.3,.06,'lowpass',900,1); break;
      case 'ui': this.tone(480,.06,'triangle',.025,{to:360,low:1800}); break;
      case 'step': { const t=this.ctx.currentTime; if(t-this.lastStep<.22) return; this.lastStep=t;
        this.burst(.07,.012,'lowpass',420,1,{atk:.003}); break; }
      default: this.beep(440,.08,'triangle',.04);
    }
  },
  /* سازگاری با کد قدیمی */
  beep(f,d,type,v){
    this.unlock(); if(!this.ctx||this.muted) return;
    this.tone(f,d,type==='square'?'triangle':(type||'triangle'),(v||.05)*.75,{low:2200});
  }
};
SFX.loadSettings();
