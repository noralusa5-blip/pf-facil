'use strict';
importScripts('scope.js','policy.js','messages.js');
const local=chrome.storage.local, session=chrome.storage.session;
const ENTRY='https://servicos.pf.gov.br/agenda-web/acessar';
const interval=15*60000;
const active=j=>j?.state==='watch'||j?.state==='scan';
const get=async()=> (await local.get('job')).job||{state:'idle'};
const send=(tab,data)=>chrome.tabs.sendMessage(tab,data,{frameId:0});
const queue=(()=>{let chain=local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});return fn=>{
  const next=chain.then(fn);chain=next.catch(()=>{});return next;
}})();
const origins={bark:'https://api.day.app',ntfy:'https://ntfy.sh'};
function phoneOK(p){
  return typeof p?.key==='string' && ((p.type==='ntfy' && /^pfe-[a-f0-9]{32}$/.test(p.key)) ||
    (p.type==='bark' && /^[\w-]{10,128}$/.test(p.key)));
}
async function push(p,event,lang){
  if(!phoneOK(p))return false;
  const server=origins[p.type], bark=p.type==='bark';
  const body=say(event,lang)+' · '+say('check',lang);
  try{
    const r=await fetch(server+(bark?'/push':'/'),{
      method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),
      body:JSON.stringify(bark?{device_key:p.key,title:'PF Fácil',body,url:ENTRY,group:'PF Fácil'}:
        {topic:p.key,title:'PF Fácil',message:body,click:ENTRY,priority:4})
    });
    if(!r.ok)return false;
    const ack=await r.json();
    return bark?ack.code===200:!!ack.id;
  }catch{return false}
}
async function notify(job,event){
  const title='PF Fácil Alerts · '+(job.c?.unit?'#'+job.c.unit:'PF');
  const message=say(event,job.lang);
  const {phone}=await local.get('phone');
  const found=event==='found';
  const seen=found && job.seen[job.key];
  const mobile=phoneOK(phone);
  const sent=mobile && seen?.phone===true && seen.target===phone.version;
  if(seen?.desktop && (!mobile || sent))return;
  const desktop=seen?.desktop || chrome.notifications.create('agenda',{type:'basic',iconUrl:'icon128.png',title,
    message:message+(job.dates?.length && event==='found'?' · '+job.dates.slice(0,3).join(', '):''),requireInteraction:true}).catch(()=>null);
  const ok=mobile?(sent || await push(phone,event,job.lang)):null;
  const delivery={event,at:Date.now(),phone:ok,desktop:!!await desktop};
  // Network waits stay outside the task queue. A late result must not replace
  // a new run, undo a stop, or mark a different phone destination as notified.
  await queue(async()=>{
    const current=await get();
    if(current.id!==job.id || current.turn!==job.turn || current.state!==job.state)return;
    const target=(await local.get('phone')).phone;
    if(target?.version!==phone?.version || target?.type!==phone?.type || target?.key!==phone?.key)return;
    if(found){
      current.seen[job.key]={dates:job.dates.join(),desktop:delivery.desktop,phone:ok,target:phone?.version};
      await local.set({job:current,delivery});
    }else await local.set({delivery});
  });
}
async function save(j){
  await local.set({job:j});
  const on=active(j);
  if(!on){chrome.power.releaseKeepAwake();await chrome.alarms.clear('guard')}
  const badge=on?'ON':j.state==='paused'?'II':'';
  await chrome.action.setBadgeBackgroundColor({color:on?'#006854':'#AA4515'});
  await chrome.action.setBadgeText({text:badge});
}
async function restore(j){
  if(!j?.tab)return;
  if(j.discardable===true)await chrome.tabs.update(j.tab,{autoDiscardable:true}).catch(()=>{});
}
async function end(j,state,reason){
  if(!active(j))return;
  const done={...j,state,reason,finished:Date.now()};
  await save(done);
  send(j.tab,{op:'halt',id:j.id}).catch(()=>{});
  await restore(j);
  if(!['stopped','manual'].includes(reason))void notify(done,reason);
}
async function arm(j){
  if(j.c.awake)chrome.power.requestKeepAwake('system');
  const guard=await chrome.alarms.get('guard');
  if(guard?.periodInMinutes!==1)await chrome.alarms.create('guard',{periodInMinutes:1});
}
async function pulse(){
  const j=await get();
  if(!active(j))return;
  const now=Date.now();
  if((await session.get('run')).run!==j.id)return end(j,'paused','closed');
  if(j.state!=='watch'){
    if(now-j.sent>165000)return end(j,'paused','timeout');
    return;
  }
  if(now<j.next)return;
  if(!PF.validate(j.c)||!PF.pair(j.c,j.binding))return end(j,'paused','invalid');
  if(now-j.next>5*60000)return end(j,'paused','stale');
  const tab=await chrome.tabs.get(j.tab).catch(()=>null);
  if(!tab||tab.discarded||tab.frozen||PF.route(tab.url||ENTRY)!==j.c.change)return end(j,'paused','closed');
  j.state='scan'; j.sent=now;j.turn=crypto.randomUUID();
  await save(j);
  const command={op:'tick',id:j.id,turn:j.turn,doc:j.doc,c:j.c,binding:j.binding,sent:now,dir:j.dir,first:!j.last};
  send(j.tab,command).then(result=>queue(()=>finish(j,result)),()=>queue(()=>finish(j,null)));
}
async function finish(old,result){
  const j=await get();
  if(j.state!=='scan'||j.id!==old.id||j.turn!==old.turn)return;
  if(result?.state!=='watch'){
    const reason=Object.hasOwn(words,result?.reason)?result.reason:'closed';
    return end(j,'paused',reason);
  }
  const {key,dates,dir}=result;
  if(!/^\d{4}-\d{2}$/.test(key)||![-1,1].includes(dir)||!Array.isArray(dates)||dates.length>31||
     !dates.every(d=>PF.eligible(j.c,d)&&d.startsWith(key+'-')))return end(j,'paused','unverified');
  j.state='watch';j.last=Date.now();j.next=j.last+interval;
  j.dir=dir;j.count++;j.key=key;j.dates=dates;j.note=dates.length?'found':'empty';
  if(!dates.length||j.seen[key]?.dates!==dates.join())delete j.seen[key];
  await save(j);
  if(dates.length)void notify(j,'found');
}
let phoneRequest=0;
async function control(m){
  const request=(m.op==='test'||m.op==='removePhone')?++phoneRequest:null;
  const j=await get();
  if(m.op==='stop'){await end(j,'stopped','stopped');return {}}
  if(m.op==='open'){
    const tab=j.tab && await chrome.tabs.get(j.tab).catch(()=>null);
    if(tab?.url?.startsWith('https://servicos.pf.gov.br/agenda-web/')){
      await chrome.windows.update(tab.windowId,{focused:true});
      await chrome.tabs.update(j.tab,{active:true});
    }else await chrome.tabs.create({url:ENTRY});
    return {};
  }
  if(m.op==='test'){
    if(!phoneOK(m.phone))return {error:'phoneError'};
    const ok=await push(m.phone,'test',m.lang);
    if(ok)await queue(async()=>{
      if(request!==phoneRequest)return;
      await local.set({phone:{...m.phone,version:crypto.randomUUID()}});
      await local.remove('delivery');
    });
    return {info:ok && request===phoneRequest?'sent':'phoneError'};
  }
  if(m.op==='removePhone'){await local.remove(['phone','delivery']);return {}}
  if(!['start','inspect'].includes(m.op))return {error:'changed'};
  if(m.op==='start' && active(j))return {error:'changed'};
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.url?.startsWith('https://servicos.pf.gov.br/agenda-web/'))return {error:'calendar'};
  const info=await send(tab.id,{op:'inspect'}).catch(()=>null);
  if(!info||info.reason)return {error:info?.reason||'calendar'};
  if(m.op==='inspect')return {info};
  if(!PF.validate(m.c))return {error:'invalid'};
  if(m.authorized!==true||m.doc!==info.doc||!PF.sameView(m.detected,info)||
     !PF.authorized(m.c,info))return {error:'authorize'};
  const job={id:crypto.randomUUID(),doc:info.doc,binding:info,tab:tab.id,state:'watch',c:m.c,lang:m.lang,
    dir:-1,count:0,next:Date.now(),seen:{},discardable:tab.autoDiscardable};
  await session.set({run:job.id});
  await local.remove('delivery');
  await local.set({prefs:m.c,lang:m.lang});
  await arm(job);await save(job);
  await chrome.tabs.update(tab.id,{autoDiscardable:false}).catch(()=>{});
  await pulse();return {ok:true};
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(s.id!==chrome.runtime.id||!m)return;
  if(s.url===chrome.runtime.getURL('panel.html')){
    // A slow phone test must not block the Stop button.
    (m.op==='test'?control(m):queue(()=>control(m))).then(reply,()=>reply({error:'changed'}));
    return true;
  }
  if(m.op!=='manual'||!s.tab||s.frameId!==0||s.origin!=='https://servicos.pf.gov.br')return;
  queue(async()=>{
    const j=await get();
    if(j.tab===s.tab.id && j.doc===m.doc && j.id===m.id)await end(j,'paused','manual');
  }).then(()=>reply(true),()=>reply(false));
  return true;
});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='guard')queue(pulse)});
chrome.notifications.onClicked.addListener(()=>queue(()=>control({op:'open'})));
function disconnect(id){queue(async()=>{const j=await get();if(active(j)&&j.tab===id)await end(j,'paused','closed')})}
chrome.tabs.onRemoved.addListener(disconnect);
// Edge may replace the tab ID during a discard. The old document and its
// authorization cannot follow the new tab, even when the URL is unchanged.
chrome.tabs.onReplaced.addListener((_newId,oldId)=>disconnect(oldId));
chrome.tabs.onUpdated.addListener((id,c)=>{if(c.status==='loading'||c.discarded||c.frozen)disconnect(id)});
chrome.runtime.onStartup.addListener(()=>queue(pulse));
queue(async()=>{
  const j=await get();
  if(active(j)){
    if((await session.get('run')).run===j.id)await arm(j);
    else await end(j,'paused','closed');
  }
});
