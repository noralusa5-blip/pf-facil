'use strict';
const $=id=>document.getElementById(id);
const send=(op,params={})=>chrome.runtime.sendMessage({op,...params}).catch(()=>({error:'changed'}));
const txt=s=>s.split('|')[{zh:0,pt:1,en:2}[lang]];
const message=k=>say(k,lang);
let lang='zh',info,job={state:'idle'},phone,topic='',delivery;
let detecting=0,starting=false,phoneResult='';
const running=()=>['watch','scan'].includes(job.state);
let prefs,draft;
const date=n=>new Date(Date.parse(PF.today($('zone').value))+n*86400000).toISOString().slice(0,10);
const zoneOf=c=>PF.zones.includes(c?.zone)?c.zone:'America/Sao_Paulo';
const zoneLabel=c=>[...$('zone').options].find(o=>o.value===zoneOf(c)).textContent.split(' · ')[0];
const hhmm=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:zoneOf(job.c)});
const action=c=>c.change?txt('改约|Reagendar|Reschedule'):txt('首次预约|Agendar|New appointment');
function office(c){
  const location=[c.city,c.state].filter(Boolean).join(' / ');
  const unit=c.office?PF.describe({unit:c.unit,office:c.office}):txt('网点|Unidade|Office')+' #'+c.unit;
  const service=c.serviceName?PF.describe({service:c.service,serviceName:c.serviceName}):
    c.service?txt('业务|Serviço|Service')+' #'+c.service:'';
  return [location,unit,service,action(c)].filter(Boolean).join(' · ');
}
function dateLimits(){
  for(const id of ['start','end','current'])$(id).min=date(1);
}
function defaults(){
  // Only restore filters for this office, service and operation. Never restore authorization.
  const same=c=>PF.pair(c,info) && c.change===info.change;
  const resume=same(draft)&&draft.doc===info.doc;
  const p=resume?draft:same(prefs)?prefs:null;
  $('zone').value=PF.zones.includes(p?.zone)?p.zone:info?PF.zoneDefault(info):'America/Sao_Paulo';
  dateLimits();
  $('current').value=resume&&info.change?draft.current:'';
  for(const node of document.querySelectorAll('#days input'))node.checked=p?.days?.includes(+node.value)??true;
  $('start').value=p?.start>PF.today($('zone').value)?p.start:date(1);
  $('end').value=p?.end>PF.today($('zone').value)?p.end:date(30);
  $('awake').checked=p?.awake??true;
}
function read(){
  return {unit:info?.unit,service:info?.service,office:info?.office,serviceName:info?.serviceName,
    zone:$('zone').value,change:info?.change,current:info?.change?$('current').value:'',
    start:$('start').value,end:$('end').value,
    days:[...document.querySelectorAll('#days :checked')].map(e=>+e.value),awake:$('awake').checked};
}
function scope(){
  $('scope').textContent=txt('我已在官网核对业务、网点和时区|Conferi o serviço, a unidade e o fuso horário|I checked the service, office and time zone');
  $('accept').disabled=starting||!info||running();
  $('go').disabled=$('accept').disabled||!$('accept').checked;
}
function show(){
  const on=running(),watch=job.state==='watch',found=watch&&job.note==='found',c=job.c;
  $('config').hidden=$('acceptLine').hidden=$('go').hidden=on;
  $('stop').hidden=!on;
  $('task').hidden=!on;
  $('head').textContent=message(job.state);
  $('status').className=job.state==='paused'?'warn':found?'found':'';
  $('sub').textContent=watch?message(job.note||'waiting'):job.state==='paused'?message(job.reason):
    txt('只翻月查日期。收到提醒后，请自己到官网选时间。|Só folheamos os meses. Ao receber um aviso, escolha o horário no site da PF.|Only months are browsed. When alerted, choose a time on the PF site.');
  $('stats').textContent=on&&job.last?[job.key,hhmm(job.last)+' '+zoneLabel(c),job.count+'×',watch?'→ '+hhmm(job.next):''].join(' · '):'';
  $('matches').textContent=found?(job.dates||[]).join(' · '):'';
  $('delivery').textContent=[delivery?.desktop===false?message('desktopError'):'',
    delivery?.phone===false?message('phoneError'):''].filter(Boolean).join(' ');
  $('task').textContent=on?[office(c),c.start+' — '+c.end+' · '+zoneLabel(c),
    txt('保持电脑开机，别关日历页。|Mantenha o computador ligado e o calendário aberto.|Leave your computer on and the calendar open.')].join('\n'):'';
  $('branch').textContent=info?office(info):txt('未连接日历|Sem calendário|No calendar');
  $('prior').hidden=!info?.change;
  $('current').disabled=!info?.change;
  $('current').required=!!info?.change;
  $('guide').hidden=!!info;
  scope();
}
function translate(){
  $('lang').value=lang;
  document.documentElement.lang=lang;
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=txt(node.dataset.t);
  $('days').setAttribute('aria-label',txt('星期|Dias da semana|Weekdays'));
  const labels=txt('一 二 三 四 五 六 日|Seg Ter Qua Qui Sex Sáb Dom|Mo Tu We Th Fr Sa Su').split(' ');
  document.querySelectorAll('#days span').forEach((s,i)=>s.textContent=labels[i]);
  show();showPhone();
}
async function detect(){
  const id=++detecting;
  info=undefined;
  $('accept').checked=false;
  scope();
  const answer=await send('inspect');
  if(id!==detecting||running())return;
  info=answer.info;
  defaults();
  $('error').textContent=answer.error&&answer.error!=='calendar'?message(answer.error):'';
  show();
}
function phoneStatus(){
  const saved=phone?txt('已保存|Salvo|Saved')+' · '+(phone.type==='bark'?'Bark':'ntfy'):'';
  $('phoneStatus').className=phoneResult==='phoneError'?'warn':'';
  $('phoneStatus').textContent=[phoneResult?message(phoneResult):'',saved].filter(Boolean).join(' ');
}
function showPhone(){
  const type=$('type').value;
  $('phoneFields').hidden=type==='none';
  $('phoneHelp').textContent=type==='ntfy'?
    txt('手机装 ntfy。安卓扫码，或复制下方频道名订阅。频道是公开的，请勿分享。|Instale ntfy. Escaneie no Android ou assine o canal abaixo. O canal é público. Não compartilhe.|Install ntfy. Scan on Android or subscribe to the topic below. Keep this public topic private.'):
    txt('从 Bark 复制设备密钥，不用复制整条网址。|Copie a chave do dispositivo no Bark, sem a URL.|Copy the Bark device key without the URL.');
  $('qr').hidden=type!=='ntfy';
  $('key').readOnly=type==='ntfy';
  $('key').type=type==='ntfy'?'text':'password';
  if(type==='ntfy'){
    $('key').value=topic;
    const qr=new QRCode(0,0);
    qr.addData('ntfy://ntfy.sh/'+topic);qr.make();
    const canvas=$('qr'),n=qr.getModuleCount();
    canvas.width=canvas.height=(n+8)*4;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='black';
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))ctx.fillRect(16+j*4,16+i*4,4,4);
  }
  phoneStatus();
}
const newTopic=()=>'pfe-'+crypto.randomUUID().replaceAll('-','');
async function init(){
  const data=await chrome.storage.local.get(['job','lang','phone','prefs','delivery']);
  lang=data.lang||({zh:'zh',en:'en'}[navigator.language.split('-')[0]]||'pt');
  job=data.job||job;phone=data.phone;delivery=data.delivery;
  const session=await chrome.storage.session.get(['draft','topic']);
  prefs=data.prefs;draft=session.draft;
  topic=phone?.type==='ntfy'?phone.key:session.topic||newTopic();
  await chrome.storage.session.set({topic});
  $('type').value=phone?.type||'none';
  $('key').value=phone?.type==='bark'?phone.key:'';
  for(const n of [1,2,3,4,5,6,0]){
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.value=n;
    label.append(box,document.createElement('span'));$('days').append(label);
  }
  defaults();
  translate();if(!running())await detect();
}
$('lang').onchange=()=>{
  lang=$('lang').value;chrome.storage.local.set({lang});
  $('accept').checked=false;translate();
  if($('error').textContent&&!running())detect();
};
$('config').oninput=e=>{
  $('accept').checked=false;$('error').textContent='';
  if(e.target.id==='zone')dateLimits();
  if(e.target.id==='current' && PF.dateOK(e.target.value)&&$('end').value>=e.target.value)
    $('end').value=new Date(Date.parse(e.target.value)-86400000).toISOString().slice(0,10);
  scope();
  if(info){
    draft={...read(),doc:info.doc};
    chrome.storage.session.set({draft});
  }
};
$('accept').onchange=scope;
$('refresh').onclick=detect;
$('open').onclick=()=>send('open');
$('config').onsubmit=async e=>{
  e.preventDefault();
  if(starting||running()||!info||!$('accept').checked)return;
  const c=read();
  if(!PF.validate(c)){$('error').textContent=message('invalid');return}
  starting=true;scope();
  const result=await send('start',{lang,c,doc:info.doc,detected:info,authorized:true});
  starting=false;
  $('accept').checked=false;
  if(result.error)$('error').textContent=message(result.error);
  else{draft=undefined;prefs=c;await chrome.storage.session.remove('draft');$('error').textContent=''}
  scope();
};
$('stop').onclick=()=>send('stop');
async function removePhone(){
  await send('removePhone');phone=null;topic=newTopic();phoneResult='';
  await chrome.storage.session.set({topic});
  $('type').value='none';$('key').value='';showPhone();
}
$('type').onchange=()=>{
  if($('type').value==='none')return removePhone();
  phoneResult='';
  $('key').value=phone?.type==='bark'?phone.key:'';
  showPhone();
};
$('key').onclick=()=>{if($('key').readOnly)$('key').select()};
$('remove').onclick=removePhone;
$('test').onclick=async()=>{
  const p={type:$('type').value,key:$('key').value.trim()};
  const origins=[p.type==='bark'?'https://api.day.app/*':'https://ntfy.sh/*'];
  $('test').disabled=$('type').disabled=$('remove').disabled=true;
  try{
    if(!await chrome.permissions.request({origins})){phoneResult='phoneError';return}
    const r=await send('test',{phone:p,lang});
    phoneResult=r.info==='sent'?'sent':'phoneError';
    if(phoneResult==='sent')phone=p;
  }catch{phoneResult='phoneError'}
  finally{
    $('test').disabled=$('type').disabled=$('remove').disabled=false;
    phoneStatus();
  }
};
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  if(changes.delivery)delivery=changes.delivery.newValue;
  if(changes.job){
    const was=running();
    job=changes.job.newValue;
    if(was&&!running())detect();
  }
  show();
});
init().catch(()=>{$('error').textContent=message('changed')});
