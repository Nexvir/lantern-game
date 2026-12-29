'use strict';
/* داستان دو فصلی، شخصیت‌ها و مأموریت‌های جانبی */
const NPCS=[
  {id:'elder',name:'کدخدا بهرام',x:-7,z:-9,cloth:0x6a3d2a,hair:0xbbbbbb},
  {id:'healer',name:'نارینِ گیاه‌دان',x:12,z:2,cloth:0x3d5e34,hair:0x3a2416},
  {id:'smith',name:'رستم آهنگر',x:-10,z:8,cloth:0x444444,hair:0x111111},
  {id:'captain',name:'فرمانده سیاوش',x:14,z:24,cloth:0x2e4a70,hair:0x1a1a1a},
  {id:'hunter',name:'گلنارِ ردزن',x:-4,z:26,cloth:0x6a5a2e,hair:0x8a3a1a},
  {id:'widow',name:'مهتاب',x:14,z:-10,cloth:0x54486a,hair:0x222222},
  {id:'miller',name:'یاور آسیابان',x:-24,z:-4,cloth:0x8a7a5a,hair:0x666666}
];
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
  end:'داستان تمام شد. دنیا هنوز باز است و حمله‌ها ادامه دارند.'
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
  if(S.contract===1) t+='<br>قرارداد: سنگ‌بان معدن (جنوب)';
  if(S.contract===2) t+='<br>قرارداد: مزدت را از رستم بگیر';
  if(S.child===1) t+='<br>نیکی را در ویرانه‌ها (غرب) پیدا کن';
  if(V.raid) t+='<br>⚔ مهاجم: '+V.raid.list.filter(e=>e.hp>0).length+' · استقامت روستا '+Math.ceil(V.integrity)+'/'+V.maxIntegrity();
  return t;
}
function setStage(s){ S.stage=s; toast('مأموریت تازه: '+STAGES[s]); beep(520,.25,'triangle'); save(); }
const bye={t:'بدرود.',f:()=>closeModal()};
const say=(who,text,opts)=>dialog(who,text,opts||[bye]);

function talk(id){
  if(id==='captain') return A.barracksMenu();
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
    if(S.stage==='end') return say('کدخدا بهرام',S.ending==='peace'?'نام مه‌بانو را بر دروازه کنده‌ایم. حالا هر که وارد می‌شود می‌خواندش.':'اگر آن شب جور دیگری تمام شده بود، شاید مه هنوز نگهبانمان بود.');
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
    if(S.contract===2) opts.push({t:'سنگ‌بان مرد. مزدم؟',f:()=>{ S.contract=3; S.coins+=200; S.stone+=15; toast('+۲۰۰ سکه و ۱۵ سنگ'); save(); talk('smith'); }});
    opts.push({t:'تیزکردن داس‌نیزه (+۶ آسیب) — '+cost+' سکه',dis:S.coins<cost||S.blade>=cap,f:()=>{ S.coins-=cost; S.blade++; beep(900,.2,'square'); save(); talk('smith'); }},bye);
    return say('رستم آهنگر','آهن خوب دارم، حوصله کم. سکه‌هایت: '+S.coins+' · تیغ '+S.blade+'/'+cap,opts);
  }
  if(id==='hunter'){
    if(S.wolf.tamed) return say('گلنار','زغال تو را انتخاب کرده. H: بمان یا بیا. Z: زوزه.');
    if(S.stage!=='wolf') return say('گلنار','رد پای گرگ بزرگی در شمال‌شرق دیده‌ام. هنوز وقتش نیست سراغش بروی.');
    return say('گلنار','اسمش زغال است. مادرش را سربازان خاکستر کشتند. خودش در تله گیر کرده و سگ‌های مه دورش می‌چرخند. اول سگ‌ها را دور کن، تله را باز کن، بعد سه بار با گوشت نزدیکش شو. گوشت از سگ‌های مه می‌افتد.',[{t:'می‌روم. (۲ تکه گوشت بگیر)',f:()=>{ S.wolf.step=1; S.meat+=2; closeModal(); save(); }}]);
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
  if(kind==='story'&&S.stage==='raid'){ setStage('wolf'); say('فرمانده سیاوش','این‌ها فقط پیشقراول بودند. ما به چشم و دندان بیشتری نیاز داریم. گلنار از یک گرگ حرف می‌زند.'); }
  if(kind==='siege'){ setStage('end'); S.xp+=500; levelCheck();
    say(S.ending==='peace'?'پایان: فانوسِ شهر':'پایان: دیوارِ تنها',
      (S.ending==='peace'?'وقتی سردار افتاد، مه از مرداب برخاست و بازماندگان لشکر را در خود گم کرد. مادرت هنوز نگهبان است، این بار با رضایت.':'سردار افتاد، اما مهی نیامد که کمک کند. هر شب باید خودتان نگهبانی بدهید.')+' '+
      (S.plan==='people'?'اهالی نیزارده فهمیدند می‌توانند از خود دفاع کنند.':'اهالی تو را «دیوار نیزارده» می‌نامند.')+(S.grain==='mercy'?' پسرک گندم‌دزد پرچم روستا را بالا برد.':''),[{t:'در دنیا بگرد.',f:closeModal}]); }
}
function storyTick(){
  if(S.stage==='rebuild'&&S.village.walls&&S.village.barracks) setStage('recruit');
  if(S.stage==='recruit'&&S.army.length>=3) setStage('raid');
  if(S.stage==='wolf'&&S.wolf.tamed) setStage('scout');
  if(S.stage==='scout'&&S.captainDead) setStage('warn');
}
