'use strict';
globalThis.PF = (() => {
  const {today,validScope}=PFScope;
  const pad = n => String(n).padStart(2,'0');
  const dateOK = d => typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  const timeOK = s => typeof s==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
  function shift(ym,n){
    const d = new Date(ym+'-01T12:00Z');
    d.setUTCMonth(d.getUTCMonth()+n);
    return d.toISOString().slice(0,7);
  }
  function eligible(c,d,now=today(c?.zone)){
    return dateOK(d) && d>now && d>=c.start && d<=c.end &&
      (!c.change || d<c.current) && c.days.includes(new Date(d).getUTCDay());
  }
  function validate(c,now=today(c?.zone)){
    if(!c || !validScope(c) || typeof c.change!=='boolean' ||
       !['alert','assist','auto'].includes(c.mode) || typeof c.awake!=='boolean' ||
       (c.mode!=='alert' && (!c.office||!c.serviceName)) || !Array.isArray(c.days) ||
       !c.days.length || c.days.length>7 || c.days.some(i=>!Number.isInteger(i)||i<0||i>6) ||
       !dateOK(c.start)||!dateOK(c.end)||c.start>c.end||c.end<=now||
       c.end.slice(0,7)>shift(now.slice(0,7),11) ||
       !timeOK(c.min)||!timeOK(c.max)||c.min>c.max ||
       (c.change ? !dateOK(c.current)||c.current<=now||c.end>=c.current : c.current!=='')) return false;
    for(let t=Date.parse(c.start>now?c.start:now); t<=Date.parse(c.end); t+=86400000){
      if(eligible(c,new Date(t).toISOString().slice(0,10),now)) return true;
    }
    return false;
  }
  function route(href){
    const u=new URL(href);
    if(u.origin!=='https://servicos.pf.gov.br'||!/^\/agenda-web\/horario\/?$/.test(u.pathname))return null;
    const args=u.searchParams.getAll('reagendamento');
    if(args.length>1 || (args.length && !['true','false'].includes(args[0])))return null;
    return args[0]==='true';
  }
  function resource(name){
    const url=new URL(name);
    if(url.origin!=='https://servicos.pf.gov.br')return;
    const m=url.pathname.match(/^\/agenda-publico-rest\/api\/data-bloqueada\/mes-ano\/(\d{1,2})\/(\d{4})\/(\d+)\/(\d+)\/?$/);
    if(m && +m[1]>=1 && +m[1]<=12 && PFScope.idOK(+m[3]) && PFScope.idOK(+m[4]))return {kind:'month',key:m[2]+'-'+pad(m[1]),unit:+m[3],service:+m[4]};
    const d=url.pathname.match(/^\/agenda-publico-rest\/api\/data-bloqueada\/horarios-dia\/(\d+)\/(\d+)\/(\d{4}-\d\d-\d\d)\/?$/);
    if(d && dateOK(d[3]) && PFScope.idOK(+d[1]) && PFScope.idOK(+d[2]))return {kind:'date',key:d[3],unit:+d[1],service:+d[2]};
  }
  function validSlot(c,x){
    return PFScope.pair(c,x) && eligible(c,x.date) && timeOK(x.time) && x.time>=c.min && x.time<=c.max;
  }
  return {...PFScope,pad,today,dateOK,timeOK,shift,eligible,validate,route,resource,validSlot};
})();
