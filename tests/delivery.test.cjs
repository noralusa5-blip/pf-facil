'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const source=name=>fs.readFileSync(path.join(__dirname,'..','extension',name),'utf8');

// Execute the production worker against in-memory Chrome APIs. No browser,
// local profile, network requests, real credentials, or live dates are used.
async function sandbox({phone='ntfy',hasAlarm=false}={}){
  const calls={desktop:0,phone:0,alarms:0,tabs:[]};
  const channel={ntfy:{type:'ntfy',key:'pfe-'+'0'.repeat(32)},bark:{type:'bark',key:'offline-example'}};
  const fresh=id=>({id,state:'watch',tab:7,lang:'pt',seen:{},count:0,tried:[],
    c:{unit:124,mode:'alert',start:'2030-01-01',end:'2030-01-31',days:[0,1,2,3,4,5,6]}});
  const data={job:fresh('first'),phone:channel[phone]};
  const local={
    async setAccessLevel(){},
    async get(key){return structuredClone({[key]:data[key]})},
    async set(values){Object.assign(data,structuredClone(values))},
    async remove(key){for(const k of [key].flat())delete data[k]}
  };
  const event={addListener(){}};
  let guard=hasAlarm?{periodInMinutes:1,scheduledTime:999}:undefined;
  const response={desktop:true,mobile:async()=>true};
  const chrome={
    storage:{local,session:{async get(){return {run:data.job.id}}}},
    alarms:{onAlarm:event,async get(){return guard},async clear(){guard=undefined},
      async create(name,opts){assert.equal(name,'guard');calls.alarms++;guard=opts}},
    power:{releaseKeepAwake(){}},
    action:{async setBadgeText(){},async setBadgeBackgroundColor(){}},
    tabs:{onRemoved:event,onUpdated:event,onReplaced:{addListener(fn){this.fire=fn}},
      async sendMessage(tab,m){calls.tabs.push(m.op)}},
    runtime:{onMessage:event,onStartup:event},
    notifications:{onClicked:event,async create(){calls.desktop++;if(!response.desktop)throw Error('disabled');return 'agenda'}}
  };
  const ctx=vm.createContext({chrome,AbortSignal,URL,crypto:{randomUUID},importScripts(){},
    fetch:async url=>{
      calls.phone++;
      const ok=await response.mobile();
      return {ok,json:async()=>url.endsWith('/push')?{code:200}:{id:'stub'}};
    }});
  vm.runInContext(source('scope.js'),ctx);
  vm.runInContext(source('policy.js')+'\nPF.eligible=()=>true;',ctx);
  vm.runInContext(source('messages.js'),ctx);
  vm.runInContext(source('worker.js'),ctx);
  const enqueue=vm.runInContext('queue',ctx);
  const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));await enqueue(async()=>{})};
  await settle();
  async function round(dates=['2030-01-08']){
    const j=data.job;
    j.state='scan';j.turn=randomUUID();
    await enqueue(()=>ctx.finish(structuredClone(j),{state:'watch',note:dates.length?'found':'empty',key:'2030-01',dates}));
    await settle();
  }
  return {calls,ctx,fresh,response,round,settle,data,enqueue};
}

for(const phone of ['ntfy','bark'])test(phone+' failure retries only mobile on the next matching observation',async()=>{
  const {data,calls,round,response}=await sandbox({phone});
  response.mobile=async()=>false;
  await round();
  assert.equal(data.delivery.phone,false);
  response.mobile=async()=>true;
  await round();
  assert.equal(data.delivery.phone,true);
  await round();
  assert.equal(calls.phone,2);
  assert.equal(calls.desktop,1);
  assert.equal(data.job.count,3);
  assert.deepEqual(calls.tabs,[]);
  await round([]);
  await round();
  assert.equal(calls.phone,3);
  assert.equal(calls.desktop,2);
});
test('desktop-only retries a rejected desktop notification, then deduplicates',async()=>{
  const {data,calls,round,response}=await sandbox({phone:null});
  response.desktop=false;
  await round();
  assert.equal(data.delivery.desktop,false);
  response.desktop=true;
  await round();await round();
  assert.equal(data.delivery.desktop,true);
  assert.equal(data.delivery.phone,null);
  assert.equal(calls.desktop,2);
  assert.equal(calls.phone,0);
});
test('desktop retries do not resend a successful phone alert',async()=>{
  const {calls,round,response}=await sandbox();
  response.desktop=false;
  await round();response.desktop=true;
  await round();await round();
  assert.equal(calls.phone,1);
  assert.equal(calls.desktop,2);
});
test('delayed delivery cannot overwrite a newer task',async()=>{
  const {data,round,response,settle,fresh}=await sandbox();
  let release;
  response.mobile=()=>new Promise(resolve=>{release=resolve});
  await round();
  data.job=fresh('second');
  response.mobile=async()=>true;
  await round(['2030-01-09']);
  const newer=structuredClone(data);
  release(false);await settle();
  assert.deepEqual(data,newer);
});
test('error after submitting only reports uncertainty and never clicks again',async()=>{
  const {ctx,calls,data,enqueue,settle,response}=await sandbox();
  response.mobile=async()=>false;
  Object.assign(data.job,{state:'commit',turn:'one'});
  const old=structuredClone(data.job);
  await enqueue(()=>ctx.finish(old,null));await settle();
  await enqueue(()=>ctx.finish(old,null));await enqueue(ctx.pulse);await settle();
  assert.equal(data.job.state,'uncertain');
  assert.deepEqual(calls.tabs,['halt']);
  assert.equal(calls.phone,1);
});
test('restoring the worker keeps an existing guard schedule and recreates a missing one once',async()=>{
  for(const hasAlarm of [true,false]){
    const {ctx,calls,data}=await sandbox({hasAlarm});
    await ctx.arm(data.job);await ctx.arm(data.job);
    assert.equal(calls.alarms,hasAlarm?0:1);
  }
});
test('replacing the watched tab invalidates only its own job and never transfers authorization',async()=>{
  for(const [from,to] of [['watch','paused'],['scan','paused'],['reserve','held'],['commit','uncertain']]){
    const {ctx,data,settle,calls}=await sandbox();
    data.job.state=from;
    ctx.chrome.tabs.onReplaced.fire(13,12);
    await settle();
    assert.equal(data.job.state,from);
    ctx.chrome.tabs.onReplaced.fire(9,7);
    await settle();
    assert.equal(data.job.state,to);
    assert.equal(data.job.reason,'closed');
    assert.equal(data.job.tab,7);
    assert.equal(await ctx.chrome.alarms.get('guard'),undefined);
    assert.deepEqual(calls.tabs,['halt']);
    assert.equal(data.delivery.event,['held','uncertain'].includes(to)?to:'closed');
  }
});
