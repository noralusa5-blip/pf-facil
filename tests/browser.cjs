const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const ext=path.resolve(process.env.EXT_PATH||'extension');
const fixture=fs.readFileSync('tests/fixture.html','utf8');
// Fix one civil date for the entire suite, even if a zone crosses midnight.
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const future=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);
const sites={
  124:[7,'America/Sao_Paulo','DELEMIG','DOU'],
  550:[7,'America/Sao_Paulo','PAESTP','DOU'],
  9101:[941,'America/Sao_Paulo','DELEMIG/DREX/SR/PF/RJ','Registro de visto'],
  9102:[942,'America/Manaus','Posto de Atendimento Manaus/AM','Autorização de residência'],
  9103:[941,'America/Rio_Branco','DELEMIG/DREX/SR/PF/AC','Registro de visto'],
  9104:[943,'America/Noronha','Posto de Atendimento Noronha/PE','Atendimento de teste']
};
const errors=[];
let ctx,page,sw,panel;
async function poll(run,allow,timeout=8500){
  const until=Date.now()+timeout;
  let result;
  do{
    result=await run();
    if(allow(result))return result;
    await new Promise(r=>setTimeout(r,120));
  }while(Date.now()<until);
  throw Error('Timeout: '+JSON.stringify(result)?.slice(0,600)+' '+errors.join());
}
const job=()=>sw.evaluate(async()=> (await chrome.storage.local.get('job')).job);
const readCalls=()=>page.evaluate(()=>window.calls);
const op=(op,params={})=>panel.evaluate(m=>chrome.runtime.sendMessage(m),{op,...params});
const press=s=>panel.evaluate(s=>document.querySelector(s).click(),s);
async function setup(scenario,mode,change=true,unit=124){
  if(page)await page.close();
  page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://servicos.pf.gov.br/agenda-web/horario?case='+scenario+'&reagendamento='+change+'&date='+future(3)+'&unit='+unit);
  await page.waitForFunction(()=>window.ready);
  await panel.reload();
  await panel.waitForFunction(()=>document.querySelectorAll('#days span').length===7);
  if(['wrongOffice','wrongService','unselected','ambiguous','challenge','denied'].includes(scenario)){
    const denial=await poll(()=>op('inspect'),r=>!!r.error);
    assert.equal(denial.error,{challenge:'challenge',denied:'restricted'}[scenario]||'service');
    assert.ok(await panel.locator('#go').isDisabled());
    assert.deepEqual(await readCalls(),{month:1,day:0,hold:0,submit:0});
    console.log('PASS blocked',scenario);return;
  }
  const [service,zone,office,serviceName]=sites[unit];
  const missingOffice=unit>550&&scenario==='preset',missingService=missingOffice||scenario==='noService';
  const label=await poll(()=>panel.locator('#branch').textContent(),s=>s.includes(String(unit))&&s.includes(String(service)));
  if(!missingOffice)assert.ok(label.includes(office),label);
  if(!missingService)assert.ok(label.includes(serviceName),label);
  await panel.evaluate(({mode,date,current,change,zone})=>{
    function fill(id,v){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}
    fill('zone',zone);document.querySelector('#zone').dispatchEvent(new Event('change',{bubbles:true}));
    if(change)fill('current',current);
    fill('start',date);fill('end',date);fill('min','09:00');fill('max','11:30');
    document.querySelector('input[value="'+mode+'"]').click();
  },{mode,date:future(3),current:future(10),change,zone});
  for(const [selector,required,name] of [['#officeName',missingOffice,office],['#serviceName',missingService,serviceName]]){
    assert.equal(await panel.locator(selector).isVisible(),required&&mode!=='alert');
    if(required&&mode!=='alert'){
      assert.ok(await panel.locator('#go').isDisabled());
      assert.ok(await panel.locator('#accept').isDisabled());
      assert.equal(await panel.locator(selector).inputValue(),'');
      // Avoid focusing the panel tab. The calendar must remain the active tab.
      await panel.evaluate(({selector,name})=>{
        const el=document.querySelector(selector);
        el.value=name;el.dispatchEvent(new Event('input',{bubbles:true}));
      },{selector,name});
    }
  }
  await press('#accept');
  assert.equal(await panel.locator('#go').isDisabled(),false);
  if(process.env.PF_PREVIEW && mode==='auto' && change && scenario==='happy' && unit===124){
    await panel.locator('body').screenshot({path:process.env.PF_PREVIEW});
    await page.bringToFront();
  }
  const prior=(await job())?.id;
  if(scenario==='staleApproval'){
    // The numerical IDs stay unchanged while the label changes after approval.
    await page.evaluate(()=>document.querySelector('#office option').textContent='DELEMIG/DREX/SR/PF/AC');
    await press('#go');
    await poll(()=>panel.locator('#error').textContent(),msg=>!!msg);
    assert.equal((await job())?.id,prior);
    assert.deepEqual(await readCalls(),{month:1,day:0,hold:0,submit:0});
    console.log('PASS office name changed after approval, start refused');return;
  }
  await press('#go');
  const j=await poll(job,j=>!!j?.id&&j.id!==prior);
  assert.deepEqual([j.c.unit,j.c.service,j.c.zone,j.c.change],[unit,service,zone,change]);
  if(mode!=='alert'&&unit>550){
    assert.equal(j.c.office,office);
    assert.equal(j.c.serviceName,serviceName);
  }
}
async function test(scenario,mode,state,change=true,unit=124){
  await setup(scenario,mode,change,unit);
  const j=await poll(job,j=>j?.state===state&&(state!=='watch'||j.last));
  const calls=await readCalls();
  if(['receipt','uncertain'].includes(state))assert.equal(calls.submit,1);
  else assert.equal(calls.submit,0);
  if(mode==='alert'||state==='paused'||['noTime','empty','gone'].includes(scenario))assert.equal(calls.hold,0);
  else {assert.equal(calls.hold,1);assert.equal(calls.time,'10:20')}
  if(mode==='alert')assert.equal(calls.day,0);
  if(state==='watch'){
    assert.equal(j.note,scenario==='empty'?'empty':scenario==='gone'?'withdrawn':scenario==='noTime'?'noTime':'found');
    if(scenario==='empty'||scenario==='noTime'){
      await sw.evaluate(async()=>{const j=await get();j.next=Date.now();await save(j);await pulse()});
      await poll(job,j=>j?.count===2);
      assert.equal((await readCalls()).month,scenario==='noTime'?5:3);
    }
    await op('stop');
  }else if(state==='paused'){
    assert.equal(j.reason,{wrongCard:'service',dayUnitDrift:'service',dayServiceDrift:'service',
      recheckDrift:'service',modeMismatch:'operation',occupied:'changed'}[scenario]);
  }else{
    assert.equal((await op('start')).error,'locked');
    await op('unlock',{id:j.id});
  }
  console.log('PASS',scenario,mode,change?'change':'new',unit,state,calls);
}
async function main(){
  ctx=await chromium.launchPersistentContext('',{headless:true,channel:process.env.CHANNEL||'msedge',timeout:15000,
    args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-proxy-server']});
  ctx.setDefaultTimeout(6000);
  // No live PF, account, or push traffic. All HTTP(S) is intercepted or blocked.
  await ctx.route(/^https?:/,route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://servicos.pf.gov.br')return route.abort();
    if(url.pathname==='/agenda-web/horario')return route.fulfill({contentType:'text/html',body:fixture});
    if(url.pathname.includes('/data-bloqueada/'))return route.fulfill({contentType:'application/json',body:'[]',status:page.url().includes('case=denied')?403:200});
    return route.abort();
  });
  sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
  await sw.evaluate(()=>{
    self.testAlerts=[];
    chrome.notifications.create=async(id,details)=>{self.testAlerts.push(details);return id};
  });
  panel=await ctx.newPage();
  panel.on('pageerror',e=>errors.push(e.message));
  await panel.goto(new URL(sw.url()).origin==='null'?sw.url().replace('worker.js','panel.html'):new URL('panel.html',sw.url()).href);
  await panel.waitForFunction(()=>document.querySelectorAll('#days span').length===7);
  await panel.selectOption('#lang','zh');
  if(process.env.PF_ALARM_TEST==='1'){
    await setup('empty','alert');
    const initial=await poll(job,j=>j?.state==='watch'&&j.count===1);
    assert.equal(initial.next-initial.last,900000);
    const url=panel.url();
    await panel.evaluate(async()=>{
      const {job}=await chrome.storage.local.get('job');
      // Shorten the wait but leave the installed minute alarm and worker alone.
      job.next=Date.now()+15000;
      await chrome.storage.local.set({job});
    });
    await panel.close();
    const background=await ctx.newPage();
    const start=Date.now();
    await poll(readCalls,c=>c.month>=3,95000);
    assert.ok(Date.now()-start>=14000);
    panel=await ctx.newPage();
    await panel.goto(url);
    const next=await poll(()=>panel.evaluate(async()=>(await chrome.storage.local.get('job')).job),j=>j?.count===2);
    assert.equal(next.state,'watch');
    assert.equal(next.id,initial.id);
    assert.equal(next.next-next.last,900000);
    assert.equal((await readCalls()).day,0);
    await op('stop');
    assert.equal(await panel.evaluate(async()=>!!await chrome.alarms.get('guard')),false);
    console.log('PASS Edge alarm with panel closed and calendar in background',Date.now()-start,'ms');
    await background.close();
    return;
  }
  await panel.click('summary');
  await panel.selectOption('#type','ntfy');
  assert.ok(await panel.evaluate(()=>document.querySelector('#qr').width>=100 && document.querySelector('#key').value.length===36));
  await panel.selectOption('#type','none');
  const pushes=await sw.evaluate(async()=>{
    const real=self.fetch,requests=[];
    self.fetch=async(url,opts)=>{
      requests.push({url,data:JSON.parse(opts.body)});
      return Response.json(url.endsWith('push')?{code:200}:{id:'offline-test'});
    };
    try{
      const phone={type:'ntfy',key:'pfe-'+'a'.repeat(32)};
      const results=[await push(phone,'found','pt'),await push({type:'bark',key:'not-a-real-key'},'receipt','zh'),
        await push({...phone,key:'bad/key'},'test','en')];
      self.fetch=async()=>Response.json({code:400});
      results.push(await push(phone,'test','zh'));
      self.fetch=async()=>{throw Error('offline')};
      results.push(await push(phone,'test','zh'));
      return {requests,results};
    }finally{self.fetch=real}
  });
  assert.deepEqual(pushes.results,[true,true,false,false,false]);
  assert.deepEqual(pushes.requests.map(r=>r.url),['https://ntfy.sh/','https://api.day.app/push']);
  assert.doesNotMatch(JSON.stringify(pushes.requests),/DELEMIG|PAESTP|codigoSolicitacao|horario\?|\d{4}-\d\d-\d\d/);
  console.log('PASS local push mocks, provider failure and network loss');
  for(const s of ['challenge','wrongService','wrongOffice','unselected','ambiguous','denied'])await setup(s,'auto');
  await setup('happy','alert');
  await poll(job,j=>j?.state==='watch'&&j.last);
  await page.locator('#office').click();
  await sw.evaluate(async()=>{const j=await get();j.next=Date.now();await save(j);await pulse()});
  await poll(job,j=>j?.state==='paused');
  assert.equal((await readCalls()).month,1);
  console.log('PASS manual intervention cancels next operation');
  await test('happy','alert','watch');
  await test('happy','assist','review');
  await test('happy','auto','receipt');
  await test('happy','auto','receipt',false,550);
  await test('preset','auto','receipt',true,550);
  await setup('staleApproval','auto',true,9101);
  const before=await sw.evaluate(()=>self.testAlerts.length);
  await test('happy','alert','watch',false,9101);
  const notices=await poll(()=>sw.evaluate(()=>self.testAlerts),list=>list.length>before);
  assert.ok(notices.at(-1).message.includes(future(3)));
  await test('prime','auto','receipt',false,9101);
  await test('happy','assist','review',true,9102);
  await test('preset','auto','receipt',true,9103);
  await test('noService','auto','receipt',false,9104);
  await test('dayUnitDrift','auto','paused',true,9101);
  await test('dayServiceDrift','auto','paused',true,9101);
  await test('recheckDrift','auto','paused',true,9101);
  await test('wrongCard','auto','paused',true,9101);
  await test('wrongUnit','auto','held',true,9101);
  await test('wrongReview','auto','held',true,9101);
  await test('decoyReview','auto','held',true,9101);
  await test('ambiguousTime','auto','held',true,9101);
  await test('modeMismatch','auto','paused',false);
  await test('wrongCard','auto','paused');
  await test('occupied','auto','paused');
  await test('gone','auto','watch');
  await test('noPlace','auto','held');
  await test('wrongDate','auto','held');
  await test('wrongUnit','auto','held');
  await test('wrongReview','auto','held');
  await test('error','auto','uncertain');
  await test('empty','auto','watch');
  await test('noTime','auto','watch');
  await setup('hang','auto');
  await poll(readCalls,c=>c.submit===1);
  await page.reload();
  await poll(job,j=>j.state==='uncertain');
  assert.equal((await op('start')).error,'locked');
  console.log('PASS document loss after submit stays locked');
  const old=await job();
  await op('unlock',{id:old.id});
  await setup('happy','alert');
  await poll(job,j=>j?.state==='watch'&&j.last);
  await sw.evaluate(async()=>{await chrome.storage.session.clear();await pulse()});
  await poll(job,j=>j?.state==='paused'&&j.reason==='closed');
  console.log('PASS lost browser session disarms monitor');
  await setup('hang','auto');
  await poll(readCalls,c=>c.submit===1);
  await sw.evaluate(async()=>{await chrome.storage.session.clear();await pulse()});
  await poll(job,j=>j.state==='uncertain');
  assert.equal((await readCalls()).submit,1);
  assert.equal((await op('start')).error,'locked');
  console.log('PASS lost browser session after commit stays locked');
  await op('unlock',{id:(await job()).id});
  await setup('empty','auto');
  const watching=await poll(job,j=>j?.state==='watch'&&j.note==='empty');
  await ctx.newPage();
  const discarded=await sw.evaluate(async id=>(await chrome.tabs.discard(id))?.discarded,watching.tab);
  assert.equal(discarded,true);
  const stopped=await poll(job,j=>j?.state==='paused'&&j.reason==='closed');
  assert.equal(stopped.id,watching.id);
  assert.equal(stopped.tab,watching.tab);
  assert.equal(await sw.evaluate(async()=>!!(await chrome.alarms.get('guard'))),false);
  console.log('PASS forced tab discard stops monitoring without handing off authorization');
  assert.deepEqual(errors,[]);
}
main().catch(async e=>{
  console.error(e,errors);
  if(panel)console.error((await panel.locator('body').innerText().catch(()=>'' )).slice(0,420));
  if(panel)console.error('inspect',await op('inspect').catch(()=>null));
  if(page)console.error(await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>[e.responseStatus,e.transferSize])).catch(()=>[]));
  process.exitCode=1;
}).finally(async()=>{await ctx?.close()});
