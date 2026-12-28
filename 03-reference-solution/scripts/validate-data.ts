import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=new URL('../../02-input-assets/data/',import.meta.url)
const read=(f:string)=>readFileSync(new URL(f,root))
function parse(f:string,b:Buffer){
 try{
  const s=new TextDecoder('utf8',{fatal:true}).decode(b),v=JSON.parse(s)
  assert(b.equals(Buffer.from(JSON.stringify(v)+'\n')))
  return v
 }catch{throw Error(f+' invalid JSON, encoding or serialization')}
}
function same(x:unknown,y:unknown,path:string){
 if(y!==null&&typeof y==='object'){
  assert(x!==null&&typeof x==='object'&&Array.isArray(x)===Array.isArray(y),path+' wrong structure')
  assert.deepEqual(Object.keys(x).sort(),Object.keys(y).sort(),path+' missing/extra keys or length')
  for(const [k,v] of Object.entries(y))same((x as Record<string,unknown>)[k],v,path+'.'+k)
 }else assert.equal(x,y,path+' expected '+y+' got '+x)
}
const T='2026-12-28T10:00:00Z',target='db-node-01'
const manifest=parse('manifest.json',read('manifest.json'))
const raw=new Map<string,Buffer>(),files:Record<string,string>={}
for(const name of ['config','servers','metrics','actions','alerts','scenarios']){
 const f=name+'.json',b=read(f)
 files[f]=createHash('sha256').update(b).digest('hex')
 raw.set(name,b)
}
same(manifest,{schemaVersion:'2.0',datasetVersion:'2.0.0',rulesVersion:'2.0',seed:20261228,initialTime:T,generatorVersion:'1.0.0',runtimeVersion:'v24.15.0',files},'manifest.json SHA-256/version')
const {config,servers,metrics,actions,alerts,scenarios}=Object.fromEntries([...raw].map(([k,b])=>[k,parse(k+'.json',b)]))
const cap={warning:80,critical:95,downgradeBelow:90,recoverBelow:75}
same(config,{rulesVersion:'2.0',initialTime:T,samplingMinutes:5,historyHours:24,windowsHours:[1,6,24],staleAfterMinutes:10,displayPrecision:1,thresholds:{cpu:{warning:75,critical:90,downgradeBelow:85,recoverBelow:70},memory:cap,disk:cap}},'config.json')
for(const [k,v,n] of [['servers',servers,24],['metrics',metrics,6912],['actions',actions,actions?.length],['alerts',alerts,alerts?.length],['scenarios',scenarios,11]])
 assert(Array.isArray(v)&&v.length===n&&n>0,k+'.json array/count')
function keys(r:object,list:string,p:string){
 assert(r&&typeof r==='object'&&!Array.isArray(r),p+' object required')
 assert.deepEqual(Object.keys(r).sort(),list.split(' ').sort(),p+' missing/extra fields')
}
const id=(s:unknown)=>typeof s==='string'&&/^[a-zA-Z0-9_-]+$/.test(s)
const nonempty=(s:unknown)=>typeof s==='string'&&s.trim().length>0
const names=new Set(),zones=new Set(),types:Record<string,number>={}
for(const [i,s] of servers.entries()){
 const p='servers.json '+i
 keys(s,'id name type zone vcpu memoryGiB diskGiB os',p)
 assert(id(s.id)&&(!i||servers[i-1].id<s.id),p+' id invalid/duplicate/order')
 assert(nonempty(s.name)&&!names.has(s.name),p+' name invalid/duplicate');names.add(s.name)
 assert(nonempty(s.os),p+' os')
 assert(['zone-a','zone-b','zone-c'].includes(s.zone),p+' zone');zones.add(s.zone)
 assert(['web','app','db','cache','backup'].includes(s.type),p+' type')
 types[s.type]=(types[s.type]??0)+1
 for(const k of ['vcpu','memoryGiB','diskGiB'])assert(Number.isFinite(s[k])&&s[k]>0&&(k!=='vcpu'||Number.isInteger(s[k])),p+' invalid '+k)
}
same(types,{web:8,app:6,db:4,cache:4,backup:2},'servers.json type counts')
assert(zones.size===3&&servers.some((s:{id:string})=>s.id===target),'servers.json zones/target')
const fields='cpuUsage memoryUsage diskUsage networkIn networkOut'
let missing=false,offline=false
for(const [i,r] of metrics.entries()){
 const p='metrics.json '+i
 keys(r,'serverId timestamp connection quality '+fields,p)
 same(r.serverId,servers[i%24].id,p+'.serverId')
 same(r.timestamp,new Date(Date.parse(T)-(287-Math.floor(i/24))*300000).toISOString().slice(0,19)+'Z',p+'.timestamp')
 assert(['online','offline'].includes(r.connection),p+' connection')
 keys(r.quality,fields,p+'.quality')
 for(const k of fields.split(' ')){
  const x=r[k]
  assert(x===null||Number.isFinite(x)&&x>=0&&(k.startsWith('network')||x<=100),p+' range '+k)
  if(r.connection==='offline'){offline=true;same(x,null,p+'.'+k)}
  else if(x===null)missing=true
  same(r.quality[k],r.connection==='offline'?'offline':x===null?'missing':'valid',p+'.quality.'+k)
  if(r.serverId===target&&r.timestamp===T)assert(x!==null,p+' target missing '+k)
 }
}
assert(missing&&offline,'metrics.json missing/offline coverage')
const patches=[{},{cpuUsage:80},{cpuUsage:95},{memoryUsage:97},{connection:'offline'},{cpuUsage:null},{cpuUsage:45,memoryUsage:55,diskUsage:50,networkIn:20,networkOut:10,connection:'online'},{cpuUsage:150},{},{},{}]
for(const [i,s] of scenarios.entries()){
 const op='reset sample sample sample sample sample sample sample failLoad reset advanceClock'.split(' ')[i]
 assert(nonempty(s?.label),'scenarios.json label '+i)
 same(s,{id:'S'+('0'+(i+1)).slice(-2),label:s.label,operation:op,advanceMinutes:[0,5,5,5,5,5,5,5,0,0,15][i],targetServerId:op==='sample'?target:null,patch:patches[i],requiresOnline:[2,3,4,6,8].includes(i+1)},'scenarios.json '+i)
}
const seen=new Set(),unused=new Set<string>()
let prev=''
for(const [i,a] of actions.entries()){
 const p='actions.json '+i
 keys(a,'id type alertId timestamp',p)
 assert(id(a.id)&&!seen.has(a.id),p+' id invalid/duplicate');seen.add(a.id);unused.add(a.id)
 assert(a.type==='ack'&&id(a.alertId),p+' type/alertId')
 const t=a.timestamp
 assert(typeof t==='string'&&t>metrics[0].timestamp&&t<=T&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t.slice(0,-1)+'.000Z'&&t.endsWith('Z'),p+' timestamp invalid')
 assert(prev<t+a.id,p+' timestamp/id order');prev=t+a.id
}
// Replay each key independently, attaching actions between consecutive observations.
type Ack={timestamp:string,severity:string}
type Step=Ack&{type:string,status:string}
const result=[]
for(const {id:serverId} of servers){
 const rows=metrics.filter((r:{serverId:string})=>r.serverId===serverId)
 for(const kind of ['connection','cpu','memory','disk']){
  let serial=0
  function start(t:string,value:number|string,severity:string){
   return {id:[serverId,kind,++serial].join('_'),serverId,kind,severity,status:'pending',startedAt:t,updatedAt:t,lastObservedAt:t,triggerValue:value,lastValue:value,recoveredAt:null as string|null,acknowledgments:[] as Ack[],transitions:[] as Step[]}
  }
  let event:ReturnType<typeof start>|undefined
  function record(e:ReturnType<typeof start>,timestamp:string,type:string){
   e.updatedAt=timestamp;e.transitions.push({timestamp,type,status:e.status,severity:e.severity})
  }
  for(const [i,r] of rows.entries()){
   const t=r.timestamp,x=kind==='connection'?r.connection:r[kind+'Usage']
   if(x!==null){
    const delta=kind==='cpu'?0:5
    const level=kind==='connection'?(x==='online'?0:2):
      x-delta<(event?70:75)?0:x-delta>=(event?.severity==='critical'?85:90)?2:1
    const severity=level===2?'critical':'warning'
    if(!event&&level){
     event=start(t,x,severity);result.push(event);record(event,t,'created')
    }else if(event){
     event.lastValue=x;event.lastObservedAt=t
     if(!level){
      event.status='recovered';event.recoveredAt=t;record(event,t,'recovered');event=undefined
     }else if(event.severity!==severity){
      event.severity=severity
      if(level===2)event.status='pending'
      record(event,t,level===2?'upgraded':'downgraded')
     }
    }
   }
   if(event)for(const a of actions){
    if(a.alertId!==event.id||a.timestamp<t||rows[i+1]&&a.timestamp>=rows[i+1].timestamp)continue
    assert(event.status==='pending'&&unused.delete(a.id),'actions.json '+a.id+' duplicate ack')
    event.status='acknowledged';event.acknowledgments.push({timestamp:a.timestamp,severity:event.severity})
    record(event,a.timestamp,'acknowledged')
   }
  }
  assert(serverId!==target||!event,'metrics.json target active '+kind)
 }
}
assert(!unused.size,'actions.json alertId inactive/unknown for '+[...unused])
result.sort((a,b)=>a.id===b.id?0:a.id<b.id?-1:1)
same(alerts,result,'alerts.json replay')
for(const k of ['warning','critical','acknowledged','recovered','pending'])
 assert(result.some(e=>e.status===k||e.severity===k&&e.status!=='recovered'),'alerts.json missing case '+k)
console.log('PASS: byte hashes, contracts, 24 servers, 6912 samples, actions, full alert replay, S01-S11')
