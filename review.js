/* Deterministic structural change review. No inference about free-text meaning. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./contracts.js'));else root.TeamReview=factory(root.TeamCore,root.TeamContracts)})(globalThis,function(C,K){
'use strict';
const FORMAT='vysh-team-change-review',VERSION=1;
const sorted=x=>[...new Set(x)].sort();
const difference=(a,b)=>sorted(a.filter(x=>!b.includes(x)));
const map=(xs)=>new Map(xs.map(x=>[x.id,x]));
const ids=(a,b)=>sorted([...a.keys(),...b.keys()]);
function review(suite,candidate){
 const parsed=K.parse(suite),before=parsed.reference?.project;
 if(!before)throw new Error('Pin a reference architecture before reviewing changes.');
 if(C.validate(candidate).errors.length||!candidate.steps.length)throw new Error('Candidate workflow is invalid.');
 const A=map(before.agents),B=map(candidate.agents),S=map(before.steps),T=map(candidate.steps),changes=[];
 const graphs=[before,candidate];
 function downstream(start){const seen=new Set(start),queue=[...seen];for(let i=0;i<queue.length;i++){const x=queue[i];for(const p of graphs)for(const s of p.steps)if(s.dependsOn.includes(x)&&!seen.has(s.id)){seen.add(s.id);queue.push(s.id)}}return sorted([...seen]);}
 function affected(kind,id){if(kind==='project')return sorted([...S.keys(),...T.keys()]);if(kind==='step')return downstream([id]);const directly=graphs.flatMap(g=>g.steps.filter(s=>s.agentId===id||s.backupAgentId===id).map(s=>s.id));return downstream(directly);}
 // Only structured identifiers/capability names in details; never embed free-text prompts.
 function add(kind,id,code,attention,details={}){changes.push({kind,id,code,attention,details,affectedSteps:affected(kind,id)});}
 function setDiff(kind,id,oldList,newList,added,removed,addedAttention,removedAttention){const plus=difference(newList,oldList),minus=difference(oldList,newList);if(plus.length)add(kind,id,added,addedAttention,{values:plus});if(minus.length)add(kind,id,removed,removedAttention,{values:minus});}
 const projectFields=['name','goal'].filter(k=>before[k]!==candidate[k]);if(projectFields.length)add('project','project','projectTextChanged','review',{fields:projectFields});
 for(const id of ids(A,B)){
  const a=A.get(id),b=B.get(id);
  if(!a){add('agent',id,'agentAdded','review');if(b.allow.length)add('agent',id,'permissionsGranted','review',{values:sorted(b.allow)});continue;}
  if(!b){add('agent',id,'agentRemoved','review');continue;}
  if(a.managerId!==b.managerId)add('agent',id,a.managerId&&!b.managerId?'managerRemoved':'managerChanged','review',{before:a.managerId,after:b.managerId});
  setDiff('agent',id,a.allow,b.allow,'permissionsGranted','permissionsRevoked','review','note');
  setDiff('agent',id,a.deny,b.deny,'denialsAdded','denialsRemoved','note','review');
  const fields=['name','role','mission','inputs','outputs','rules'].filter(k=>a[k]!==b[k]);if(fields.length)add('agent',id,'agentTextChanged','review',{fields});
 }
 for(const id of ids(S,T)){
  const a=S.get(id),b=T.get(id);
  if(!a){add('step',id,'stepAdded','review');if(!b.approval&&b.requires.some(c=>['communication','personalData'].includes(c)))add('step',id,'sensitiveStepWithoutApproval','review',{values:sorted(b.requires.filter(c=>['communication','personalData'].includes(c)))});continue;}
  if(!b){add('step',id,'stepRemoved','review');if(a.approval)add('step',id,'approvalRemoved','review');continue;}
  if(a.approval!==b.approval)add('step',id,b.approval?'approvalAdded':'approvalRemoved',b.approval?'note':'review');
  if(a.agentId!==b.agentId)add('step',id,'assignmentChanged','review',{before:a.agentId,after:b.agentId});
  if(a.backupAgentId!==b.backupAgentId)add('step',id,!b.backupAgentId?'backupRemoved':!a.backupAgentId?'backupAdded':'backupChanged',b.backupAgentId&&!a.backupAgentId?'note':'review',{before:a.backupAgentId,after:b.backupAgentId});
  setDiff('step',id,a.dependsOn,b.dependsOn,'dependenciesAdded','dependenciesRemoved','review','review');
  setDiff('step',id,a.requires,b.requires,'requirementsAdded','requirementsRemoved','review','review');
  const newSensitive=difference(b.requires,a.requires).filter(c=>['communication','personalData'].includes(c));if(!b.approval&&newSensitive.length)add('step',id,'sensitiveStepWithoutApproval','review',{values:newSensitive});
  const fields=['title','instruction'].filter(k=>a[k]!==b[k]);if(fields.length)add('step',id,'stepTextChanged','review',{fields});
 }
 const reached=sorted(changes.flatMap(c=>c.affectedSteps));
 const reachedSet=new Set(reached),changedAgents=new Set(changes.filter(c=>c.kind==='agent').map(c=>c.id)),changedSteps=new Set(changes.filter(c=>c.kind==='step').map(c=>c.id));
 const compared=K.compare(parsed,candidate);
 const contracts=compared.cases.map(c=>({id:c.case.id,current:c.current.status,before:c.before?.status??null,change:c.change,
  potentiallyAffected:c.case.assertions.some(a=>reachedSet.has(a.stepId))||c.case.faults.some(f=>f.type==='agent'?changedAgents.has(f.id):['step','approval'].includes(f.type)?changedSteps.has(f.id):f.type==='capability'&&changes.some(c=>['permissionsGranted','permissionsRevoked','denialsAdded','denialsRemoved','requirementsAdded','requirementsRemoved'].includes(c.code)&&c.details.values?.includes(f.id)))}));
 const flagged=changes.filter(c=>c.attention==='review').length;
 const contractIssues=compared.summary.failed+compared.summary.incompatible+compared.summary.uncomparable;
 return {format:FORMAT,version:VERSION,summary:{changes:changes.length,reviewFlags:flagged,affectedSteps:reached.length,contracts:contracts.length,potentiallyAffectedContracts:contracts.filter(c=>c.potentiallyAffected).length,passing:compared.summary.passed,regressions:compared.summary.regressions,failed:compared.summary.failed,incompatible:compared.summary.incompatible,uncomparable:compared.summary.uncomparable},
  status:flagged||contractIssues?'reviewRequired':!contracts.length?'untested':changes.length?'changesDetected':'noChangesDetected',changes,affectedSteps:reached,contracts};
}
return {FORMAT,VERSION,review};
});
