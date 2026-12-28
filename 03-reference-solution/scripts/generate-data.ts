import {mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dir=new URL('../../02-input-assets/data/',import.meta.url)
mkdirSync(dir,{recursive:true})
const seed=20261228, initialTime='2026-12-28T10:00:00Z'
let state=seed
function jitter(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32-.5}
const capacity={warning:80,critical:95,downgradeBelow:90,recoverBelow:75}
const thresholds={cpu:{warning:75,critical:90,downgradeBelow:85,recoverBelow:70},memory:capacity,disk:capacity}
const config={rulesVersion:'2.0',initialTime,samplingMinutes:5,historyHours:24,windowsHours:[1,6,24],staleAfterMinutes:10,displayPrecision:1,thresholds}
const profiles:Record<string,number[]>={
 app:[6,8,32,256,32,47,34,35,42],backup:[2,8,32,8192,9,26,63,15,5],
 cache:[4,4,64,128,18,65,16,68,102],db:[4,16,128,2048,29,55,49,42,31],web:[8,4,16,128,19,29,24,24,89]}
const servers=Object.entries(profiles).flatMap(([type,[count,vcpu,memoryGiB,diskGiB]],g)=>
 Array.from({length:count},(_,i)=>({id:type+'-node-0'+(i+1),name:'Nimbus '+type.toUpperCase()+' '+(i+1),type,zone:'zone-'+'abc'[(i+g)%3],vcpu,memoryGiB,diskGiB,os:'NimbusOS 7'})))
const fields=['cpuUsage','memoryUsage','diskUsage','networkIn','networkOut']
const metrics=[],actions:{id:string,type:string,alertId:string,timestamp:string}[]=[]
type EventRow={id:string,serverId:string,kind:string,severity:string,status:string,startedAt:string,updatedAt:string,lastObservedAt:string,triggerValue:string|number,lastValue:string|number,recoveredAt:string|null,acknowledgments:object[],transitions:object[]}
const alerts:EventRow[]=[],active=new Map<string,EventRow>(),counts=new Map<string,number>()
function change(e:EventRow,timestamp:string,type:string){
 e.updatedAt=timestamp
 e.transitions.push({timestamp,type,severity:e.severity,status:e.status})
}
for(let i=0;i<288;i++){
 const timestamp=new Date(Date.parse(initialTime)-(287-i)*300000).toISOString().replace('.000','')
 for(const [n,{id:serverId,type}] of servers.entries()){
  const [,,,,c,m,d,a,b]=profiles[type]
  const h=(121+i)%288/12
  const load=type==='backup'?(h>=1&&h<4?1.6:.1):Math.max(.12,1-Math.abs(h-14)/11)
  const x=load+.08*(n%4)+jitter()*.08
  const v:(number|null)[]=[c+x*27+jitter()*6,m+x*7+jitter()*2,d+n%5+i/240,a*(.4+x*1.4),b*(.3+x*1.7)].map(y=>Math.round(y*10)/10)
  const between=(l:number,r:number)=>i>=l&&i<=r
  const offline=serverId==='web-node-08'&&i>=280||serverId==='app-node-02'&&between(106,110)
  if(serverId==='app-node-02'&&between(100,114))v[0]=[75,80,90,85,84,null,0,0,0,0,0,70,69,76,65][i-100]
  if(serverId==='web-node-03'&&i>=276){v[0]=79+i%4;v[4]=245+i%7}
  if(serverId==='cache-node-02'&&i>=262)v[1]=Math.min(97,74+i-262)
  if(serverId==='backup-node-02'&&between(182,210))v[2]=Math.min(96,74+i-182)
  if(serverId==='db-node-04'&&between(270,273))v[4]=null
  if(serverId==='app-node-06'&&i>=286)v[1]=null
  if(offline)v.fill(null)
  const connection=offline?'offline':'online'
  metrics.push({serverId,timestamp,connection,...Object.fromEntries(fields.map((k,j)=>[k,v[j]])),quality:Object.fromEntries(fields.map((k,j)=>[k,offline?'offline':v[j]===null?'missing':'valid']))})
  for(const [j,kind] of (['cpu','memory','disk','connection'] as const).entries()){
   const value=j===3?connection:v[j]
   if(value===null)continue
   const key=serverId+'_'+kind
   let e=active.get(key),level=''
   if(kind==='connection')level=offline?'critical':''
   else{
    const t=thresholds[kind],p=Number(value)
    if(p>=t.critical||e?.severity==='critical'&&p>=t.downgradeBelow)level='critical'
    else if(p>=t.warning||e&&p>=t.recoverBelow)level='warning'
   }
   if(!e){
    if(!level)continue
    counts.set(key,(counts.get(key)??0)+1)
    e={id:key+'_'+counts.get(key),serverId,kind,severity:level,status:'pending',startedAt:timestamp,updatedAt:timestamp,lastObservedAt:timestamp,triggerValue:value,lastValue:value,recoveredAt:null,acknowledgments:[],transitions:[]}
    alerts.push(e);active.set(key,e);change(e,timestamp,'created')
   }else{
    e.lastObservedAt=timestamp;e.lastValue=value
    if(!level){e.status='recovered';e.recoveredAt=timestamp;active.delete(key);change(e,timestamp,'recovered')}
    else if(level!==e.severity){
     e.severity=level
     if(level==='critical')e.status='pending'
     change(e,timestamp,level==='critical'?'upgraded':'downgraded')
    }
   }
  }
 }
 for(const e of active.values()){
  if(e.status!=='pending'||e.kind==='cpu'&&e.serverId.startsWith('web')||Date.parse(timestamp)-Date.parse(e.updatedAt)!==300000)continue
  actions.push({id:'ack_'+String(actions.length+1).padStart(4,'0'),type:'ack',alertId:e.id,timestamp})
  e.status='acknowledged';e.acknowledgments.push({timestamp,severity:e.severity});change(e,timestamp,'acknowledged')
 }
}
alerts.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
const scenarios=[{},{cpuUsage:80},{cpuUsage:95},{memoryUsage:97},{connection:'offline'},{cpuUsage:null},{connection:'online',cpuUsage:45,memoryUsage:55,diskUsage:50,networkIn:20,networkOut:10},{cpuUsage:150},{},{},{}].map((patch,i)=>{
 const operation=i===0||i===9?'reset':i===8?'failLoad':i===10?'advanceClock':'sample'
 return {id:'S'+String(i+1).padStart(2,'0'),label:'模拟 · '+'正常基线 CPU预警 CPU严重 内存异常 离线 CPU缺失 恢复 CPU非法 加载失败 重置 过期测试'.split(' ')[i],operation,advanceMinutes:i===10?15:operation==='sample'?5:0,targetServerId:operation==='sample'?'db-node-01':null,patch,requiresOnline:[1,2,3,5,7].includes(i)}
})
function save(name:string,data:unknown){
 const bytes=JSON.stringify(data)+'\n'
 writeFileSync(new URL(name,dir),bytes)
 return createHash('sha256').update(bytes).digest('hex')
}
const files=Object.fromEntries(Object.entries({servers,metrics,actions,alerts,config,scenarios}).map(([k,v])=>[k+'.json',save(k+'.json',v)]))
save('manifest.json',{schemaVersion:'2.0',datasetVersion:'2.0.0',rulesVersion:'2.0',seed,initialTime,generatorVersion:'1.0.0',runtimeVersion:process.version,files})
