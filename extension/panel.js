'use strict';
const $=id=>document.getElementById(id);
const send=(op,params={})=>chrome.runtime.sendMessage({op,...params});
const txt=s=>s.split('|')[{zh:0,pt:1,en:2}[lang]];
const mode=()=>document.querySelector('[name=mode]:checked').value;
const message=k=>say(k,lang);
let lang='zh',info,job={state:'idle'},phone,topic='',delivery;
const running=()=>['watch','scan','reserve','commit'].includes(job.state);
const locked=()=>['receipt','uncertain','review','held'].includes(job.state);
const date=n=>new Date(Date.parse(PF.today())+n*86400000).toISOString().slice(0,10);
const hhmm=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const action=c=>c?.change?txt('改约|Reagendar|Reschedule'):txt('首次预约|Agendar|New booking');
function read(){
  return {unit:info?.unit,change:info?.change,current:info?.change?$('current').value:'',
    start:$('start').value,end:$('end').value,min:$('min').value,max:$('max').value,
    days:[...document.querySelectorAll('#days :checked')].map(e=>+e.value),mode:mode(),awake:$('awake').checked};
}
function scope(){
  const c=read();
  $('times').hidden=c.mode==='alert';
  $('explain').textContent={
    alert:txt('仅提示可选日期，不点选时段。|Somente datas, sem reservar.|Dates only. No reservation.'),
    assist:txt('选时段可能临时占位，最后由你确认。|Pode reservar temporariamente. Você confirma.|May hold a slot. You confirm on PF.'),
    auto:txt('实验功能 · 会直接提交一次，改约将替换原预约。|Experimental · envia uma vez e pode substituir a reserva atual.|Experimental · submits once and may replace your booking.')
  }[c.mode];
  $('scope').textContent=txt('我确认本页为本人 DOU 业务|Confirmo meu registro DOU|I confirm this is my DOU application')+
    (info?' · '+PF.units[c.unit]+' · '+action(c):'')+
    (c.mode==='auto'?txt('，授权按上述条件自动提交。| e autorizo o envio automático nos termos acima.| and authorize automatic submission as shown.'):'');
  $('go').textContent=c.mode==='auto'?txt('授权本次自动约号|Autorizar agendamento|Arm auto-booking'):txt('开始监控|Iniciar|Start watching');
  $('go').className=c.mode==='auto'?'auto':'';
  $('go').disabled=!info||!$('accept').checked;
}
function show(){
  const on=running(),lock=locked(),c=job.c;
  $('config').hidden=$('acceptLine').hidden=$('go').hidden=on||lock;
  $('stop').hidden=!on;
  $('unlock').hidden=$('unlockLine').hidden=!lock;
  $('unlock').disabled=!$('verified').checked;
  $('task').hidden=!(on||lock);
  $('head').textContent=message(job.state);
  $('status').className=(lock||job.state==='paused')?'warn':'';
  $('sub').textContent=job.state==='watch'?message(job.note||'waiting'):
    job.state==='paused'?message(job.reason):lock?message('check'):'';
  $('stats').textContent=job.last?[job.key,hhmm(job.last)+' SP',job.count+'×',
    job.state==='watch'?'→ '+hhmm(job.next):''].join(' · '):'';
  $('delivery').textContent=delivery?.phone===false?message('phoneError'):'';
  if(on||lock){
    const detail=job.slot?job.slot.date+' · '+job.slot.time:(job.dates||[]).join(' · ');
    $('task').textContent=[PF.units[c.unit]+' · '+action(c)+' · '+document.querySelector('[value="'+c.mode+'"]+span').textContent,
      c.start+' — '+c.end+(c.mode!=='alert'?'  '+c.min+'–'+c.max:''),detail].filter(Boolean).join('\n');
  }
  $('branch').textContent=info?PF.units[info.unit]+'  ·  '+action(info):txt('未连接日历|Sem calendário|No calendar');
  $('prior').hidden=!info?.change;$('current').required=!!info?.change;
  $('guide').hidden=!!info;
  scope();
}
function translate(){
  $('lang').value=lang;
  document.documentElement.lang=lang;
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=txt(node.dataset.t);
  document.querySelectorAll('#days span').forEach((s,i)=>s.textContent=txt('一 二 三 四 五 六 日|Seg Ter Qua Qui Sex Sáb Dom|Mo Tu We Th Fr Sa Su').split(' ')[i]);
  show();showPhone();
}
async function detect(){
  $('accept').checked=false;
  const answer=await send('inspect');
  info=answer.info;
  $('error').textContent=answer.error&&answer.error!=='calendar'?message(answer.error):'';
  show();
}
function showPhone(){
  const type=$('type').value;
  $('phoneFields').hidden=type==='none';
  $('phoneHelp').textContent=type==='ntfy'?
    txt('安装 ntfy。安卓扫码订阅，苹果或扫码失败时复制下方频道名订阅。公共频道，请勿分享。|Instale ntfy. No Android, escaneie. No iOS, inscreva-se com o nome abaixo. Canal público, não compartilhe.|Install ntfy. Scan on Android or subscribe by name on iOS. Public topic. Keep private.'):
    txt('从 Bark 复制设备密钥，不用复制网址。|Cole a chave do Bark, sem a URL.|Paste the Bark device key only.');
  $('qr').hidden=type!=='ntfy';
  $('key').readOnly=type==='ntfy';
  $('key').type=type==='ntfy'?'text':'password';
  $('key').value=type==='ntfy'?topic:phone?.type==='bark'?phone.key:'';
  if(type==='ntfy'){
    const qr=new QRCode(0,0);
    qr.addData('ntfy://ntfy.sh/'+topic);qr.make();
    const canvas=$('qr'),n=qr.getModuleCount();
    canvas.width=canvas.height=(n+8)*4;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='black';
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))ctx.fillRect(16+j*4,16+i*4,4,4);
  }
  $('phoneStatus').textContent=phone?txt('已保存|Salvo|Saved')+' · '+phone.type:'';
}
async function init(){
  const data=await chrome.storage.local.get(['job','lang','phone','prefs','delivery']);
  lang=data.lang||({zh:'zh',en:'en'}[navigator.language.split('-')[0]]||'pt');
  job=data.job||job;phone=data.phone;delivery=data.delivery;
  const draft=(await chrome.storage.session.get('draft')).draft;
  const prefs=draft||data.prefs;
  topic=phone?.type==='ntfy'?phone.key:(await chrome.storage.session.get('topic')).topic||'pfe-'+crypto.randomUUID().replaceAll('-','');
  await chrome.storage.session.set({topic});
  $('type').value=phone?.type||'none';
  for(const n of [1,2,3,4,5,6,0]){
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.value=n;box.checked=prefs?.days?.includes(n)??true;
    label.append(box,document.createElement('span'));$('days').append(label);
  }
  $('start').value=prefs?.start>PF.today()?prefs.start:date(1);
  $('end').value=prefs?.end>PF.today()?prefs.end:date(30);
  $('min').value=prefs?.min||'00:00';$('max').value=prefs?.max||'23:59';
  $('awake').checked=prefs?.awake??true;
  $('current').value=draft?.current||'';
  for(const k of ['start','end','current'])$(k).min=date(1);
  translate();if(!running()&&!locked())await detect();
}
$('lang').onchange=()=>{lang=$('lang').value;chrome.storage.local.set({lang});$('accept').checked=false;translate()};
$('config').oninput=e=>{
  $('accept').checked=false;$('error').textContent='';
  if(e.target.id==='current' && PF.dateOK(e.target.value)&&$('end').value>=e.target.value)
    $('end').value=new Date(Date.parse(e.target.value)-86400000).toISOString().slice(0,10);
  scope();chrome.storage.session.set({draft:read()});
};
$('accept').onchange=scope;
$('verified').onchange=show;
$('refresh').onclick=detect;
$('open').onclick=()=>send('open');
$('config').onsubmit=async e=>{
  e.preventDefault();const c=read();
  if(!PF.validate(c)){$('error').textContent=message('invalid');return}
  $('go').disabled=true;
  const result=await send('start',{lang,c,doc:info?.doc,authorized:$('accept').checked});
  if(result.error){$('error').textContent=message(result.error);$('accept').checked=false;scope()}
  else{await chrome.storage.session.remove('draft');$('error').textContent=''}
};
$('stop').onclick=()=>send('stop');
$('unlock').onclick=()=>{if($('verified').checked)send('unlock',{id:job.id})};
$('type').onchange=async()=>{
  if($('type').value==='none'){await send('removePhone');phone=null}
  showPhone();
};
$('key').onclick=()=>{if($('key').readOnly)$('key').select()};
$('remove').onclick=async()=>{
  await send('removePhone');phone=null;topic='pfe-'+crypto.randomUUID().replaceAll('-','');
  await chrome.storage.session.set({topic});$('type').value='none';showPhone();
};
$('test').onclick=async()=>{
  const p={type:$('type').value,key:$('key').value.trim()};
  const origins=[p.type==='bark'?'https://api.day.app/*':'https://ntfy.sh/*'];
  if(!await chrome.permissions.request({origins})){$('phoneStatus').textContent=message('phoneError');return}
  $('test').disabled=true;
  try{
    const r=await send('test',{phone:p,lang});
    if(r.info==='sent')phone=p;
    $('phoneStatus').textContent=message(r.info||'phoneError');
  }finally{$('test').disabled=false}
};
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  if(changes.delivery)delivery=changes.delivery.newValue;
  if(changes.job){
    const was=running()||locked();
    job=changes.job.newValue;$('verified').checked=false;
    if(was&&!running()&&!locked()){
      document.querySelector('input[value="alert"]').checked=true;
      $('accept').checked=false;detect();
    }
  }
  show();
});
init().catch(()=>{$('error').textContent=message('changed')});
