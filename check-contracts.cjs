#!/usr/bin/env node
/* CI-friendly check; no network, no AI models, no dependencies. */
'use strict';
const fs=require('node:fs'),C=require('./core.js'),K=require('./contracts.js');
const [, ,projectPath,suitePath]=process.argv;
function read(path){const stat=fs.statSync(path);if(stat.size>2*1024*1024)throw new Error('Input exceeds 2 MiB: '+path);return fs.readFileSync(path,'utf8')}
try{
 if(process.argv.length!==4)throw new Error('Usage: node check-contracts.cjs <project.json> <contract-suite.json>');
 const project=C.parse(read(projectPath)),suite=K.parse(read(suitePath));
 if(C.validate(project).errors.length||!project.steps.length)throw new Error('Invalid candidate project');
 if(!suite.cases.length)throw new Error('Empty contract suite cannot establish conformance');
 const report=K.compare(suite,project);const summary=report.summary;
 const result={format:'vysh-team-contract-check',version:1,projectName:project.name,referenceLabel:report.referenceLabel,summary,cases:report.cases.map(c=>({id:c.case.id,title:c.case.title,status:c.current.status,change:c.change,checks:c.current.checks,issues:c.current.issues}))};
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
 process.exitCode=summary.failed||summary.incompatible||summary.regressions||summary.uncomparable?1:0;
}catch(err){process.stderr.write(err.message+'\n');process.exitCode=2}
