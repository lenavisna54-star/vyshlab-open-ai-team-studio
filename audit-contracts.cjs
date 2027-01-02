#!/usr/bin/env node
/* Read-only deterministic audit; reports hypotheses, not conformance or security. */
'use strict';
const fs=require('node:fs'),C=require('./core.js'),K=require('./contracts.js'),A=require('./audit.js');
function read(path){if(fs.statSync(path).size>2*1024*1024)throw new Error('Input exceeds 2 MiB: '+path);return fs.readFileSync(path,'utf8')}
try{if(process.argv.length!==4)throw new Error('Usage: node audit-contracts.cjs <project.json> <contract-suite.json>');process.stdout.write(JSON.stringify(A.audit(C.parse(read(process.argv[2])),K.parse(read(process.argv[3]))),null,2)+'\n');}
catch(err){process.stderr.write(err.message+'\n');process.exitCode=2}
