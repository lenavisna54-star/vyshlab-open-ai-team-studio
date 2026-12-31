/* Portable, deterministic behavior contracts for Team Studio architecture revisions. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./resilience.js'));else root.TeamContracts=factory(root.TeamCore,root.TeamResilience)})(globalThis,function(C,R){
'use strict';
const VERSION=1, MAX_CASES=40, MAX_ASSERTIONS=12, EXPECTATIONS=['complete','notComplete','reject'];
const validId=x=>typeof x==='string'&&x.trim().length>0&&x.length<=120;
function scenario(raw){
 if(!raw||typeof raw!=='object'||!validId(raw.id)||typeof raw.title!=='string'||!raw.title.trim()||raw.title.length>200)throw new Error('Invalid contract name or identifier');
 if(!Array.isArray(raw.faults)||raw.faults.some(f=>f?.type==='none'))throw new Error('Faults must be an array');
 const faults=R.normalizeFaults(raw.faults);
 if(!Array.isArray(raw.assertions)||!raw.assertions.length||raw.assertions.length>MAX_ASSERTIONS)throw new Error('Contract requires 1–12 assertions');
 const seen=new Set(),assertions=raw.assertions.map(a=>{
  if(!a||!validId(a.stepId)||!EXPECTATIONS.includes(a.expect))throw new Error('Invalid assertion');
  if(seen.has(a.stepId))throw new Error('Only one assertion per step is allowed');seen.add(a.stepId);
  return {stepId:a.stepId,expect:a.expect};
 });
 return {id:raw.id,title:raw.title.trim(),faults,assertions};
}
function empty(){return {format:'vysh-team-contracts',version:VERSION,cases:[],reference:null}}
function parse(raw){
 if(typeof raw==='string')raw=JSON.parse(raw);
 if(!raw||raw.format!=='vysh-team-contracts'||raw.version!==VERSION||!Array.isArray(raw.cases)||raw.cases.length>MAX_CASES)throw new Error('Invalid behavior-contract suite');
 const cases=raw.cases.map(scenario);if(new Set(cases.map(x=>x.id)).size!==cases.length)throw new Error('Duplicate contract identifiers');
 let reference=null;
 if(raw.reference!==null&&raw.reference!==undefined){
  if(!raw.reference.project||typeof raw.reference.label!=='string'||!raw.reference.label.trim()||raw.reference.label.length>200)throw new Error('Invalid reference');
  const project=C.parse(JSON.stringify(raw.reference.project));if(C.validate(project).errors.length||!project.steps.length)throw new Error('Invalid reference project');
  reference={label:raw.reference.label,project};
 }
 return {...empty(),cases,reference};
}
function pin(suite,p,label){
 if(C.validate(p).errors.length||!p.steps.length)throw new Error('Reference workflow is invalid');
 const name=String(label||p.name).trim().slice(0,200);
 return parse({...suite,reference:{label:name,project:C.parse(JSON.stringify(p))}});
}
function evaluate(p,raw){
 const c=scenario(raw),issues=[];
 if(C.validate(p).errors.length||!p.steps.length)return {status:'incompatible',issues:[{code:'invalidProject'}],checks:[],rows:[]};
 for(const f of c.faults)if(!R.faultExists(p,f))issues.push({code:f.type==='approval'&&p.steps.some(s=>s.id===f.id)?'approvalRemoved':'faultMissing',type:f.type,id:f.id});
 for(const a of c.assertions)if(!p.steps.some(s=>s.id===a.stepId))issues.push({code:'targetMissing',id:a.stepId});
 if(issues.length)return {status:'incompatible',issues,checks:[],rows:[]};
 const run=R.run(p,c.faults,{backup:true,targets:c.assertions.map(a=>a.stepId)});
 const checks=c.assertions.map(a=>{const row=run.rows.find(r=>r.stepId===a.stepId);const pass=a.expect==='complete'?row.status==='completed':a.expect==='reject'?row.status==='rejected':row.status!=='completed';return {...a,actual:row.status,pass,roots:row.roots,executor:row.executor,backupUsed:row.backupUsed}});
 return {status:checks.every(x=>x.pass)?'pass':'fail',issues:[],checks,rows:run.rows};
}
function compare(suite,p){
 const s=parse(suite);
 const cases=s.cases.map(c=>{
  const current=evaluate(p,c),before=s.reference?evaluate(s.reference.project,c):null;
  let change='noReference';
  if(before){if(current.status==='incompatible'||before.status==='incompatible')change='incompatible';else if(before.status==='pass'&&current.status==='fail')change='regression';else if(before.status==='fail'&&current.status==='pass')change='improvement';else change='unchanged'}
  return {case:c,current,before,change};
 });
 const count=(v,k)=>cases.filter(c=>k==='change'?c.change===v:c.current.status===v).length;
 return {cases,summary:{total:cases.length,passed:count('pass'),failed:count('fail'),incompatible:count('incompatible'),regressions:count('regression','change'),improvements:count('improvement','change'),uncomparable:count('incompatible','change')},referenceLabel:s.reference?.label??null};
}
function demo(p,language){
 const ru=language==='ru',st=empty();
 const cases=[
  {id:'nominal',title:ru?'Штатная поставка':'Normal delivery',faults:[],assertions:[{stepId:'release',expect:'complete'}]},
  {id:'failover',title:ru?'Основной разработчик недоступен':'Primary developer unavailable',faults:[{type:'agent',id:'a0'}],assertions:[{stepId:'release',expect:'complete'}]},
  {id:'double',title:ru?'Оба разработчика недоступны':'Both developers unavailable',faults:[{type:'agent',id:'a0'},{type:'agent',id:'a1'}],assertions:[{stepId:'release',expect:'notComplete'},{stepId:'docs',expect:'complete'}]},
  {id:'human',title:ru?'Отказ человека не обходится':'Human rejection cannot be bypassed',faults:[{type:'approval',id:'release'}],assertions:[{stepId:'release',expect:'reject'}]},
  {id:'permission',title:ru?'Нет доступа к коду — остановка':'No code capability — stop safely',faults:[{type:'capability',id:'code'}],assertions:[{stepId:'release',expect:'notComplete'},{stepId:'docs',expect:'complete'}]}
 ];
 return pin({...st,cases},p,ru?'Эталонная конфигурация':'Reference configuration');
}
return {VERSION,MAX_CASES,MAX_ASSERTIONS,EXPECTATIONS,scenario,empty,parse,pin,evaluate,compare,demo};
});
