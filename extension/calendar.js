'use strict';
(() => {
  const {norm,route,resource,shift,pad,today}=PF;
  const doc=crypto.randomUUID();
  const months='janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
  const visible=e=>!!e?.getClientRects().length && getComputedStyle(e).visibility==='visible' && !e.closest('[hidden],[inert],[aria-hidden="true"]');
  const all=(selector,root=document)=>[...root.querySelectorAll(selector)].filter(visible);
  const one=(selector,root=document)=>{const a=all(selector,root);return a.length===1?a[0]:null};
  const enabled=e=>visible(e)&&!e.closest(':disabled,[aria-disabled="true"],.ui-state-disabled,.p-disabled,.disabled,.blocked');
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function requireOK(value,code='changed'){if(!value)throw Error(code);return value}
  const dialogs=()=>all('.ui-dialog,.p-dialog,[role=dialog],[role=alertdialog]').filter((e,i,list)=>!list.some(p=>p!==e && p.contains(e)));
  const br=d=>d.split('-').reverse().join('/');
  const slotText=t=>norm(t).replace(/^(\d{1,2})[h:](\d\d)$/,(_,h,m)=>pad(h)+':'+m);
  const statusCode=s=>s===429?'limit':[401,403].includes(s)?'restricted':s>=400?'failure':'';
  let latest,dayProof,issue,run=null;
  // Only retain month/day, service, branch and response metadata. Never copy the query string.
  function record(entries){
    for(const r of entries){
      if(!['fetch','xmlhttprequest'].includes(r.initiatorType))continue;
      const u=new URL(r.name);
      if(u.origin!==location.origin||!u.pathname.startsWith('/agenda-publico-rest/'))continue;
      const meta=resource(u.href);
      const error=statusCode(r.responseStatus);
      if(error)issue={code:error,at:r.startTime};
      if(!meta){
        if(/^\/agenda-publico-rest\/api\/data-bloqueada\/mes-ano\//.test(u.pathname)){
          latest=null;
          issue={code:'unverified',at:r.startTime};
        }
        continue;
      }
      const proof={...meta,at:r.startTime,ok:r.responseStatus===200 && r.transferSize>0,received:Date.now()};
      if(meta.kind==='month'){
        if(!latest||proof.at>=latest.at)latest=proof;
        else if(!PF.pair(latest,proof)||latest.key!==proof.key)issue={code:'unverified',at:latest.at};
      }else if(!dayProof||proof.at>=dayProof.at)dayProof=proof;
      else if(!PF.pair(dayProof,proof)||dayProof.key!==proof.key)issue={code:'unverified',at:dayProof.at};
    }
  }
  const observer=new PerformanceObserver(list=>record(list.getEntries()));
  observer.observe({type:'resource',buffered:true});
  function block(){
    // Process completed lookups before using their identity, even between observer callbacks.
    record(observer.takeRecords());
    const t=norm(document.body?.innerText);
    if(/sessao (expirad[ao]|encerrada)|faca login novamente/.test(t))return 'login';
    if(/verifique se voce e humano|captcha expirou|verify you are human|just a moment|falha na verificacao|verificacao de seguranca falhou/.test(t))return 'challenge';
    if(/403 forbidden|acesso negado|access denied|acesso restrito|acesso bloqueado/.test(t))return 'restricted';
    if(/too many requests|muitas requisicoes|excesso de requisicoes/.test(t))return 'limit';
    if(issue && issue.at>=(run?.base??latest?.at??0))return issue.code;
    if(!navigator.onLine)return 'offline';
    return '';
  }
  function scope(){
    const selected=PF.view(latest,visible);
    return selected && {...selected,change:route(location.href),doc};
  }
  const selectedTime=()=>all('horario .grid-horario').some(el=>el.querySelector('input:checked'));
  function grid(zone=run?.c.zone){
    const root=one('horario .agenda-calendar-month');
    if(!root)return;
    const m=months.indexOf(norm(one('.top .labelButtonMonth',root)?.innerText))+1;
    const cells=all('.grid-table .day:not(.space)',root);
    if(!m||!cells.length||cells.some((e,i)=>e.innerText.trim()!==String(i+1)))return;
    const year=+today(zone).slice(0,4);
    const spaces=root.querySelectorAll('.grid-table .day.space').length;
    const years=[year,year+1].filter(y=>new Date(Date.UTC(y,m,0)).getUTCDate()===cells.length &&
      (new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7===spaces);
    const key=latest?.key.endsWith('-'+pad(m))?latest.key:years.length===1?years[0]+'-'+pad(m):null;
    if(!key||new Date(Date.UTC(+key.slice(0,4),m,0)).getUTCDate()!==cells.length)return;
    if(norm(root.querySelector('.week')?.textContent).startsWith('seg') && spaces!==(new Date(key+'-01').getUTCDay()+6)%7)return;
    return {root,cells,key,open:cells.flatMap((e,i)=>enabled(e)&&!e.matches('.inactive,.block')?[key+'-'+pad(i+1)]:[])};
  }
  const busy=()=>all('.spinner-positon,.spinner-border,[aria-busy=true],.p-progress-spinner,.ui-blockui,.p-blockui').length>0;
  function inspect(){
    const reason=block();
    if(reason)return {reason};
    if(route(location.href)===null||busy()||dialogs().length)return {reason:'calendar'};
    const view=scope(),g=grid(PF.zoneDefault(view));
    if(!g)return {reason:'calendar'};
    if(!latest?.ok||latest.key!==g.key)return {reason:'unverified'};
    if(!view)return {reason:'service'};
    if(selectedTime() || g.cells.some(e=>e.matches('.active')))return {reason:'selected'};
    return {...view,key:g.key};
  }
  function check(r,modal=false){
    requireOK(run===r && !r.stop && chrome.runtime?.id && Date.now()<r.deadline,'stale');
    const reason=block(); if(reason)throw Error(reason);
    requireOK(location.href===r.url && route(location.href)===r.c.change);
    requireOK(PF.pair(r.c,latest) && PF.sameView(scope(),r.binding),'service');
    requireOK(r.anchor===one('horario .agenda-calendar-month'));
    if(!modal)requireOK(!dialogs().length,'dialog');
  }
  async function until(r,read,modal=false,timeout=32000){
    const end=Date.now()+timeout;
    while(Date.now()<end){
      check(r,modal);
      if(!busy()){const x=read();if(x)return x}
      await wait(400);
    }
    throw Error('timeout');
  }
  function proof(r,x,key,since){
    if(!x||x.at<since)return false;
    requireOK(PF.pair(r.c,x),'service');
    requireOK(x.ok && x.key===key,'unverified');
    return true;
  }
  async function stable(r,key,since){
    let previous;
    return until(r,()=>{
      if(!proof(r,latest,key,since))return;
      const g=grid();
      if(!g||g.key!==key||g.cells.some(e=>e.matches('.block,.active')))return;
      const k=JSON.stringify(g.open);
      if(k===previous)return g;
      previous=k;
    });
  }
  async function turn(r,g,dir){
    const a=one('.top button[ptooltip="'+(dir>0?'Seguinte':'Anterior')+'"]',g.root);
    requireOK(enabled(a) && g.root===r.anchor && !a.closest('.grid-table,.day') &&
      !a.matches('.button-salvar') && (!a.form||a.type==='button'),'arrow');
    check(r);requireOK(!busy());
    const at=performance.now();
    a.click();
    return stable(r,shift(g.key,dir),at);
  }
  async function refresh(r){
    const c=r.c;
    let g=requireOK(grid(),'calendar');
    const lo=c.start.slice(0,7)>today(c.zone).slice(0,7)?c.start.slice(0,7):today(c.zone).slice(0,7);
    const hi=c.end.slice(0,7);
    const step=g.key<=lo?1:g.key>=hi?-1:r.dir;
    if(r.first && latest?.ok && latest.key===g.key && Date.now()-latest.received<60000 &&
        g.key>=lo && g.key<=hi)return stable(r,g.key,latest.at);
    if(lo===hi && g.key===lo){
      const next=enabled(one('.top button[ptooltip="Seguinte"]',g.root))?1:-1;
      g=await turn(r,g,next);
      return turn(r,g,-next);
    }
    r.dir=step;
    return turn(r,g,step);
  }
  function slotList(date){
    const area=one('horario .grid-horario');
    if(!area || !all('horario .pt-4 strong,horario .center strong').some(e=>e.innerText.trim()===br(date)))return;
    const labels=all('label[for]',area);
    if(!labels.length)return;
    const list=labels.map(label=>{
      const time=slotText(label.innerText);
      const input=label.control;
      requireOK(input && area.contains(input) && input.matches('input.horario[type=radio][formcontrolname=agenda]') && PF.timeOK(time));
      return {time,label,input};
    });
    requireOK(new Set(list.map(s=>s.time)).size===list.length);
    return list;
  }
  const free=s=>enabled(s.label) && !s.input.matches(':disabled,.blocked,[aria-disabled=true]');
  function actionButton(c,requireEnabled=true){
    const button=one('horario button.button-salvar[type=button]');
    return button && norm(button.innerText)===(c.change?'reagendar':'agendar') &&
      (!requireEnabled||enabled(button))?button:null;
  }
  function beforeReserve(r,date,match,start){
    check(r);
    requireOK(!busy() && latest.key===date.slice(0,7) && proof(r,dayProof,date,start) && !selectedTime() &&
      slotList(date)?.some(x=>x.input===match.input&&x.label===match.label&&x.time===match.time&&free(x)));
    requireOK(actionButton(r.c,false),'operation');
    const office=one('horario .cardUnidade > span:first-child > strong');
    requireOK(office && PF.officeMatches(r.c,office.innerText),'service');
  }
  function review(r,slot){
    const ds=dialogs();
    if(!ds.length)return;
    requireOK(ds.length===1,'dialog');
    const d=ds[0];
    const dateLine=one('.fa-calendar',d)?.parentElement;
    const date=dateLine && one('strong',dateLine);
    const serviceLine=dateLine?.previousElementSibling;
    const service=serviceLine?.matches('p') && one('strong',serviceLine);
    const timeLine=one('.fa-clock-o',d)?.parentElement;
    const time=timeLine && one('strong',timeLine);
    // The pin is in the caption. Only the next line is the office name.
    // Never infer it from the address or by searching the whole dialog.
    const caption=one('.fa-map-marker',d)?.parentElement;
    const brk=caption?.nextElementSibling;
    const branchName=brk?.nextElementSibling;
    const btn=one('button.btn.btn-primary[type=button]',d);
    requireOK(enabled(btn) && norm(btn.innerText)==='confirmar' && !all('.error',d).length &&
      date?.innerText.trim()===br(slot.date) && slotText(time?.innerText)===slot.time &&
      caption?.matches('span') && brk?.matches('br') && branchName?.matches('span') &&
      visible(branchName) && PF.officeMatches(r.c,branchName.innerText) &&
      service && PF.serviceMatches(r.c,service.innerText) &&
      !/cancelar (o |seu )?agendamento|excluir|desmarcar/.test(norm(d.innerText)), 'review');
    return btn;
  }
  async function permit(r,phase,slot){
    const reply=await chrome.runtime.sendMessage({op:phase,id:r.id,slot,turn:r.turn,doc});
    requireOK(reply?.ok,'stale');
    check(r,phase==='commit');
  }
  async function book(r,g,date){
    check(r);
    requireOK(!busy() && latest.key===g.key && g.cells[+date.slice(-2)-1].isConnected &&
      g.open.includes(date) && PF.eligible(r.c,date));
    const start=performance.now();
    g.cells[+date.slice(-2)-1].click();
    const slots=await until(r,()=>{
      // PF can withdraw the day while refreshing the month after the click.
      if(proof(r,latest,g.key,start)){
        const fresh=grid();
        if(fresh?.key===g.key && fresh.cells[+date.slice(-2)-1].matches('.inactive') &&
           !selectedTime() && !fresh.cells.some(e=>e.matches('.active')))return 'withdrawn';
      }
      return proof(r,dayProof,date,start)&&slotList(date);
    });
    if(slots==='withdrawn')return {state:'watch',note:'withdrawn',key:g.key};
    const match=slots.filter(x=>free(x) && x.time>=r.c.min && x.time<=r.c.max)
      .sort((a,b)=>a.time.localeCompare(b.time))[0];
    if(!match)return {state:'watch',note:'noTime',key:g.key,skip:date};
    const slot={unit:r.c.unit,service:r.c.service,date,time:match.time};
    beforeReserve(r,date,match,start);
    await permit(r,'reserve',slot);
    beforeReserve(r,date,match,start);
    match.label.click();
    const button=await until(r,()=>match.input.checked && actionButton(r.c));
    requireOK(latest.key===date.slice(0,7) && proof(r,dayProof,date,start) && PF.validSlot(r.c,slot) &&
      PF.officeMatches(r.c,one('horario .cardUnidade > span:first-child > strong')?.innerText),'service');
    button.click();
    const ok=await until(r,()=>review(r,slot),true);
    if(r.c.mode==='assist')return {state:'review',slot};
    await permit(r,'commit',slot);
    requireOK(!busy() && latest.key===date.slice(0,7) && proof(r,dayProof,date,start) && review(r,slot)===ok && match.input.checked && PF.validSlot(r.c,slot),'review');
    // Exactly one confirmation click. Do not accept generic success text, dismiss dialogs or retry.
    ok.click();
    const end=Date.now()+28000;
    while(Date.now()<end && run===r && !r.stop){
      await wait(500);
      if(all('app-modal-email .ui-dialog,app-modal-email .p-dialog,app-modal-email [role=dialog]').length)
        return {state:'receipt',slot};
      if(block()||all('.ui-dialog .error,.p-dialog .error').length)break;
    }
    return {state:'uncertain',slot};
  }
  async function tick(r){
    requireOK(r.url===armedUrl && r.anchor===one('horario .agenda-calendar-month'),'changed');
    const info=inspect();
    if(info.reason && !(info.reason==='selected'&&r.skip && !selectedTime() &&
       all('horario .pt-4 strong,horario .center strong').some(e=>e.innerText.trim()===br(r.skip))))throw Error(info.reason);
    check(r);
    const g=await refresh(r);
    check(r);
    const dates=g.open.filter(d=>PF.eligible(r.c,d));
    if(!dates.length)return {state:'watch',note:'empty',key:g.key};
    if(r.c.mode==='alert')return {state:'watch',note:'found',key:g.key,dates};
    const date=dates.find(d=>!r.tried.includes(d))||r.tried.find(d=>dates.includes(d));
    return book(r,g,date);
  }
  // Manual interaction invalidates the current transaction even during async waits.
  let armedUrl,anchor;
  for(const event of ['pointerdown','keydown'])addEventListener(event,e=>{
    if(!e.isTrusted)return;
    if(run)run.stop=true;
    if(e.target?.closest?.('horario') && (event==='pointerdown' || ['Enter',' '].includes(e.key)))armedUrl=null;
  },true);
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(s.id!==chrome.runtime.id)return;
    if(m.op==='inspect'){
      const found=inspect();
      if(!found.reason){armedUrl=location.href;anchor=one('horario .agenda-calendar-month')}
      reply(found);return;
    }
    if(m.op==='halt'){if(run&&m.id===run.id)run.stop=true;reply(true);return}
    if(m.op!=='tick')return;
    if(run||m.doc!==doc||Date.now()-m.sent>30000 || !PF.validate(m.c)||!PF.authorized(m.c,m.binding,m.c.mode!=='alert')){reply({state:'paused',reason:'stale'});return}
    const r=run={...m,anchor,base:performance.now(),url:location.href,deadline:m.sent+150000};
    tick(r).then(x=>reply({...x,dir:r.dir})).catch(e=>reply({state:'paused',reason:e.message}))
      .finally(()=>{run=null});
    return true;
  });
})();
