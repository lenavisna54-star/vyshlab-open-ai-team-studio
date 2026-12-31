/* VYSH LAB — deterministic workflow fault injection, no execution or AI calls. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.TeamResilience=factory(root.TeamCore)})(globalThis,function(C){
'use strict';
const VERSION=1;
function check(p){if(C.validate(p).errors.length||!p.steps.length)throw new Error('A valid workflow with steps is required.')}
function terminals(p){const used=new Set(p.steps.flatMap(s=>s.dependsOn));return p.steps.filter(s=>!used.has(s.id)).map(s=>s.id)}
function scenarios(p){return [
 ...p.agents.filter(a=>p.steps.some(s=>s.agentId===a.id||s.backupAgentId===a.id)).map(a=>({type:'agent',id:a.id})),
 ...C.CAPABILITIES.filter(c=>p.steps.some(s=>s.requires.includes(c))).map(c=>({type:'capability',id:c})),
 ...p.steps.map(s=>({type:'step',id:s.id})),
 ...p.steps.filter(s=>s.approval).map(s=>({type:'approval',id:s.id}))
]}
function run(p,fault={type:'none',id:''},options={}){
 if(!options.internal)check(p);
 if(fault.type!=='none'&&!scenarios(p).some(f=>f.type===fault.type&&f.id===fault.id))throw new Error('Unknown fault');
 const targetIds=options.targets??terminals(p), agents=new Map(p.agents.map(a=>[a.id,a])), results=new Map(), backup=options.backup===true;
 if(!targetIds.length||targetIds.some(id=>!p.steps.some(s=>s.id===id)))throw new Error('Invalid goal steps');
 const reasons=(s,id)=>{const a=agents.get(id);if(!a)return ['missingAgent'];const r=[];if(fault.type==='agent'&&fault.id===id)r.push('agentUnavailable');for(const c of s.requires){if(fault.type==='capability'&&fault.id===c)r.push('capabilityUnavailable:'+c);else if(a.deny.includes(c)||!a.allow.includes(c))r.push('capabilityNotGranted:'+c)}return r};
 for(const s of C.topological(p.steps)){
  const unavailable=s.dependsOn.filter(id=>results.get(id).status!=='completed');
  let result={stepId:s.id,status:'completed',executor:s.agentId,reasons:[],blockedBy:[],roots:[],backupUsed:false};
  if(unavailable.length){result.status='blocked';result.blockedBy=unavailable;result.roots=[...new Set(unavailable.flatMap(id=>results.get(id).roots))]}
  else if(fault.type==='step'&&fault.id===s.id){result.status='failed';result.reasons=['stepFailed']}
  else{
   result.reasons=reasons(s,s.agentId);
   if(result.reasons.length&&backup&&s.backupAgentId){const alternatives=reasons(s,s.backupAgentId);if(!alternatives.length){result.executor=s.backupAgentId;result.backupUsed=true;result.reasons=[]}else result.reasons.push(...alternatives.map(r=>'backup:'+r))}
   if(result.reasons.length)result.status='failed';
   else if(fault.type==='approval'&&fault.id===s.id){result.status='rejected';result.reasons=['approvalRejected']}
  }
  if(['failed','rejected'].includes(result.status))result.roots=[s.id];
  results.set(s.id,result);
 }
 const rows=[...results.values()],completed=rows.filter(x=>x.status==='completed').length, reached=targetIds.filter(id=>results.get(id).status==='completed');
 return {fault,backup,targetIds:[...targetIds],reached,goalReached:reached.length===targetIds.length,completed,total:rows.length,rows};
}
function suite(p,targets=terminals(p)){
 check(p);const baseline=run(p,undefined,{targets,internal:true}), repairedBaseline=run(p,undefined,{targets,backup:true,internal:true});
 const cases=scenarios(p).map(fault=>({fault,baseline:run(p,fault,{targets,internal:true}),recovery:run(p,fault,{targets,backup:true,internal:true})}));
 const count=k=>cases.filter(c=>c[k].goalReached).length;
 return {format:'vysh-resilience-report',version:VERSION,targets,baseline,repairedBaseline,cases,passed:count('baseline'),recovered:count('recovery'),total:cases.length,assumptions:['deterministic-dependencies','explicit-capability-grants','non-rejected-approvals-assumed-granted','one-fault-per-case','designated-backup-only','no-execution-or-output-quality-check']};
}
return {VERSION,terminals,scenarios,run,suite};
});
