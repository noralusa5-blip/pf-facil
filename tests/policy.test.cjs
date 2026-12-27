const test=require('node:test'),assert=require('node:assert/strict');
require('../extension/scope.js');
require('../alerts/policy.js');
const alerts=PF;
require('../extension/policy.js');
const now='2027-12-30',c={start:'2027-12-31',end:'2028-01-04',days:[1,2,3,4,5],min:'09:30',max:'15:00',change:true,current:'2028-01-05',unit:124,mode:'auto',zone:'America/Sao_Paulo',service:7,office:'DELEMIG',serviceName:'DOU',awake:true};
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
 assert.ok(!PF.officeMatches(c,'PAESTP/DELEMIG/DREX/SR/PF/SP'));
 assert.ok(PF.officeMatches({...c,unit:550,office:'PAESTP'},'PAESTP/DELEMIG/DREX/SR/PF/SP'));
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
 for(const time of ['09:30','15:00'])assert.ok(PF.validSlot(cfg,{unit:124,service:7,date,time}));
 for(const time of ['09:29','15:01','9:40','24:00'])assert.ok(!PF.validSlot(cfg,{unit:124,service:7,date,time}));
 assert.ok(!PF.validSlot(cfg,{unit:124,service:8,date,time:'10:00'}));
 assert.ok(!PF.validSlot(cfg,{unit:124,date,time:'10:00'}));
 assert.ok(!PF.validSlot(cfg,{unit:550,service:7,date,time:'10:00'}));
});

test('both editions support new office and service numbers without a local directory',()=>{
 const {mode,min,max,...watch}=c;
 const fresh={...watch,unit:8102,service:92,office:'DREX/SR/PF/GO',serviceName:'Registro de visto'};
 assert.ok(alerts.validate(fresh,now));
 assert.ok(PF.validate({...fresh,mode,min,max},now));
 for(const k of ['unit','service'])for(const value of [0,-2,'3',1.1,Number.MAX_SAFE_INTEGER+1,null]){
   assert.equal(alerts.validate({...fresh,[k]:value},now),false);
   assert.equal(PF.validate({...fresh,mode,min,max,[k]:value},now),false);
 }
 for(const k of ['office','serviceName']){
   assert.ok(alerts.validate({...fresh,[k]:''},now));
   assert.ok(PF.validate({...fresh,[k]:'',mode:'alert',min,max},now));
   assert.ok(!PF.validate({...fresh,[k]:'',mode,min,max},now));
   assert.ok(!PF.validate({...fresh,[k]:'',mode:'assist',min,max},now));
 }
 assert.ok(!alerts.validate({...fresh,mode:'auto'},now));
 assert.ok(!alerts.validSlot);
 assert.ok(!alerts.validate({...fresh,zone:'invalid'},now));
 assert.ok(!PF.validate({...c,zone:''},now));
});
test('midnight uses the selected office day, even at New Year',()=>{
 const at=new Date('2028-01-01T03:05:00Z');
 assert.deepEqual(PF.zones.map(z=>PF.today(z,at)),['2028-01-01','2028-01-01','2027-12-31','2027-12-31']);
 assert.deepEqual(['Fernando de Noronha','PF/RJ','Manaus/AM','Acre'].map(office=>PF.zoneDefault({office})),PF.zones);
 for(const z of PF.zones)assert.equal(PF.today(z,at),alerts.today(z,at));
});
test('full names must match, even for offices that share the same abbreviation',()=>{
 const scope={...c,unit:8401,office:'DELEMIG/DREX/SR/PF/RJ',service:93,serviceName:'Autorização de residência'};
 assert.ok(PF.officeMatches(scope,'delemig/drex/sr/pf/rj'));
 assert.ok(!PF.officeMatches(scope,'DELEMIG/DREX/SR/PF/SP'));
 assert.ok(!PF.officeMatches(c,scope.office));
 assert.ok(!PF.officeMatches(scope,'DELEMIG'));
 assert.ok(PF.serviceMatches(scope,'  AUTORIZACAO de  residencia '));
 assert.ok(!PF.serviceMatches(scope,'Autorização de residência temporária'));
 assert.ok(PF.serviceMatches(c,'Registro com base em publicação no Diário Oficial da União (DOU)'));
 assert.ok(!PF.serviceMatches(c,'Cancelar registro com base em publicação em DOU'));
 for(const raw of ['Selecione uma unidade','123','<b>PF</b>','https://servicos.pf.gov.br/agenda-web/','ABC\u202eDEF'])assert.equal(PF.label(raw),'');
});
test('authorize the detected operation and labels, including a manual name only when absent',()=>{
 const v={...c,doc:'xyz',city:'Brasília',state:'DF'};
 for(const patch of [{unit:1},{service:4},{change:false},{office:'Other'},{doc:'abc'},{state:'AC'},{city:'Porto Velho'}])
   assert.ok(!PF.sameView(v,{...v,...patch}));
 assert.ok(PF.sameView(v,{...v,key:'2028-01'}));
 assert.ok(!PF.authorized(c,{...v,serviceName:'Other'},true));
 assert.ok(!PF.authorized(c,{...v,serviceName:''}));
 assert.ok(PF.authorized(c,{...v,serviceName:''},true));
});
test('both parsers validate IDs, recognize nationwide calendars and ignore personal query parameters',()=>{
 const url='https://servicos.pf.gov.br/agenda-publico-rest/api/data-bloqueada/';
 for(const parser of [alerts,PF]){
   for(const pair of ['0/7','100/0','foo/9','100/9007199254740992','-5/1'])
     assert.equal(parser.resource(url+'mes-ano/1/2028/'+pair),undefined);
   assert.deepEqual(parser.resource(url+'mes-ano/11/2027/8546/53?ignored=query'),
     {key:'2027-11',kind:'month',unit:8546,service:53});
 }
 const daily=url+'horarios-dia/8546/53/2027-11-04';
 assert.equal(alerts.resource(daily),undefined);
 assert.deepEqual(PF.resource(daily),{key:'2027-11-04',kind:'date',unit:8546,service:53});
});
