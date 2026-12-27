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
  const statusCode=s=>s===429?'limit':[401,403].includes(s)?'restricted':s>=400?'failure':'';
  let latest,issue,run=null;
  // Only retain month, service, branch and response metadata. Never copy the query string.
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
      if(!latest||proof.at>=latest.at)latest=proof;
      else if(!PF.pair(latest,proof)||latest.key!==proof.key)issue={code:'unverified',at:latest.at};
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
  function check(r){
    requireOK(run===r && !r.stop && chrome.runtime?.id && Date.now()<r.deadline,'stale');
    const reason=block();if(reason)throw Error(reason);
    requireOK(location.href===r.url && route(location.href)===r.c.change);
    requireOK(PF.pair(r.c,latest) && PF.sameView(scope(),r.binding),'service');
    requireOK(r.anchor===one('horario .agenda-calendar-month') && !selectedTime());
    requireOK(!dialogs().length,'dialog');
  }
  async function stable(r,key,since){
    const end=Date.now()+32000;
    let previous;
    while(Date.now()<end){
      check(r);
      if(!busy() && latest?.at>=since){
        requireOK(PF.pair(r.c,latest),'service');
        requireOK(latest.ok && latest.key===key,'unverified');
        const g=grid();
        if(g?.key===key&&!g.cells.some(e=>e.matches('.block,.active'))){
          const snapshot=g.open.join();
          if(snapshot===previous)return g;
          previous=snapshot;
        }else previous=undefined;
      }else previous=undefined;
      await wait(400);
    }
    throw Error('timeout');
  }
  async function turn(r,g,dir){
    check(r);
    // The only automated interaction is an unambiguous previous/next month arrow.
    const tip=dir>0?'Seguinte':'Anterior';
    const arrow=one('.top button[ptooltip="'+tip+'"]',g.root);
    requireOK(enabled(arrow) && g.root===r.anchor && !busy() && !arrow.closest('.grid-table,.day') &&
      !arrow.matches('.button-salvar') && (!arrow.form||arrow.type==='button'),'arrow');
    const at=performance.now();
    arrow.click();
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
  async function tick(r){
    requireOK(r.url===armedUrl && r.anchor===one('horario .agenda-calendar-month'));
    const info=inspect();
    if(info.reason)throw Error(info.reason);
    check(r);
    const g=await refresh(r);
    check(r);
    const dates=g.open.filter(d=>PF.eligible(r.c,d));
    return {state:'watch',note:dates.length?'found':'empty',key:g.key,dates};
  }

  let armedUrl,anchor,watchId;
  // Yield control to the person using PF, including between two scheduled scans.
  for(const event of ['pointerdown','keydown'])addEventListener(event,e=>{
    if(!e.isTrusted || !e.target?.closest?.('horario'))return;
    if(event==='keydown' && !['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    armedUrl=null;
    if(run)run.stop=true;
    if(!watchId)return;
    const id=watchId;
    watchId=null;
    chrome.runtime.sendMessage({op:'manual',id,doc}).catch(()=>{});
  },true);

  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(s.id!==chrome.runtime.id)return;
    if(m.op==='inspect'){
      const info=inspect();
      if(!info.reason){armedUrl=location.href;anchor=one('horario .agenda-calendar-month')}
      reply(info);return;
    }
    if(m.op==='halt'){
      if(m.id===watchId)watchId=null;
      if(run?.id===m.id)run.stop=true;
      reply(true);return;
    }
    if(m.op!=='tick')return;
    if(run||m.doc!==doc||Date.now()-m.sent>30000||!PF.validate(m.c)||!PF.authorized(m.c,m.binding)){
      reply({state:'paused',reason:'stale'});return;
    }
    watchId=m.id;
    const r=run={...m,anchor,base:performance.now(),url:location.href,deadline:m.sent+150000};
    tick(r).then(x=>reply({...x,dir:r.dir})).catch(e=>reply({state:'paused',reason:e.message}))
      .finally(()=>{run=null});
    return true;
  });
})();
