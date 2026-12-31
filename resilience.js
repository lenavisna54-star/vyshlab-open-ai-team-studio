/* VYSH LAB — deterministic workflow fault injection, no execution or AI calls. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.TeamResilience=factory(root.TeamCore)})(globalThis,function(C){
'use strict';
const VERSION=2, MAX_FAULTS=8;
function check(p){if(C.validate(p).errors.length||!p.steps.length)throw new Error('A valid workflow with steps is required.')}
function terminals(p){const used=new Set(p.steps.flatMap(s=>s.dependsOn));return p.steps.filter(s=>!used.has(s.id)).map(s=>s.id)}
function scenarios(p){return [
 ...p.agents.filter(a=>p.steps.some(s=>s.agentId===a.id||s.backupAgentId===a.id)).map(a=>({type:'agent',id:a.id})),
 ...C.CAPABILITIES.filter(c=>p.steps.some(s=>s.requires.includes(c))).map(c=>({type:'capability',id:c})),
 ...p.steps.map(s=>({type:'step',id:s.id})),
 ...p.steps.filter(s=>s.approval).map(s=>({type:'approval',id:s.id}))
]}
function normalizeFaults(fault){
 const items=Array.isArray(fault)?fault:[fault];
 if(items.length>MAX_FAULTS)throw new Error('Too many simultaneous faults');
 const seen=new Set(), out=[];
 for(const f of items){
  if(!f||typeof f!=='object'||typeof f.id!=='string'||!['none','agent','capability','step','approval'].includes(f.type))throw new Error('Invalid fault');
  if(f.type==='none'){if(f.id!==''||items.length!==1)throw new Error('Invalid no-fault scenario');continue}
  if(!f.id||f.id.length>120)throw new Error('Invalid fault identifier');
  const key=JSON.stringify([f.type,f.id]);if(seen.has(key))throw new Error('Duplicate fault');seen.add(key);out.push({type:f.type,id:f.id});
 }
 return out;
}
function faultExists(p,f){return f.type==='agent'?p.agents.some(a=>a.id===f.id):f.type==='capability'?C.CAPABILITIES.includes(f.id):f.type==='step'?p.steps.some(s=>s.id===f.id):f.type==='approval'?p.steps.some(s=>s.id===f.id&&s.approval):false}
function run(p,fault={type:'none',id:''},options={}){
 if(!options.internal)check(p);
 const faults=normalizeFaults(fault);if(faults.some(f=>!faultExists(p,f)))throw new Error('Unknown fault');const has=(type,id)=>faults.some(f=>f.type===type&&f.id===id);
 const targetIds=options.targets??terminals(p), agents=new Map(p.agents.map(a=>[a.id,a])), results=new Map(), backup=options.backup===true;
 if(!targetIds.length||targetIds.some(id=>!p.steps.some(s=>s.id===id)))throw new Error('Invalid goal steps');
 const reasons=(s,id)=>{const a=agents.get(id);if(!a)return ['missingAgent'];const r=[];if(has('agent',id))r.push('agentUnavailable');for(const c of s.requires){if(has('capability',c))r.push('capabilityUnavailable:'+c);else if(a.deny.includes(c)||!a.allow.includes(c))r.push('capabilityNotGranted:'+c)}return r};
 for(const s of C.topological(p.steps)){
  const unavailable=s.dependsOn.filter(id=>results.get(id).status!=='completed');
  let result={stepId:s.id,status:'completed',executor:s.agentId,reasons:[],blockedBy:[],roots:[],backupUsed:false};
  if(unavailable.length){result.status='blocked';result.blockedBy=unavailable;result.roots=[...new Set(unavailable.flatMap(id=>results.get(id).roots))]}
  else if(has('step',s.id)){result.status='failed';result.reasons=['stepFailed']}
  else{
   result.reasons=reasons(s,s.agentId);
   if(result.reasons.length&&backup&&s.backupAgentId){const alternatives=reasons(s,s.backupAgentId);if(!alternatives.length){result.executor=s.backupAgentId;result.backupUsed=true;result.reasons=[]}else result.reasons.push(...alternatives.map(r=>'backup:'+r))}
   if(result.reasons.length)result.status='failed';
   else if(has('approval',s.id)){result.status='rejected';result.reasons=['approvalRejected']}
  }
  if(['failed','rejected'].includes(result.status))result.roots=[s.id];
  results.set(s.id,result);
 }
 const rows=[...results.values()],completed=rows.filter(x=>x.status==='completed').length, reached=targetIds.filter(id=>results.get(id).status==='completed');
 return {fault,faults,backup,targetIds:[...targetIds],reached,goalReached:reached.length===targetIds.length,completed,total:rows.length,rows};
}
function suite(p,targets=terminals(p)){
 check(p);const baseline=run(p,undefined,{targets,internal:true}), repairedBaseline=run(p,undefined,{targets,backup:true,internal:true});
 const cases=scenarios(p).map(fault=>({fault,baseline:run(p,fault,{targets,internal:true}),recovery:run(p,fault,{targets,backup:true,internal:true})}));
 const count=k=>cases.filter(c=>c[k].goalReached).length;
 return {format:'vysh-resilience-report',version:VERSION,targets,baseline,repairedBaseline,cases,passed:count('baseline'),recovered:count('recovery'),total:cases.length,assumptions:['deterministic-dependencies','explicit-capability-grants','non-rejected-approvals-assumed-granted','one-fault-per-case','designated-backup-only','no-execution-or-output-quality-check']};
}
return {VERSION,MAX_FAULTS,normalizeFaults,faultExists,terminals,scenarios,run,suite};
});
