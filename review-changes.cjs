#!/usr/bin/env node
/* Structural review for CI. Exit 1 means flagged changes or contract issues, not proof of insecurity. */
'use strict';
const fs=require('node:fs'),C=require('./core.js'),K=require('./contracts.js'),D=require('./review.js');
function read(path){if(fs.statSync(path).size>2*1024*1024)throw new Error('Input exceeds 2 MiB: '+path);return fs.readFileSync(path,'utf8')}
try{
 if(process.argv.length!==4)throw new Error('Usage: node review-changes.cjs <candidate.json> <contract-suite.json>');
 const report=D.review(K.parse(read(process.argv[3])),C.parse(read(process.argv[2])));
 process.stdout.write(JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.status==='reviewRequired'||report.status==='untested'?1:0;
}catch(err){process.stderr.write(err.message+'\n');process.exitCode=2}
