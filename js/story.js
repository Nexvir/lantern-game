'use strict';
/* داستان دو فصلی، شخصیت‌ها و مأموریت‌های جانبی */
const NPCS=[
  {id:'elder',name:'کدخدا بهرام',cloth:0x6a3d2a,hair:0xbbbbbb},
  {id:'healer',name:'نارینِ گیاه‌دان',cloth:0x3d5e34,hair:0x3a2416},
  {id:'smith',name:'رستم آهنگر',cloth:0x444444,hair:0x111111},
  {id:'captain',name:'فرمانده سیاوش',cloth:0x2e4a70,hair:0x1a1a1a},
  {id:'hunter',name:'گلنارِ ردزن',cloth:0x6a5a2e,hair:0x8a3a1a},
  {id:'widow',name:'مهتاب',cloth:0x54486a,hair:0x222222},
  {id:'miller',name:'یاور آسیابان',cloth:0x8a7a5a,hair:0x666666}
].map(n=>{ const f=frontOf(PEOPLE_HOUSES[n.id]); return Object.assign(n,{x:f.x,z:f.z}); });
const STAGES={
  start:'با کدخدا بهرام در دهکده حرف بزن.',
  hounds:'سگ‌های مه را در جنگل خاموش (شمال) بکش.',
  houndsDone:'به کدخدا گزارش بده.',
  herbs:'۳ مه‌گل بچین و برای نارین ببر.',
  stones:'سه سنگ‌نوشته ویرانه‌های آسیاب (غرب) را بخوان.',
  boss:'به قلب مرداب سیاه (شرق) برو.',
  rebuild:'فصل دوم: از دیوان روستا (B) دیوار و سربازخانه بساز.',
  recruit:'دست‌کم ۳ سرباز استخدام کن (فرمانده سیاوش).',
  raid:'اولین حمله خاکستر را دفع کن.',
  wolf:'با گلنار حرف بزن و گرگِ کنام (شمال‌شرق) را رام کن.',
  scout:'دیده‌بان خاکستر را در اردوگاه (شمال‌غرب) شکست بده.',
  warn:'خبر اردوگاه را به کدخدا برسان.',
  siege:'محاصره: سردار خاکستر را شکست بده.',
  end:'با کدخدا بهرام درباره‌ی راه تازه حرف بزن.',
  ch3_seal:'دروازه‌ی غروب را در معدن جنوبی ببند (مأموریت «دروازه‌ی غروب»، کلید N).',
  ch3_bridge:'پل خاکستر را در ویرانه‌های غرب پس بگیر (کلید N).',
  ch3_camp:'به اردوگاه دومِ خاکستر (شمال‌غرب) حمله کن و فرماندهانش را بگیر (کلید N).',
  end2:'فصل سوم تمام شد. راه غروب بسته است، اما لشکرهای دیگر هنوز در راهند.',
  nightly:'شب‌ها لشکر خاکستر حمله می‌کند. تا منبع آن نابود نشود، حمله‌ها ادامه دارد. از کارگرها خبر بگیر.',
  portal:'پرتالی بالای قله‌ی برفی (شمال‌غرب) پیدا شده. از آن رد شو.',
  ash_land:'وارد سرزمین خاکستر شده‌ای. از دروازه بگذر و غول دروازه‌بان را شکست بده.',
  ash_gate:'غول دروازه‌بان را در دروازه‌ی خاکستر شکست بده.',
  ash_bridge:'به‌سوی شمال برو و ترول پل را شکست بده.',
  ash_king:'از پل گذشته‌ای. پادشاه خاکستر در تخت‌گاه وحشت (شمال) منتظر است. با کمان و شعله آماده شو.',
  ash_done:'پادشاه خاکستر نابود شد. حمله‌های شبانه پایان یافت.'
};
const STONE_TEXT=[
  '«سال قحطی، مه‌بانو دختر آسیابان آب را از گندم‌ها دور نگه داشت. هیچ‌کس تشکر نکرد.»',
  '«وقتی سیل آمد گفتند کار اوست. مردی که بعدها کدخدا شد، طناب را آورد.»',
  '«او را با سنگی به پا به مرداب سپردند. پسرش هنوز در گهواره بود و فانوسی بالای سرش.»'
];
const CAMP_NOTE='«مه که برخیزد، مرز بی‌نگهبان می‌ماند. سی سال آن زن ما را پشت مه نگه داشت. اکنون راه باز است. — سردار»';
function stageTarget(){
  switch(S.stage){
    case 'start': case 'houndsDone': case 'warn': return NPCS[0];
    case 'hounds': return {x:PLACES.forest.x,z:PLACES.forest.z+20};
    case 'herbs': return S.herbs>=3?NPCS[1]:null;
    case 'stones': return W.stones.find(s=>!S.read.includes(s.i))||null;
    case 'boss': return PLACES.marsh;
    case 'rebuild': return V.board;
    case 'recruit': return NPCS[3];
    case 'wolf': return S.wolf.step?PLACES.den:NPCS[4];
    case 'scout': return PLACES.camp;
    case 'ch3_seal': return PLACES.quarry;
    case 'ch3_bridge': return PLACES.ruins;
    case 'ch3_camp': return PLACES.camp;
    case 'ash_land': case 'ash_gate': case 'ash_bridge': case 'ash_king': {
      if(!ASH.in) return PORTAL;
      const t=S.stage==='ash_bridge'?ASH.monsters.find(m=>m.type==='troll'&&!m.dead):S.stage==='ash_king'?ASH.monsters.find(m=>m.boss&&!m.dead):ASH.monsters.find(m=>m.type==='ogre'&&!m.dead);
      return t?{x:t.m.root.position.x,z:t.m.root.position.z}:PORTAL; }
    case 'ash_done': return PORTAL;
    default: return null;
  }
}
function questText(){
  let t='<b>'+STAGES[S.stage]+'</b>';
  if(S.stage==='hounds') t+=' ('+S.hounds+'/4)';
  if(S.stage==='herbs') t+=' ('+Math.min(3,S.herbs)+'/3)';
  if(S.stage==='stones') t+=' ('+S.read.length+'/3)';
  if(S.stage==='rebuild') t+=' (دیوار '+(S.village.walls?'✓':'✗')+'، سربازخانه '+(S.village.barracks?'✓':'✗')+')';
  if(S.stage==='recruit') t+=' ('+S.army.length+'/3)';
  if(S.stage==='wolf'&&S.wolf.step) t+=' (اعتماد '+S.wolf.trust+'/3، گوشت '+S.meat+')';
  if(S.bowQuest===1) t+='<br>مأموریت گلنار: سگ مه '+(S.bowHounds||0)+'/۳ — سپس پیش گلنار برگرد';
  if(STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('ash_land')&&S.stage!=='ash_done') t+='<br>هیولاهای خاکستر کشته‌شده: '+(S.ashKills||0);
  if(S.contract===1) t+='<br>قرارداد: سنگ‌بان معدن (جنوب)';
  if(S.contract===2) t+='<br>قرارداد: مزدت را از رستم بگیر';
  if(S.child===1) t+='<br>نیکی را در ویرانه‌ها (غرب) پیدا کن';
  if(V.raid) t+='<br>⚔ مهاجم: '+V.raid.list.filter(e=>e.hp>0).length+' · استقامت روستا '+Math.ceil(V.integrity)+'/'+V.maxIntegrity();
  return t;
}
function setStage(s){ S.stage=s; toast('مأموریت تازه: '+STAGES[s]); SFX.play('zone'); save(); }
const bye={t:'بدرود.',f:()=>closeModal()};
const say=(who,text,opts)=>dialog(who,text,opts||[bye]);

/* گلنار به لشکر می‌پیوندد: کماندار درجه ۲ با نام خودش، و دیگر در روستا قابل گفت‌وگو نیست */
function golnarJoin(){
  S.golnar=true; S.army.push({name:'گلنار',type:'bow',rank:2});
  const e=npcs.find(n=>n.id==='hunter'); if(e){ e.gone=true; if(e.m) e.m.visible=false; W.removeTag('npc-hunter'); }
  A.sync(); SFX.play('lamp'); toast('گلنار به لشکر پیوست (کماندار درجه ۲)'); save();
}
/* بهرام بعد از نبرد نهایی گریخت؛ گلنار او را در اردوگاه گرفت. سیاوش خبر راه غروب را می‌دهد */
function bahramGone(how){
  S.bahram=how; const e=npcs.find(n=>n.id==='elder'); if(e){ e.gone=true; if(e.m) e.m.visible=false; W.removeTag('npc-elder'); } save();
}
function talk(id){
  if(id==='captain'){
    if(S.stage==='end'&&S.q>=10) return say('فرمانده سیاوش','راه غروب باز شده است. بهرام گریخته و پیدا نیست. آماده‌ای برای زیر کوه؟',[{t:'آماده‌ام.',f:()=>{ closeModal(); setStage('ch3_seal'); }},{t:'هنوز نه.',f:closeModal}]);
    return A.barracksMenu();
  }
  if(id==='elder'){
    if(S.stage==='start') return say('کدخدا بهرام','فانوس‌دار؟ فکر می‌کردم نسلتان تمام شده. سه شب است گله‌ها تکه‌پاره می‌شوند. سگ‌هایی از مه، از سمت جنگل.',[
      {t:'چهار تایشان را می‌کشم.',f:()=>{ closeModal(); S.hounds=0; setStage('hounds'); }},
      {t:'قبل از سگ‌ها، مرداب چه خبر است؟',f:()=>say('کدخدا بهرام','(دستش می‌لرزد) مرداب، مرداب است. آن‌جا کاری نداری.',[{t:'باشد...',f:()=>talk('elder')}])}]);
    if(S.stage==='houndsDone') return say('کدخدا بهرام','کارت خوب بود. این ۶۰ سکه. ولی مه هنوز پایین نرفته. نارین شاید بداند چرا.',[{t:'سکه را بگیر.',f:()=>{ S.coins+=60; closeModal(); setStage('herbs'); }}]);
    if(S.stage==='boss') return say('کدخدا بهرام',S.confront?'گفتم که... ترسیده بودیم. همه ترسیده بودیم.':'چرا این‌طور نگاهم می‌کنی؟',[
      {t:'طناب را تو بردی.',f:()=>{ S.confront=true; save(); say('کدخدا بهرام','...آری. و سی سال است هر شب صدایش را می‌شنوم. اگر می‌توانی آرامش کنی، من در میدان ده همه‌چیز را می‌گویم.'); }},bye]);
    if(S.stage==='warn') return say('کدخدا بهرام','سردار... پس تمام این سال‌ها مهِ او ما را از لشکر پنهان می‌کرد. ما نگهبان خودمان را کشتیم. امشب می‌آیند. چه کنیم؟',[
      {t:'همه پشت دیوار. من جلو می‌ایستم.',f:()=>{ closeModal(); S.plan='wall'; setStage('siege'); S.coins+=150; V.startRaid('siege'); }},
      {t:'اهالی هم مسلح شوند. (دو سرباز داوطلب)',f:()=>{ closeModal(); S.plan='people'; S.army.push({type:'spear',rank:1},{type:'bow',rank:1}); A.sync(); setStage('siege'); V.startRaid('siege'); }},
      {t:'هنوز آماده نیستم.',f:closeModal}]);
    if(S.stage==='siege'&&!V.raid) return say('کدخدا بهرام','برگشته‌اند. آماده‌ای؟',[{t:'بیایند.',f:()=>{ closeModal(); V.startRaid('siege'); }},{t:'نه هنوز.',f:closeModal}]);
    if(S.stage==='raid'&&!V.raid) return say('کدخدا بهرام','دیده‌بان‌ها مشعل دیده‌اند. وقتی آماده بودی زنگ را می‌زنیم.',[{t:'زنگ را بزن.',f:()=>{ closeModal(); V.startRaid('story'); }},{t:'کمی صبر کن.',f:closeModal}]);
    if(S.stage==='end'){
      if(S.q<10) return say('کدخدا بهرام','نخست همه‌ی مأموریت‌های نیزارده را تمام کن. بعد از راه تازه حرف می‌زنیم.');
      return say('کدخدا بهرام','سیاوش از کوه برگشته. زیر کوه دروازه‌ای باز شده که مه‌بانو بسته بود. اگر لشکر از آن رد شود، دیگر مه‌ای نیست که پنهانمان کند.',[{t:'بگو چه باید کرد.',f:()=>{ closeModal(); setStage('ch3_seal'); }},bye]);
    }
    if(S.stage.startsWith('ch3')) return say('کدخدا بهرام',STAGES[S.stage]);
    if(S.stage==='end2') return say('کدخدا بهرام',S.ending==='peace'?'نام مه‌بانو را بر دروازه کنده‌ایم. حالا هر که وارد می‌شود می‌خواندش.':'اگر آن شب جور دیگری تمام شده بود، شاید مه هنوز نگهبانمان بود.');
    return say('کدخدا بهرام','مه منتظر کسی نمی‌ماند، فانوس‌دار.');
  }
  if(id==='healer'){
    const opts=[{t:'ساخت معجون (۲ مه‌گل)',dis:S.herbs<2,f:()=>{ S.herbs-=2; S.potions++; toast('یک معجون ساختی'); save(); talk('healer'); }},bye];
    if(S.stage==='herbs'&&S.herbs>=3) return say('نارین','این مه‌گل‌ها فقط جایی می‌رویند که اشک ریخته شده. برو آسیاب کهنه. سنگ‌ها حرف می‌زنند.',[{t:'مه‌گل‌ها را بده.',f:()=>{ S.herbs-=3; S.potions+=2; closeModal(); toast('۲ معجون گرفتی'); setStage('stones'); }}]);
    return say('نارین','زخم‌هایت را نشانم بده. یا اگر مه‌گل داری، برایت معجون می‌جوشانم.',[{t:'استراحت کن (جان کامل)',f:()=>{ P.hp=maxHp(); closeModal(); toast('حالت بهتر شد'); }},...opts]);
  }
  if(id==='smith'){
    const cost=80+S.blade*70,cap=5+S.village.forge*2,opts=[];
    if(S.contract===0) opts.push({t:'قرارداد شکار داری؟',f:()=>say('رستم','در معدن جنوبی چیزی از سنگ بیدار شده. ۲۰۰ سکه. تیغت را اول تیز کن.',[{t:'قبول.',f:()=>{ S.contract=S.golemDead?2:1; save(); closeModal(); }},bye])});
    if(S.contract===1) opts.push({t:'لغو قرارداد سنگ‌بان',cls:'ghost',f:()=>{ S.contract=0; save(); toast('قرارداد سنگ‌بان لغو شد'); talk('smith'); }});
    if(S.contract===2) opts.push({t:'سنگ‌بان مرد. مزدم؟',f:()=>{ S.contract=3; S.coins+=200; S.stone+=15; toast('+۲۰۰ سکه و ۱۵ سنگ'); save(); talk('smith'); }});
    if(!S.bow) opts.push({t:'ساختن کمان (۸ هیزم + ۵ سنگ)',dis:S.wood<8||S.stone<5,f:()=>{ S.wood-=8; S.stone-=5; closeModal(); toast('رستم کمانت را ساخت'); giveBow(15); }});
    else opts.push({t:'خرید ۱۵ تیر — ۲۵ سکه',dis:S.coins<25,f:()=>{ S.coins-=25; S.arrows+=15; SFX.play('pickup'); toast('۱۵ تیر گرفتی؛ تیرها: '+S.arrows); save(); talk('smith'); }});
    opts.push({t:'تیزکردن داس‌نیزه (+۶ آسیب) — '+cost+' سکه',dis:S.coins<cost||S.blade>=cap,f:()=>{ S.coins-=cost; S.blade++; SFX.play('build'); save(); talk('smith'); }},bye);
    return say('رستم آهنگر','آهن خوب دارم، حوصله کم. سکه‌هایت: '+S.coins+' · تیغ '+S.blade+'/'+cap,opts);
  }
  if(id==='hunter'){
    if((S.stage==='warn'||S.stage==='siege')&&!S.golnar) { const full=A.cap()<=S.army.length; return say('گلنار','بهرام نمی‌تواند تنها بایستد. من هم می‌آیم. تیرهایم از بالای دیوار تا دروازه می‌رسند. می‌خواهم کمک کنم.'+(full?' (سربازخانه جا ندارد؛ اول جای بیشتری بساز.)':''),[{t:'بیا کنارم بایست.',dis:full,f:()=>{ closeModal(); golnarJoin(); }},{t:'نه، خودم تنها کافی‌ام.',f:closeModal}]); }
    if(S.golnar) return say('گلنار','کنار دیوار منتظرتم. تیر تو، تیر من.');
    const buyArrows={t:'خرید ۱۵ تیر — ۲۵ سکه',dis:S.coins<25,f:()=>{ S.coins-=25; S.arrows+=15; SFX.play('pickup'); toast('۱۵ تیر گرفتی؛ تیرها: '+S.arrows); save(); talk('hunter'); }};
    const bowOffer=()=>say('گلنار','کمانم را دیده‌ای؟ تیرم هیچ‌وقت خطا نمی‌رود. اگر می‌خواهی مال تو شود، اول ثابت کن چشم داری: سه سگ مه در جنگل خاموش (شمال) بکش و برگرد.',[{t:'قبول است. (سه سگ مه بکش)',f:()=>{ S.bowQuest=1; S.bowHounds=0; closeModal(); toast('مأموریت تازه: سه سگ مه بکش و پیش گلنار برگرد'); save(); }},bye]);
    if(S.stage==='wolf'&&!S.wolf.step&&!S.wolf.tamed){
      const opts=[{t:'می‌روم. (۲ تکه گوشت بگیر)',f:()=>{ S.wolf.step=1; S.meat+=2; closeModal(); save(); }}];
      if(!S.bow&&S.bowQuest!==1&&S.bowQuest!==2) opts.push({t:'اول از کمانت بگو.',f:()=>{ closeModal(); bowOffer(); }});
      return say('گلنار','اسمش زغال است. مادرش را سربازان خاکستر کشتند. خودش در تله گیر کرده و سگ‌های مه دورش می‌چرخند. اول سگ‌ها را دور کن، تله را باز کن، بعد سه بار با گوشت نزدیکش شو. گوشت از سگ‌های مه می‌افتد.',[...opts,bye]);
    }
    if(S.bowQuest===1){
      if((S.bowHounds||0)>=3) return say('گلنار','سه سگ مه افتادند. چشم داری، فانوس‌دار. کمانم مال توست؛ تیرها را هدر نده. کلید C شلیک است و دکمه کمان روی موبایل.',[{t:'کمان را بگیر (۲۵ تیر)',f:()=>{ closeModal(); S.bowQuest=2; giveBow(25); }}]);
      return say('گلنار','هنوز سه سگ مه کامل نشده‌اند: '+(S.bowHounds||0)+'/۳. جنگل خاموش، شمال دهکده. سگ‌های مه تندند؛ با جاخالی (Space) دورشان شو.',[{t:'مأموریت کمان را لغو می‌کنم',cls:'ghost',f:()=>{ S.bowQuest=0; S.bowHounds=0; closeModal(); toast('مأموریت کمان گلنار لغو شد'); save(); }},bye]);
    }
    if(S.wolf.tamed) return say('گلنار','زغال تو را انتخاب کرده. H: بمان یا بیا. Z: زوزه.',S.bow?[buyArrows,bye]:[bye]);
    if(!S.bow&&S.bowQuest!==2) return bowOffer();
    if(S.bow) return say('گلنار','تیرهایت چطور است؟ شکار را با C بزن.',[buyArrows,bye]);
    return say('گلنار','رد پای گرگ بزرگی در شمال‌شرق دیده‌ام. هنوز وقتش نیست سراغش بروی.');
  }
  if(id==='widow'){
    if(S.child===0) return say('مهتاب','دخترم نیکی از دیشب برنگشته. همیشه می‌گفت سنگ‌های آسیاب برایش قصه می‌گویند.',[{t:'پیدایش می‌کنم.',f:()=>{ S.child=1; closeModal(); save(); }},bye]);
    if(S.child===2) return say('مهتاب','نیکی! ... هرچه دارم مال تو.',[{t:'چیزی نمی‌خواهم. (مردم داوطلب می‌شوند: +۱ کماندار)',f:()=>{ S.child=3; S.army.push({type:'bow',rank:1}); A.sync(); closeModal(); save(); }},{t:'پاداش را بگیر (۱۲۰ سکه)',f:()=>{ S.child=3; S.coins+=120; closeModal(); save(); }}]);
    return say('مهتاب',S.child===1?'تو را به خدا، عجله کن.':'نیکی هر شب فانوست را نقاشی می‌کند.');
  }
  if(id==='miller'){
    if(!S.grain) return say('یاور آسیابان','کسی شب‌ها از انبار گندم می‌برد. دیدمش: جوانی است که سه خواهر کوچک دارد. بگویم سیاوش دستگیرش کند؟',[
      {t:'ببخشش و سهم گندم بده. (−۴۰ سکه، او سرباز می‌شود)',dis:S.coins<40,f:()=>{ S.coins-=40; S.grain='mercy'; S.army.push({type:'spear',rank:0}); A.sync(); closeModal(); save(); }},
      {t:'قانون قانون است. (+۶۰ سکه جریمه)',f:()=>{ S.grain='law'; S.coins+=60; closeModal(); save(); }},bye]);
    return say('یاور آسیابان',S.grain==='mercy'?'پسرک حالا زودتر از همه سر پست است. حق با تو بود.':'دزدی تمام شد. خواهرهایش دیگر در کوچه دیده نمی‌شوند.');
  }
}
function readStone(i){
  const fresh=S.stage==='stones'&&!S.read.includes(i); if(fresh) S.read.push(i);
  say('سنگ‌نوشته',STONE_TEXT[i],[{t:'ادامه',f:()=>{ closeModal(); if(S.stage==='stones'&&S.read.length===3){ setStage('boss'); say('فانوس‌دار','فانوسِ بالای گهواره... فانوسِ خودم است. مه‌بانو مادر من بود.',[{t:'برخیز.',f:closeModal}]); } else save(); }}]);
}
function meetMother(){
  const slay=()=>{ closeModal(); spawnBoss(); }, opts=[{t:'داس‌نیزه را بالا ببر. مه باید تمام شود.',f:slay}];
  if(S.confront) opts.unshift({t:'«کدخدا حقیقت را خواهد گفت. آرام بگیر، مادر.»',f:()=>{ S.ending='peace'; closeModal(); finishAct1(); }});
  say('سوگوارِ مرداب','فانوسم... تو آن را نگه داشتی. آن‌ها مرا فراموش کردند. بگذار مه همه‌شان را ببرد.',opts);
}
function finishAct1(){
  setStage('rebuild'); S.xp+=300; S.wood+=10; S.coins+=100; levelCheck();
  say('پایان فصل اول',(S.ending==='peace'?'مه آرام پایین نشست. مادرت پیش از رفتن گفت: «من فقط انتقام نبودم. دیوار هم بودم.»':'مه پاره شد و آفتاب آمد. آخرین زمزمه‌اش این بود: «حالا چه کسی شما را پنهان می‌کند؟»')+'\n\nصبح فردا سواری زخمی رسید: لشکر خاکستر از پشت کوه راه افتاده. روستا باید دژ شود. (۱۰ هیزم و ۱۰۰ سکه گرفتی)',[{t:'آماده می‌شویم.',f:closeModal}]);
}
function readCamp(){ say('نامه سردار',CAMP_NOTE,[{t:'باید خبر بدهم.',f:closeModal}]); }
function storyRaidWon(kind){
  if(kind==='nightly'){ S.nightStreak=(S.nightStreak||0)+1; if(S.nightStreak>=2&&!S.portalReport){ S.portalReport=true; toast('خبری از کارگرها می‌رسد...'); } save(); return; }
  if(kind==='story'&&S.stage==='raid'){ setStage('wolf'); say('فرمانده سیاوش','این‌ها فقط پیشقراول بودند. ما به چشم و دندان بیشتری نیاز داریم. گلنار از یک گرگ حرف می‌زند.'); }
  if(kind==='siege'){ setStage('end'); S.xp+=500; levelCheck();
    say(S.ending==='peace'?'پایان: فانوسِ شهر':'پایان: دیوارِ تنها',
      (S.ending==='peace'?'وقتی سردار افتاد، مه از مرداب برخاست و بازماندگان لشکر را در خود گم کرد. مادرت هنوز نگهبان است، این بار با رضایت.':'سردار افتاد، اما مهی نیامد که کمک کند. هر شب باید خودتان نگهبانی بدهید.')+' '+
      (S.plan==='people'?'اهالی نیزارده فهمیدند می‌توانند از خود دفاع کنند.':'اهالی تو را «دیوار نیزارده» می‌نامند.')+(S.grain==='mercy'?' پسرک گندم‌دزد پرچم روستا را بالا برد.':''),[{t:'او را به مردم تحویل می‌دهم.',f:()=>{ closeModal(); bahramGone('handed'); S.coins+=50; toast('بهرام به مردم تحویل داده شد (+۵۰ سکه)'); }},{t:'او را می‌کشم.',f:()=>{ closeModal(); bahramGone('killed'); S.xp+=150; toast('بهرام کشته شد (+۱۵۰ تجربه)'); }},{t:'با او پیمان می‌بندم تا ثروتش بماند.',f:()=>{ closeModal(); bahramGone('pact'); S.coins+=120; toast('پیمان بسته شد (+۱۲۰ سکه)'); }}]); }
}
/* قفل بخش‌ها: هر بخش تا رسیدن داستان به مرحله‌ی مشخص در مه غلیظ می‌ماند (نقشه و ورود) */
const STAGE_ORDER=['start','hounds','houndsDone','herbs','stones','boss','rebuild','recruit','raid','wolf','scout','warn','siege','end','ch3_seal','ch3_bridge','ch3_camp','end2','nightly','portal','ash_land','ash_gate','ash_bridge','ash_king','ash_done'];
const ZONE_UNLOCK={village:'start',forest:'start',ruins:'herbs',marsh:'boss',quarry:'rebuild',den:'raid',camp:'scout',snow:'portal'};
const ZONE_NOTE={snow:'مه از قله‌های برفی کنار رفت؛ نوری کبود بالای کوه دیده می‌شود.',ruins:'مه کنار آسیاب کم شد. سنگ‌نوشته‌ها و ردّ نیزارده‌ای‌ها اینجاست.',marsh:'مه مرداب اندکی پس رفت؛ از زیر آب صدایی می‌آید.',quarry:'راه معدن جنوب باز شد. گفته‌اند زیرش دروازه‌ای هست.',den:'ردّ گرگ‌ها به کنام رسید.',camp:'اردوگاه خاکستر در مه پیداست.'};
function zoneOpen(k){ const need=ZONE_UNLOCK[k]; if(!need) return true; return STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf(need); }
function zoneClamp(p){
  for(const k in ZONE_UNLOCK){ if(zoneOpen(k)) continue; const z=PLACES[k], lim=z.r+1.5, d=Math.hypot(p.x-z.x,p.z-z.z);
    if(d<lim){ const a=d>1e-3?Math.atan2(p.z-z.z,p.x-z.x):0; p.x=z.x+Math.cos(a)*lim; p.z=z.z+Math.sin(a)*lim;
      const now=performance.now(); if(!zoneClamp.t||now-zoneClamp.t>2500){ zoneClamp.t=now; toast('مه غلیظ است؛ داستان هنوز این بخش را باز نکرده.'); } } }
}
/* مه غلیظ سه‌بعدی: استوانه‌ی نیمه‌شفاف با بافت مه که وقتی بخش باز شود کم‌کم محو می‌شود */
const ZONE_MIST={};
/* مه غلیظ: دیواره و سقف مات؛ پشت آن چیزی دیده نمی‌شود */
function makeZoneMist(scene){
  const c=document.createElement('canvas'); c.width=64; c.height=128; const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,128); gr.addColorStop(0,'rgba(150,160,170,1)'); gr.addColorStop(1,'rgba(150,160,170,1)');
  g.fillStyle=gr; g.fillRect(0,0,64,128); for(let i=0;i<70;i++){ g.fillStyle='rgba(200,208,216,'+(.1+Math.random()*.3)+')'; g.beginPath(); g.arc(Math.random()*64,Math.random()*128,5+Math.random()*12,0,7); g.fill(); }
  const tex=new THREE.CanvasTexture(c); tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(8,1);
  for(const k in ZONE_UNLOCK){ if(k==='village'||k==='forest') continue; const z=PLACES[k], H=40;
    const mt=new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:zoneOpen(k)?0:1,depthWrite:true,side:THREE.DoubleSide,fog:false,color:0x9aa5b0});
    const cap=new THREE.MeshBasicMaterial({color:0x9aa5b0,transparent:true,opacity:mt.opacity,fog:false,side:THREE.DoubleSide});
    const grp=new THREE.Group(); grp.position.set(z.x,W.height(z.x,z.z),z.z);
    const wall=new THREE.Mesh(new THREE.CylinderGeometry(z.r,z.r,H,56,1,true),mt); wall.position.y=H/2; grp.add(wall);
    const top=new THREE.Mesh(new THREE.CircleGeometry(z.r,56),cap); top.rotation.x=-Math.PI/2; top.position.y=H; grp.add(top);
    grp.visible=!zoneOpen(k); scene.add(grp); ZONE_MIST[k]={grp,mt,cap}; }
  makeZoneMist.tex=tex;
}
function zoneMistUpdate(){
  for(const k in ZONE_MIST){ const m=ZONE_MIST[k], target=zoneOpen(k)?0:1;
    m.mt.opacity+=(target-m.mt.opacity)*.03; m.cap.opacity=m.mt.opacity;
    m.grp.visible=m.mt.opacity>.01; }
  if(makeZoneMist.tex) makeZoneMist.tex.offset.x+=.0006;
}
function zoneTick(){
  zoneMistUpdate();
  S.zones=S.zones||{};
  for(const k in ZONE_UNLOCK){ if(!S.zones[k]&&zoneOpen(k)){ S.zones[k]=1; if(ZONE_NOTE[k]){ toast('بخش تازه: '+PLACES[k].name); toast(ZONE_NOTE[k]); SFX.play('zone'); } } }
}
/* پرتال روی بلندترین نقطه‌ی قله‌ی برفی ساخته می‌شود */
let PORTAL=null;
function buildPortal(){
  if(PORTAL) return;
  const P0=PLACES.snow; let best={x:P0.x,z:P0.z,h:-1e9};
  for(let dx=-44;dx<=44;dx+=2) for(let dz=-44;dz<=44;dz+=2){ if(dx*dx+dz*dz>44*44) continue; const x=P0.x+dx,z=P0.z+dz,h=W.height(x,z); if(h>best.h) best={x,z,h}; }
  const g=new THREE.Group(); g.position.set(best.x,best.h+.2,best.z); scene.add(g);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.35,10,40),new THREE.MeshBasicMaterial({color:0x9fe8ff})); ring.position.y=3.2; g.add(ring);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(2.7,40),new THREE.MeshBasicMaterial({color:0x4fd0ff,transparent:true,opacity:.35,side:THREE.DoubleSide})); disc.position.y=3.2; g.add(disc);
  PORTAL={x:best.x,z:best.z,g,disc};
}
function enterPortal(){
  dialog('پرتال خاکستر','پرتال می‌درخشد و از آن سرمای خاکستری بیرون می‌آید. آن‌طرف، سرزمین خاکستر است؛ جایی که حمله‌ها از آن‌جا می‌آیند.',[{t:'قدم می‌گذارم.',f:()=>{ closeModal(); enterAshLand(); }},bye]);
}
function enterAshLand(){
  if(STAGE_ORDER.indexOf(S.stage)<STAGE_ORDER.indexOf('ash_land')) setStage('ash_land');
  /* مپ ۲ (سرزمین خاکستر) در js/ashland.js ساخته شده؛ پرتال واقعی ۱→۲ آن‌جاست */
  ASH.enter();
}
/* نابودی پادشاه خاکستر: حمله‌های شبانه متوقف می‌شود */
function ashKingSlain(){
  S.ashDone=true; S.nightly=false; S.xp+=1000; S.coins+=500; levelCheck(); setStage('ash_done'); toast('پادشاه خاکستر نابود شد! +۵۰۰ سکه، +۱۰۰۰ تجربه','gold'); save();
}
function storyTick(){
  zoneTick();
  if(S.stage==='end2'){ S.nightly=true; setStage('nightly'); }
  if(STAGE_ORDER.indexOf(S.stage)>=STAGE_ORDER.indexOf('portal')&&!PORTAL) buildPortal();
  if(PORTAL) PORTAL.disc.material.opacity=.3+.1*Math.sin(clock*3);
  if(S.portalReport&&!S.portalSeen&&!V.raid&&S.stage==='nightly'){ S.portalSeen=true; setStage('portal'); say('کارگر (بدو بدو آمده)','یک پورتال پیدا کردم! بالای کوه‌های برفی. خاکستری‌ها از همان‌جا می‌آمدند.'); }
  if(S.stage==='rebuild'&&S.village.walls&&S.village.barracks) setStage('recruit');
  if(S.stage==='recruit'&&S.army.length>=3) setStage('raid');
  if(S.stage==='wolf'&&S.wolf.tamed) setStage('scout');
  if(S.stage==='scout'&&S.captainDead) setStage('warn');
  if(S.stage==='ch3_seal'&&S.q>=11) setStage('ch3_bridge');
  if(S.stage==='ch3_bridge'&&S.q>=12) setStage('ch3_camp');
  if(S.stage==='ch3_camp'&&S.q>=13){ setStage('end2'); S.xp+=800; S.coins+=400; levelCheck(); toast('فصل سوم تمام شد! +400 سکه'); }
}
