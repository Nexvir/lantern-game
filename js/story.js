'use strict';
/* داستان، شخصیت‌ها و مأموریت‌ها. S وضعیت ذخیره‌شونده است */
const NPCS=[
  {id:'elder',name:'کدخدا بهرام',x:-7,z:-9,cloth:0x6a3d2a,hair:0xbbbbbb},
  {id:'healer',name:'نارینِ گیاه‌دان',x:12,z:2,cloth:0x3d5e34,hair:0x3a2416},
  {id:'smith',name:'رستم آهنگر',x:-10,z:8,cloth:0x444444,hair:0x111111}
];
const STAGES={
  start:'با کدخدا بهرام در دهکده حرف بزن.',
  hounds:'سگ‌های مه را در جنگل خاموش (شمال) بکش.',
  houndsDone:'به کدخدا گزارش بده.',
  herbs:'۳ مه‌گل بچین و برای نارین ببر.',
  stones:'سه سنگ‌نوشته ویرانه‌های آسیاب (غرب) را بخوان.',
  boss:'به قلب مرداب سیاه (شرق) برو.',
  end:'داستان تمام شد. دنیا هنوز باز است.'
};
const STONE_TEXT=[
  '«سال قحطی، مه‌بانو دختر آسیابان آب را از گندم‌ها دور نگه داشت. هیچ‌کس تشکر نکرد.»',
  '«وقتی سیل آمد گفتند کار اوست. مردی که بعدها کدخدا شد، طناب را آورد.»',
  '«او را با سنگی به پا به مرداب سپردند. پسرش هنوز در گهواره بود و فانوسی بالای سرش.»'
];
function stageTarget(){
  switch(S.stage){
    case 'start': case 'houndsDone': return NPCS[0];
    case 'hounds': return {x:PLACES.forest.x,z:PLACES.forest.z+20};
    case 'herbs': return S.herbs>=3?NPCS[1]:null;
    case 'stones': return W.stones.find(s=>!S.read.includes(s.i))||null;
    case 'boss': return PLACES.marsh;
    default: return null;
  }
}
function questText(){
  let t='<b>'+STAGES[S.stage]+'</b>';
  if(S.stage==='hounds') t+=' ('+S.hounds+'/4)';
  if(S.stage==='herbs') t+=' ('+Math.min(3,S.herbs)+'/3)';
  if(S.stage==='stones') t+=' ('+S.read.length+'/3)';
  if(S.contract===1) t+='<br>قرارداد: سنگ‌بان معدن (جنوب)';
  if(S.contract===2) t+='<br>قرارداد: مزدت را از رستم بگیر';
  return t;
}
function setStage(s){ S.stage=s; toast('مأموریت تازه: '+STAGES[s]); beep(520,.25,'triangle'); save(); }

function talk(id){
  const bye={t:'بدرود.',f:closeModal};
  if(id==='elder'){
    if(S.stage==='start') return dialog('کدخدا بهرام','فانوس‌دار؟ فکر می‌کردم نسلتان تمام شده. سه شب است گله‌ها تکه‌پاره می‌شوند. سگ‌هایی از مه، از سمت جنگل.',[
      {t:'چهار تایشان را می‌کشم.',f:()=>{ closeModal(); S.hounds=0; setStage('hounds'); }},
      {t:'قبل از سگ‌ها، مرداب چه خبر است؟',f:()=>dialog('کدخدا بهرام','(دستش می‌لرزد) مرداب، مرداب است. آن‌جا کاری نداری.',[{t:'باشد...',f:()=>talk('elder')}])}]);
    if(S.stage==='houndsDone') return dialog('کدخدا بهرام','کارت خوب بود. این ۶۰ سکه. ولی مه هنوز پایین نرفته. نارین شاید بداند چرا.',[{t:'سکه را بگیر.',f:()=>{ S.coins+=60; closeModal(); setStage('herbs'); }}]);
    if(S.stage==='boss') return dialog('کدخدا بهرام',S.confront?'گفتم که... ترسیده بودیم. همه ترسیده بودیم.':'چرا این‌طور نگاهم می‌کنی؟',[
      {t:'طناب را تو بردی.',f:()=>{ S.confront=true; save(); dialog('کدخدا بهرام','...آری. و سی سال است هر شب صدایش را می‌شنوم. اگر می‌توانی آرامش کنی، من در میدان ده همه‌چیز را می‌گویم.',[bye]); }},bye]);
    if(S.stage==='end') return dialog('کدخدا بهرام',S.ending==='peace'?'گفتم. همه‌چیز را. کسی با من حرف نمی‌زند، اما شب‌ها می‌خوابم.':'مرداب ساکت شده. خیلی ساکت.',[bye]);
    return dialog('کدخدا بهرام','مه منتظر کسی نمی‌ماند، فانوس‌دار.',[bye]);
  }
  if(id==='healer'){
    const opts=[{t:'ساخت معجون (۲ مه‌گل)',dis:S.herbs<2,f:()=>{ S.herbs-=2; S.potions++; toast('یک معجون ساختی'); save(); talk('healer'); }},bye];
    if(S.stage==='herbs'&&S.herbs>=3) return dialog('نارین','این مه‌گل‌ها فقط جایی می‌رویند که اشک ریخته شده. برو آسیاب کهنه. سنگ‌ها حرف می‌زنند.',[{t:'مه‌گل‌ها را بده.',f:()=>{ S.herbs-=3; S.potions+=2; closeModal(); toast('۲ معجون گرفتی'); setStage('stones'); }}]);
    return dialog('نارین','زخم‌هایت را نشانم بده. یا اگر مه‌گل داری، برایت معجون می‌جوشانم.',[{t:'استراحت کن (جان کامل)',f:()=>{ P.hp=maxHp(); closeModal(); toast('حالت بهتر شد'); }},...opts]);
  }
  if(id==='smith'){
    const cost=80+S.blade*70, opts=[];
    if(S.contract===0) opts.push({t:'قرارداد شکار داری؟',f:()=>dialog('رستم','در معدن جنوبی چیزی از سنگ بیدار شده. ۲۰۰ سکه. تیغت را اول تیز کن.',[{t:'قبول.',f:()=>{ S.contract=S.golemDead?2:1; save(); closeModal(); }},bye])});
    if(S.contract===2) opts.push({t:'سنگ‌بان مرد. مزدم؟',f:()=>{ S.contract=3; S.coins+=200; toast('+۲۰۰ سکه'); save(); talk('smith'); }});
    opts.push({t:'تیزکردن داس‌نیزه (+۶ آسیب) — '+cost+' سکه',dis:S.coins<cost||S.blade>=5,f:()=>{ S.coins-=cost; S.blade++; beep(900,.2,'square'); save(); talk('smith'); }});
    opts.push(bye);
    return dialog('رستم آهنگر','آهن خوب دارم، حوصله کم. سکه‌هایت: '+S.coins,opts);
  }
}
function readStone(i){
  const fresh=S.stage==='stones'&&!S.read.includes(i);
  if(fresh) S.read.push(i);
  dialog('سنگ‌نوشته',STONE_TEXT[i],[{t:'ادامه',f:()=>{ closeModal(); if(S.stage==='stones'&&S.read.length===3){ setStage('boss'); dialog('فانوس‌دار','فانوسِ بالای گهواره... فانوسِ خودم است. مه‌بانو مادر من بود.',[{t:'برخیز.',f:closeModal}]); } else save(); }}]);
}
/* رویارویی نهایی */
function meetMother(){
  const slay=()=>{ closeModal(); spawnBoss(); };
  const opts=[{t:'داس‌نیزه را بالا ببر. مه باید تمام شود.',f:slay}];
  if(S.confront) opts.unshift({t:'«کدخدا حقیقت را خواهد گفت. آرام بگیر، مادر.»',f:()=>{ S.ending='peace'; closeModal(); finish(); }});
  dialog('سوگوارِ مرداب','فانوسم... تو آن را نگه داشتی. آن‌ها مرا فراموش کردند. بگذار مه همه‌شان را ببرد.',opts);
}
function finish(){
  setStage('end'); S.xp+=300; levelCheck();
  const peace=S.ending==='peace';
  dialog(peace?'پایان: فانوسِ خاموش‌نشده':'پایان: مرداب ساکت',
    peace?'مه آرام پایین نشست. فردا کدخدا در میدان ده نام او را بلند گفت. برای اولین بار کسی سر مزار بی‌سنگ گل گذاشت.'
         :'مه پاره شد و آفتاب آمد. دهکده جشن گرفت و نامی از کسی نبرد. تو تنها به فانوست نگاه کردی.',
    [{t:'در دنیا بگرد.',f:closeModal}]);
}
