'use strict';
// Shared by the two editions. No requests, actions or access to the applicant form.
globalThis.PFScope = (() => {
  const zones=['America/Noronha','America/Sao_Paulo','America/Manaus','America/Rio_Branco'];
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const idOK=id=>Number.isSafeInteger(id) && id>0;
  const pairOK=c=>idOK(c?.unit) && idOK(c?.service);
  const pair=(a,b)=>pairOK(a) && a.unit===b?.unit && a.service===b?.service;
  const today=(zone,at=new Date())=>new Intl.DateTimeFormat('sv-SE',{
    timeZone:zones.includes(zone)?zone:zones[1]
  }).format(at);
  function zoneDefault(info){
    // Suggestions only. PF timestamps remain as printed on the calendar.
    const location=norm([info?.city,info?.office,info?.state].join(' '));
    if(/\bnoronha\b/.test(location))return zones[0];
    if(/\b(acre|rio branco|ac)\b/.test(location))return zones[3];
    if(/\b(manaus|amazonas|roraima|rondonia|mato grosso( do sul)?|am|mt|ms|ro|rr)\b/.test(location))return zones[2];
    return zones[1];
  }
  function label(value){
    if(typeof value!=='string'||value.length>240||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069@]/.test(value))return '';
    const s=value.replace(/\s+/g,' ').trim();
    if(!/\p{L}{2}/u.test(s)||/^(selecione|escolha|select)\b/.test(norm(s))||
       /\d{6,}|\d{3}\.\d{3}\.\d{3}-\d{2}|https?:/i.test(s))return '';
    return s;
  }
  function describe(c){
    return [c?.office,c?.serviceName].map((s,i)=>{
      const id=i?c?.service:c?.unit;
      return idOK(id)?(label(s)?label(s)+' (#'+id+')':'#'+id):'';
    }).filter(Boolean).join(' · ');
  }
  const validScope=c=>pairOK(c) && zones.includes(c.zone) &&
    ['office','serviceName'].every(k=>typeof c[k]==='string' && label(c[k])===c[k]);
  const sameView=(a,b)=>pair(a,b) &&
    ['office','serviceName','state','city','change','doc'].every(k=>a[k]===b[k]);
  function authorized(c,view,manual=false){
    return pair(c,view) && c.change===view.change && ['office','serviceName'].every(k=>
      c[k]===view[k] || (manual && view[k]==='' && !!label(c[k])));
  }
  // IDs, not name fragments, identify a calendar. Only use the known SP labels
  // as fallbacks when a single-office page omits the picker altogether.
  const fallback=new Map([[124,'DELEMIG'],[550,'PAESTP']]);
  function officeMatches(c,raw){
    const value=norm(label(raw)),expected=norm(c.office);
    if(!value || !expected)return false;
    if(value===expected)return true;
    if(c.office!==fallback.get(c.unit))return false;
    return c.unit===124 ? value==='delemig/drex/sr/pf/sp' :
      /^paestp\/(?:delemig\/drex\/)?sr\/pf\/sp$/.test(value);
  }
  const isDOU=s=>/^registro (?:com base em |de )?(?:publicacao (?:no |em )?)?(?:dou|diario oficial da uniao(?: \(dou\))?)$/.test(norm(s));
  function serviceMatches(c,raw){
    const value=label(raw);
    if(!value || !c.serviceName)return false;
    if(c.service===7 && c.serviceName==='DOU')return isDOU(value);
    return norm(value)===norm(c.serviceName);
  }
  // Read only designated public selectors, never arbitrary fields, addresses
  // or the whole page. A missing picker is different from an unresolved one.
  function selected(root,selector,expected,visible){
    const nodes=[...root.querySelectorAll(selector)];
    const containers=nodes.filter(n=>!nodes.some(other=>other!==n && other.contains(n)));
    if(!containers.length)return '';
    if(containers.length!==1)return null;
    const holder=containers[0];
    const controls='select,.ui-dropdown-label,.p-dropdown-label,.p-select-label';
    const items=(holder.matches(controls)?[holder]:[...holder.querySelectorAll(controls)]).filter(visible);
    const displayed=items.filter(n=>n.tagName!=='SELECT');
    const candidates=displayed.length?displayed:items;
    if(candidates.length!==1)return null;
    const field=candidates[0];
    if(field.matches('.ui-placeholder,.p-placeholder,[aria-placeholder]:empty'))return null;
    if(field.tagName==='SELECT'){
      const options=field.selectedOptions;
      if(options.length!==1||options[0].disabled)return null;
      if(expected && /^\d+$/.test(field.value.trim()) && +field.value!==expected)return null;
      return label(options[0].textContent)||null;
    }
    return label(field.innerText)||null;
  }
  function view(meta,visible){
    if(!meta?.ok||!pairOK(meta))return;
    const roots=[...document.querySelectorAll('horario')].filter(e=>e.querySelector('.agenda-calendar-month'));
    if(roots.length!==1)return;
    const field=(sel,id)=>selected(roots[0],sel,id,visible);
    const office=field('#unidadeAtendimento,[formcontrolname="unidadeAtendimento" i],select#office',meta.unit);
    const service=field('#servico,#tipoServico,[formcontrolname="servico" i],[formcontrolname="tipoServico" i]',meta.service);
    const state=field('#ufAtendimento'),city=field('#cidadeAtendimento');
    if([office,service,state,city].includes(null))return;
    if(meta.service===7 && service && norm(service)!=='dou' && !isDOU(service))return;
    return {unit:meta.unit,service:meta.service,office:office||fallback.get(meta.unit)||'',
      serviceName:service||(meta.service===7?'DOU':''),state,city};
  }
  return {zones,norm,idOK,pairOK,pair,today,zoneDefault,label,describe,validScope,sameView,authorized,
    officeMatches,serviceMatches,isDOU,view};
})();
