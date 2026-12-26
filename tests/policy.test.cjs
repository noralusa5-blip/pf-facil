const test=require('node:test'),assert=require('node:assert/strict');
require('../extension/policy.js');
const now='2027-12-30',c={start:'2027-12-31',end:'2028-01-04',days:[1,2,3,4,5],min:'09:30',max:'15:00',change:true,current:'2028-01-05',unit:124,mode:'auto'};
test('checks dates including leap years',()=>{
 for(const k of ['2027-02-29','2025-01-32','2028-00-05','2028-12-10T00',''])assert.equal(PF.dateOK(k),false);
 assert.ok(PF.dateOK('2028-02-29'));
 assert.equal(PF.shift('2027-12',1),'2028-01');
 assert.equal(PF.shift('2027-01',-1),'2026-12');
});
test('strictly earlier only, including across a year boundary',()=>{
 assert.ok(PF.validate(c,now));
 for(const patch of [{end:c.current},{start:'2028-01-06'},{unit:0},{mode:'invalid'},{days:[]},{min:'15:01'},{current:''},{days:[6],end:'2027-12-31'}])assert.equal(PF.validate({...c,...patch},now),false);
 assert.ok(PF.validate({...c,current:'',change:false},now));
 assert.equal(PF.eligible({...c,end:c.current},c.current,now),false);
 assert.equal(PF.eligible(c,'2028-01-01',now),false);
 assert.equal(PF.eligible(c,'2027-12-31',now),true);
});
test('recognizes only PF calendar and distinct appointment types',()=>{
 const a='https://servicos.pf.gov.br/agenda-web/horario';
 assert.equal(PF.route(a),false);assert.equal(PF.route(a+'?reagendamento=true'),true);
 for(const x of [a+'?reagendamento=unknown',a+'?reagendamento=true&reagendamento=false',a.replace('gov.br','gov.br.example'),a+'/outro'])assert.equal(PF.route(x),null);
 assert.ok(PF.isDOU('Registro com base em publicação em Diário Oficial da União'));
 assert.ok(!PF.isDOU('Registro de visto'));
 assert.equal(PF.unitOf('PAESTP/DELEMIG/DREX/SR/PF/SP'),550);
});
test('resource metadata never includes personal query parameters',()=>{
 const url='https://servicos.pf.gov.br/agenda-publico-rest/api/data-bloqueada/';
 assert.deepEqual(PF.resource(url+'mes-ano/1/2028/124/7?secret=omit'),{key:'2028-01',kind:'month',unit:124,service:7});
 assert.deepEqual(PF.resource(url+'horarios-dia/550/7/2028-01-04'),{key:'2028-01-04',kind:'date',unit:550,service:7});
 assert.equal(PF.resource(url.replace('pf.gov.br','example.com')+'mes-ano/1/2028/124/7'),undefined);
});
test('minute boundaries and branch matching',()=>{
 const date=new Date(Date.parse(PF.today())+86400000).toISOString().slice(0,10);
 const cfg={...c,change:false,start:date,end:date,days:[0,1,2,3,4,5,6]};
 for(const time of ['09:30','15:00'])assert.ok(PF.validSlot(cfg,{unit:124,date,time}));
 for(const time of ['09:29','15:01','9:40','24:00'])assert.ok(!PF.validSlot(cfg,{unit:124,date,time}));
 assert.ok(!PF.validSlot(cfg,{unit:550,date,time:'10:00'}));
});
