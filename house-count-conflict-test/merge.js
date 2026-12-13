/* Three-way House Count merge. Pure functions; no browser or network dependencies. */
function eq(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function copy(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v))}
function mergeHouse(base,local,remote){
 const merged=copy(remote),conflicts=[];
 const bf=base?.floors||[],lf=local?.floors||[],rf=remote?.floors||[];
 if(bf.length!==lf.length||bf.length!==rf.length)return {merged:copy(local),conflicts:[{path:'structure',label:'Floor list changed',base:null,local:null,remote:null}]};
 function choose(path,label,b,l,r,set){
  if(eq(l,b))return;
  if(eq(r,b)||eq(l,r)){set(copy(l));return}
  conflicts.push({path,label,base:copy(b),local:copy(l),remote:copy(r)});
 }
 for(let fi=0;fi<lf.length;fi++){
  const brooms=bf[fi].rooms||[],lrooms=lf[fi].rooms||[],rrooms=rf[fi].rooms||[];
  if(brooms.length!==lrooms.length||brooms.length!==rrooms.length){conflicts.push({path:'floor/'+fi,label:'Room list changed',base:null,local:null,remote:null});continue}
  for(let ri=0;ri<lrooms.length;ri++){
   const b=brooms[ri],l=lrooms[ri],r=rrooms[ri],m=merged.floors[fi].rooms[ri],id=fi+'/'+ri;
   if(b.name!==l.name||b.name!==r.name){conflicts.push({path:'room/'+id,label:'Room name changed',base:b.name,local:l.name,remote:r.name});continue}
   m.counts??={};
   const types=new Set([...Object.keys(b.counts||{}),...Object.keys(l.counts||{}),...Object.keys(r.counts||{})]);
   for(const type of types){
    const before=Number(b.counts?.[type]||0),phone=Number(l.counts?.[type]||0),cloud=Number(r.counts?.[type]||0);
    choose('count/'+id+'/'+type,b.name+' / '+type,before,phone,cloud,value=>{m.counts[type]=value});
   }
   choose('done/'+id,b.name+' / completion',!!b.done,!!l.done,!!r.done,v=>{m.done=v});
   const localItemChange=!eq(l.counts||{},b.counts||{})||!eq(l.customDevices||[],b.customDevices||[]);
   const remoteItemChange=!eq(r.counts||{},b.counts||{})||!eq(r.customDevices||[],b.customDevices||[]);
   if((!b.done && r.done && localItemChange)||(!b.done && l.done && remoteItemChange)){
    conflicts.push({path:'completion-review/'+id,label:b.name+' / completion requires checking new counts',base:!!b.done,local:!!l.done,remote:!!r.done});
    m.done=false;
   }
   const bm=new Map((b.customDevices||[]).map(x=>[x.id,x])),lm=new Map((l.customDevices||[]).map(x=>[x.id,x])),rm=new Map((r.customDevices||[]).map(x=>[x.id,x]));
   const out=new Map([...rm].map(([key,v])=>[key,copy(v)]));
   const ids=new Set([...bm.keys(),...lm.keys(),...rm.keys()]);
   for(const deviceId of ids){
    choose('custom/'+id+'/'+deviceId,b.name+' / custom '+(lm.get(deviceId)?.name||rm.get(deviceId)?.name||deviceId),bm.get(deviceId),lm.get(deviceId),rm.get(deviceId),v=>{if(v===undefined)out.delete(deviceId);else out.set(deviceId,v)});
   }
   m.customDevices=[...out.values()];
   // Other room metadata (including floor-plan image/geometry) comes from the latest cloud copy.
  }
 }
 return {merged,conflicts};
}
function resolveConflict(merged,conflict,choice,numberValue){
 const out=copy(merged),parts=conflict.path.split('/');
 const value=choice==='cloud'?copy(conflict.remote):choice==='phone'?copy(conflict.local):numberValue;
 if(parts[0]==='count'){if(!Number.isInteger(value)||value<0)throw Error('Quantity must be a nonnegative integer');out.floors[+parts[1]].rooms[+parts[2]].counts[parts.slice(3).join('/')]=value}
 else if(parts[0]==='done'){out.floors[+parts[1]].rooms[+parts[2]].done=!!value}
 else if(parts[0]==='custom'){const room=out.floors[+parts[1]].rooms[+parts[2]],id=parts.slice(3).join('/');room.customDevices=(room.customDevices||[]).filter(x=>x.id!==id);if(value!==undefined)room.customDevices.push(copy(value))}
 else throw Error('Structural conflict requires human review');
 return out;
}


function compareLegacyHouse(phone,cloud){
 const merged=copy(cloud),conflicts=[];
 const pf=phone.floors||[],cf=cloud.floors||[];
 if(pf.length!==cf.length)return {merged,conflicts:[{path:'legacy',label:'Floor list differs; inspect manually',base:null,local:null,remote:null}]};
 for(let fi=0;fi<pf.length;fi++){
  const pr=pf[fi].rooms||[],cr=cf[fi].rooms||[];
  if(pr.length!==cr.length)return {merged,conflicts:[{path:'legacy',label:'Room list differs; inspect manually',base:null,local:null,remote:null}]};
  for(let ri=0;ri<pr.length;ri++){
   const a=pr[ri],b=cr[ri],id=fi+'/'+ri;
   if(a.name!==b.name)return {merged,conflicts:[{path:'legacy',label:'Room identity differs; inspect manually',base:null,local:null,remote:null}]};
   for(const type of new Set([...Object.keys(a.counts||{}),...Object.keys(b.counts||{})])){
    const av=Number(a.counts?.[type]||0),bv=Number(b.counts?.[type]||0);
    if(av!==bv)conflicts.push({path:'count/'+id+'/'+type,label:a.name+' / '+type,base:null,local:av,remote:bv});
   }
   if(!!a.done!==!!b.done)conflicts.push({path:'done/'+id,label:a.name+' / completion',base:null,local:!!a.done,remote:!!b.done});
   const am=new Map((a.customDevices||[]).map(x=>[x.id,x])),bm=new Map((b.customDevices||[]).map(x=>[x.id,x]));
   for(const key of new Set([...am.keys(),...bm.keys()])){
    if(!eq(am.get(key),bm.get(key)))conflicts.push({path:'custom/'+id+'/'+key,label:a.name+' / custom '+(am.get(key)?.name||bm.get(key)?.name||key),base:null,local:copy(am.get(key)),remote:copy(bm.get(key))});
   }
  }
 }
 return {merged,conflicts};
}
