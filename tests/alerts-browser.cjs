'use strict';
// A temporary, offline Edge profile runs the unmodified alert-only distribution.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const version=JSON.parse(fs.readFileSync(path.join(__dirname,'../alerts/manifest.json'),'utf8')).version;
const ext=path.resolve(process.env.EXT_PATH||path.join(__dirname,'../dist/PF-Facil-Alerts-'+version));
const fixture=fs.readFileSync(path.join(__dirname,'fixture.html'),'utf8');
const delayedFixture=fixture.replace("scenario!=='empty'","scenario!=='empty' && calls.month>=3");
assert.notEqual(delayedFixture,fixture,'Availability fixture changed');
const preview=process.env.PF_ALERTS_PREVIEW;
const origin='https://servicos.pf.gov.br';
const api='/agenda-publico-rest/api/data-bloqueada/';
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const future=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);
const target=future(3),month=target.slice(0,7);
const nextMonth=new Date(month+'-01T12:00Z');
nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1);
const next=nextMonth.toISOString().slice(0,7);
const errors=[],blocked=[],daily=[];
const sites={
  124:[7,'America/Sao_Paulo','DELEMIG'],
  550:[7,'America/Sao_Paulo','PAESTP'],
  9101:[941,'America/Sao_Paulo','DELEMIG/DREX/SR/PF/RJ'],
  9102:[942,'America/Manaus','Manaus'],
  9103:[941,'America/Rio_Branco','DELEMIG/DREX/SR/PF/AC'],
  9104:[943,'America/Noronha','Noronha']
};
let ctx,panel,page,sw;

async function poll(fn,ready){
  const until=Date.now()+12000;
  let value;
  do{
    value=await fn();
    if(ready(value))return value;
    await new Promise(resolve=>setTimeout(resolve,100));
  }while(Date.now()<until);
  throw Error('Timed out: '+JSON.stringify(value)?.slice(0,500)+' '+errors.join());
}

const job=()=>panel.evaluate(async()=>(await chrome.storage.local.get('job')).job);
const send=(op,data={})=>panel.evaluate(m=>chrome.runtime.sendMessage(m),{op,...data});
const stopped=async reason=>{
  const j=await poll(job,j=>j?.state==='paused');
  assert.equal(j.reason,reason);
  await poll(()=>panel.evaluate(async()=>!!await chrome.alarms.get('guard')),on=>!on);
};
async function untouched(months=1){
  assert.deepEqual(await page.evaluate(()=>window.calls),{month:months,day:0,hold:0,submit:0});
  assert.equal(daily.length,0);
  assert.deepEqual(await page.evaluate(()=>window.testClicks),[]);
}
async function open(scenario,change=true,unit=124){
  if(page)await page.close();
  page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  // Record both trusted clicks and clicks made by a content script.
  await page.addInitScript(()=>{
    window.testClicks=[];
    document.addEventListener('click',e=>{
      if(e.target.closest('.day,.grid-horario,.button-salvar,#modal'))window.testClicks.push(e.isTrusted);
    },true);
  });
  const args=new URLSearchParams({case:scenario,reagendamento:String(change),date:target,unit:String(unit)});
  const entry=scenario==='spa'?'acessar':'horario';
  await page.goto(origin+'/agenda-web/'+entry+'?'+args);
  await page.waitForFunction(()=>window.ready);
  await panel.reload();
  await panel.waitForFunction(()=>document.querySelectorAll('#days input').length===7);
  const reason={wrongService:'service',wrongOffice:'service',unselected:'service',ambiguous:'service',
    challenge:'challenge',denied:'restricted'}[scenario];
  if(reason){
    await poll(()=>send('inspect'),r=>r?.error===reason);
    assert.ok(await panel.locator('#go').isDisabled());
    await untouched();
    console.log('PASS start blocked:',scenario);
    return;
  }
  const [service,,office]=sites[unit];
  const label=await poll(()=>panel.locator('#branch').textContent(),s=>s.includes(String(unit))&&s.includes(String(service)));
  if(scenario!=='preset'||unit===550)assert.ok(label.includes(office),label);
  assert.equal(await panel.locator('#current').isVisible(),change);
  assert.equal(await panel.locator('#go').isDisabled(),true);
}
async function start(end=target,capture=false,zone='America/Sao_Paulo'){
  const old=(await job())?.id;
  await panel.evaluate(({target,end,current,zone})=>{
    function field(id,value){
      const node=document.getElementById(id);
      node.value=value;
      node.dispatchEvent(new Event('input',{bubbles:true}));
    }
    field('zone',zone);
    if(document.querySelector('#current').getClientRects().length)field('current',current);
    field('start',target);field('end',end);
    document.querySelector('#accept').click();
  },{target,end,current:future(10),zone});
  assert.ok(await panel.locator('#go').isEnabled());
  if(preview&&capture){
    await panel.locator('body').screenshot({path:preview+'-config.png'});
    await page.bringToFront();
  }
  await panel.evaluate(()=>document.querySelector('#go').click());
  const j=await poll(job,j=>j?.id!==old&&j?.state==='watch'&&j.count===1);
  assert.equal(j.next-j.last,15*60000);
  assert.equal(j.key,month);
  if(preview&&capture){
    await panel.locator('body').screenshot({path:preview+'-watch.png'});
    await page.bringToFront();
  }
  return j;
}
async function advance(count){
  // Exercise the actual refresh, without waiting 15 minutes per fixture.
  await sw.evaluate(async()=>{const j=await get();j.next=Date.now();await save(j);await pulse()});
  return poll(job,j=>j?.state==='watch'&&j.count===count);
}
async function checkCandidates(){
  for(const [scenario,change,unit] of [
    ['happy',true,124],['happy',false,550],['preset',false,550],['spa',false,124],
    ['prime',true,9101],['preset',false,9102],['happy',true,9103],['noService',false,9104]
  ]){
    await open(scenario,change,unit);
    const previous=await sw.evaluate(()=>self.testAlerts.length);
    const [service,zone]=sites[unit];
    const j=await start(target,change&&unit===124,zone);
    assert.equal(j.c.unit,unit);
    assert.equal(j.c.service,service);
    assert.equal(j.c.zone,zone);
    assert.equal(j.c.change,change);
    assert.equal(j.note,'found');
    assert.deepEqual(j.dates,[target]);
    const notices=await poll(()=>sw.evaluate(()=>self.testAlerts),list=>list.length>previous);
    assert.equal(notices.length,previous+1);
    assert.ok(notices.at(-1).message.includes(target));
    await untouched();
    await send('stop');
    console.log('PASS date-only alert:',scenario,change?'change':'new',unit,target);
  }
}
async function checkForgedStart(){
  await open('happy');
  const {info}=await send('inspect');
  const c={change:true,unit:124,service:7,office:info.office,serviceName:info.serviceName,zone:'America/Sao_Paulo',
    current:future(10),start:target,end:target,days:[0,1,2,3,4,5,6],awake:true};
  const before=await job();
  const patches=[{mode:'auto',min:'00:00',max:'23:59'},{mode:'assist',min:'00:00',max:'23:59'},
    {unit:9101},{service:941},{office:'DELEMIG/DREX/SR/PF/RJ'},{serviceName:'Registro de visto'}];
  for(const patch of patches){
    const response=await send('start',{lang:'zh',authorized:true,doc:info.doc,detected:info,c:{...c,...patch}});
    assert.ok(response?.error,JSON.stringify(patch)+' request must be rejected');
    assert.deepEqual(await job(),before);
  }
  // Control: the original scope would actually start with the same approval.
  assert.equal((await send('start',{lang:'zh',authorized:true,doc:info.doc,detected:info,c})).ok,true);
  await poll(job,j=>j?.count===1);
  await send('stop');
  await untouched();
  console.log('PASS forged auto/assist requests and changed identity rejected');
}
async function checkOfficeAndService(){
  await open('happy',false,9102);
  await panel.evaluate(()=>{
    document.querySelector('#accept').click();
    const zone=document.querySelector('#zone');
    zone.value='America/Rio_Branco';zone.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.equal(await panel.locator('#accept').isChecked(),false);
  assert.equal(await panel.locator('#go').isDisabled(),true);
  console.log('PASS timezone changes invalidate prior consent');
  for(const scenario of ['unitDrift','serviceDrift']){
    await open(scenario,false,9101);
    await start();
    await sw.evaluate(async()=>{const j=await get();j.next=Date.now();await save(j);await pulse()});
    await stopped('service');
    await untouched(2);
    console.log('PASS changed month response pauses scans:',scenario);
  }
}
async function checkRefresh(){
  await open('empty');
  const prior=await sw.evaluate(()=>self.testAlerts.length);
  const j=await start();
  assert.equal(j.note,'empty');
  const refreshed=await advance(2);
  assert.deepEqual(refreshed.dates,[]);
  assert.equal(refreshed.key,month);
  assert.equal(await sw.evaluate(()=>self.testAlerts.length),prior);
  await untouched(3);
  await send('stop');
  await open('arrival');
  assert.equal((await start()).note,'empty');
  const later=await advance(2);
  assert.deepEqual(later.dates,[target]);
  await poll(job,j=>j?.seen[month]?.desktop===true);
  assert.equal(await sw.evaluate(()=>self.testAlerts.length),prior+1);
  assert.deepEqual((await advance(3)).dates,[target]);
  await untouched(5);
  await send('stop');
  assert.equal(await sw.evaluate(()=>self.testAlerts.length),prior+1);
  console.log('PASS initially empty, newly available date notified once, no duplicate on refresh');
  await open('happy',false,550);
  const first=await start(next+'-05');
  assert.deepEqual(first.dates,[target]);
  const second=await advance(2);
  assert.equal(second.key,next);
  assert.equal(second.note,'empty');
  const third=await advance(3);
  assert.equal(third.key,month);
  assert.deepEqual(third.dates,[target]);
  await untouched(3);
  await send('stop');
  console.log('PASS empty month refresh and round trip across months without time queries');
}
async function checkInterruptions(){
  await open('empty');
  await start();
  // If a month arrow becomes a submit button, a scan must not press it.
  await page.evaluate(()=>{
    const form=document.createElement('form');
    form.id='test-form';
    window.testSubmits=0;
    form.onsubmit=e=>{e.preventDefault();window.testSubmits++};
    document.body.append(form);
    document.querySelector('[ptooltip=Seguinte]').setAttribute('form',form.id);
  });
  await sw.evaluate(async()=>{const j=await get();j.next=Date.now();await save(j);await pulse()});
  await stopped('arrow');
  assert.equal(await page.evaluate(()=>window.testSubmits),0);
  await untouched();
  console.log('PASS a month arrow associated with form submission is never clicked');
  await open('happy');
  await start();
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await stopped('closed');
  await untouched();
  console.log('PASS reload pauses the task');
  await open('empty');
  const j=await start();
  await untouched();
  const blank=await ctx.newPage();
  const discarded=await sw.evaluate(async id=>(await chrome.tabs.discard(id))?.discarded,j.tab);
  assert.equal(discarded,true);
  await stopped('closed');
  assert.equal(daily.length,0);
  console.log('PASS forced tab discard pauses the task');
  await blank.close();
  // This last case intentionally makes the only manual date click in the suite.
  await open('happy');
  await start();
  await untouched();
  await page.locator('.day:not(.inactive,.space)').click();
  await stopped('manual');
  await page.waitForSelector('.grid-horario label');
  assert.deepEqual(await page.evaluate(()=>window.testClicks),[true]);
  assert.deepEqual(await page.evaluate(()=>window.calls),{month:2,day:1,hold:0,submit:0});
  assert.deepEqual(daily,[api+'horarios-dia/124/7/'+target]);
  console.log('PASS one trusted date click paused monitoring; no automatic date, time, hold or confirmation');
}
async function main(){
  assert.ok(fs.existsSync(path.join(ext,'manifest.json')),'Build the alerts extension first or set EXT_PATH');
  ctx=await chromium.launchPersistentContext('',{
    headless:true,channel:'msedge',locale:'zh-CN',timezoneId:'America/Sao_Paulo',timeout:25000,
    args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND','--no-proxy-server']
  });
  ctx.setDefaultTimeout(12000);
  await ctx.route(/^https?:/,route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin===origin&&request.method()==='GET'){
      if(url.pathname==='/agenda-web/acessar'&&url.searchParams.get('case')==='spa'){
        // A single-page app can navigate from the login screen without a new document.
        const transition="<script>history.pushState({},'', '/agenda-web/horario'+location.search)</script>";
        return route.fulfill({contentType:'text/html',body:fixture.replace('<horario>',transition+'<horario>')});
      }
      if(url.pathname==='/agenda-web/horario'){
        const body=url.searchParams.get('case')==='arrival'?delayedFixture:fixture;
        return route.fulfill({contentType:'text/html',body});
      }
      if(url.pathname.startsWith(api+'mes-ano/')||url.pathname.startsWith(api+'horarios-dia/')){
        if(url.pathname.startsWith(api+'horarios-dia/'))daily.push(url.pathname);
        return route.fulfill({status:page.url().includes('case=denied')?403:200,contentType:'application/json',body:'[]'});
      }
    }
    blocked.push(request.method()+' '+url.pathname);
    return route.abort();
  });
  sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
  // Capture outgoing desktop notification payloads without any OS popups.
  await sw.evaluate(()=>{
    self.testAlerts=[];
    chrome.notifications.create=async(id,details)=>{self.testAlerts.push(details);return id};
  });
  panel=await ctx.newPage();
  panel.on('pageerror',e=>errors.push(e.message));
  await panel.goto(sw.url().replace('worker.js','panel.html'));
  await panel.waitForFunction(()=>document.querySelectorAll('#days input').length===7);
  await panel.selectOption('#lang','zh');
  assert.equal(await panel.locator('[name=mode],input[type=time],#min,#max,#times,#unlock,#verified').count(),0);
  assert.doesNotMatch(await panel.locator('body').innerText(),/辅助选时|授权本次自动约号|自动约号/);
  console.log('PASS no mode selector, time controls or booking authorization');
  for(const scenario of ['wrongService','wrongOffice','unselected','ambiguous','challenge','denied'])await open(scenario);
  await checkForgedStart();
  await checkCandidates();
  await checkOfficeAndService();
  await checkRefresh();
  await checkInterruptions();
  assert.deepEqual(errors,[]);
  assert.deepEqual(blocked,[]);
}
main().catch(e=>{console.error(e,errors,blocked);process.exitCode=1}).finally(()=>ctx?.close());
