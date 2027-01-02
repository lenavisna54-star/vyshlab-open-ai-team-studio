/* Contract-gap auditor: rule-based hypotheses, never derived from observed outcomes. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./resilience.js'),require('./contracts.js'));else root.TeamAudit=factory(root.TeamCore,root.TeamResilience,root.TeamContracts)})(globalThis,function(C,R,K){
'use strict';
const VERSION=1,FORMAT='vysh-team-audit';
const sort=(xs)=>[...xs].sort((a,b)=>a<b?-1:a>b?1:0);
function faultKey(faults){return JSON.stringify(sort(faults.map(f=>JSON.stringify([f.type,f.id]))))}
function assertionKey(faults,stepId){return JSON.stringify([faultKey(faults),stepId])}
function audit(p,rawSuite){
 const suite=K.parse(rawSuite);if(C.validate(p).errors.length||!p.steps.length)throw new Error('A valid workflow is required.');
 const agents=new Map(p.agents.map(a=>[a.id,a])),steps=new Map(p.steps.map(s=>[s.id,s])),goals=sort(R.terminals(p)),warnings=[],proposals=[],seen=new Set();
 const assertions=new Map();for(const c of suite.cases)for(const a of c.assertions){const key=assertionKey(c.faults,a.stepId);if(!assertions.has(key))assertions.set(key,[]);assertions.get(key).push({expect:a.expect,contractId:c.id})}
 const next=new Map(p.steps.map(s=>[s.id,[]]));for(const s of p.steps)for(const id of s.dependsOn)next.get(id).push(s.id);
 function firstDownstreamGoal(id){const visited=new Set([id]),queue=[id];for(let i=0;i<queue.length;i++)for(const dest of next.get(queue[i]))if(!visited.has(dest)){visited.add(dest);queue.push(dest)}return goals.find(g=>g!==id&&visited.has(g));}
 function proposal(rule,stepId,expect,faults){const key=assertionKey(faults,stepId),signature=JSON.stringify([key,expect]);if(seen.has(signature))return;seen.add(signature);const existing=assertions.get(key)||[];const incompatible=existing.filter(a=>(a.expect==='complete')!==(expect==='complete')),equivalent=existing.filter(a=>a.expect===expect);const state=incompatible.length?'conflict':equivalent.length?'covered':'missing';proposals.push({id:signature,rule,stepId,expect,faults:R.normalizeFaults(faults),state,relatedContracts:sort([...new Set((state==='conflict'?incompatible:equivalent).map(a=>a.contractId))])});}
 const sortedSteps=sort([...steps.keys()]).map(id=>steps.get(id));
 for(const id of goals)proposal('nominalGoal',id,'complete',[]);
 for(const s of sortedSteps){
  const primary=agents.get(s.agentId),backup=agents.get(s.backupAgentId),qualifies=a=>a&&s.requires.every(c=>a.allow.includes(c)&&!a.deny.includes(c));
  if(!qualifies(primary))warnings.push({code:'primaryNotGranted',stepId:s.id,values:s.requires.filter(c=>!primary.allow.includes(c)||primary.deny.includes(c))});
  if(!backup)warnings.push({code:'noBackup',stepId:s.id});else if(!qualifies(backup))warnings.push({code:'backupNotGranted',stepId:s.id,values:s.requires.filter(c=>!backup.allow.includes(c)||backup.deny.includes(c))});
  if(!s.approval&&s.requires.some(c=>['communication','personalData'].includes(c)))warnings.push({code:'sensitiveWithoutApproval',stepId:s.id,values:s.requires.filter(c=>['communication','personalData'].includes(c))});
  if(s.approval){const f=[{type:'approval',id:s.id}];proposal('humanReject',s.id,'reject',f);const g=firstDownstreamGoal(s.id);if(g)proposal('gateDownstream',g,'notComplete',f);}
  // A designated backup is a signal of intended recovery, not proof of recovery.
  if(backup){proposal('backupRecovery',s.id,'complete',[{type:'agent',id:s.agentId}]);proposal('bothUnavailable',s.id,'notComplete',[{type:'agent',id:s.agentId},{type:'agent',id:backup.id}]);}
  for(const cap of sort(s.requires))proposal('capabilityStop',s.id,'notComplete',[{type:'capability',id:cap}]);
  const g=firstDownstreamGoal(s.id);if(g)proposal('upstreamFailure',g,'notComplete',[{type:'step',id:s.id}]);
 }
 const nominal=R.run(p,[],{backup:true,targets:goals});for(const id of goals)if(!nominal.reached.includes(id))warnings.push({code:'nominalBlocked',stepId:id});
 const count=state=>proposals.filter(x=>x.state===state).length;
 return {format:FORMAT,version:VERSION,summary:{proposals:proposals.length,covered:count('covered'),missing:count('missing'),conflicts:count('conflict'),warnings:warnings.length,nominalReached:nominal.reached.length,nominalGoals:goals.length,remainingCapacity:K.MAX_CASES-suite.cases.length},warnings,proposals};
}
function accept(p,rawSuite,proposalId,title,newId){
 const suite=K.parse(rawSuite),report=audit(p,suite),selected=report.proposals.find(q=>q.id===proposalId);
 if(!selected||selected.state!=='missing')throw new Error('Select a missing, non-conflicting proposal.');
 if(suite.cases.length>=K.MAX_CASES)throw new Error('Contract suite is full.');
 const item=K.scenario({id:newId||C.uid(),title,faults:selected.faults,assertions:[{stepId:selected.stepId,expect:selected.expect}]});
 return K.parse({...suite,cases:[...suite.cases,item]});
}
return {VERSION,FORMAT,faultKey,audit,accept};
});
