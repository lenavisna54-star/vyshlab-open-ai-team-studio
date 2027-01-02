/* Optional UI smoke test. Run with Playwright installed. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),args:['--no-sandbox']});
 try{
  for(const width of [1280,390]){
   const context=await browser.newContext({viewport:{width,height:850},locale:'en-US',acceptDownloads:true});
   try{
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
    await page.locator('[data-tab=contracts]').click();await page.locator('#contractDemo').click();
    await page.locator('[data-contract-id=failover]').waitFor();
    const result=()=>page.locator('.contract-metrics strong').allTextContents();
    assert.deepEqual(await result(),['4','1','0','1','0','0']);
    await page.locator('[data-tab=review]').click();
    assert.match(await page.locator('.review-warning h3').innerText(),/Human review required/);
    assert.equal(await page.locator('[data-review-code=backupRemoved]').count(),1);
    assert.deepEqual(await page.locator('.review-metrics strong').allTextContents(),['1','1','2','4/5','1','5']);
    await page.locator('#reviewFilter').selectOption('flags');assert.equal(await page.locator('[data-review-code=backupRemoved]').count(),1);
    const reviewDownload=page.waitForEvent('download');await page.locator('#reviewExport').click();const reviewFile=await reviewDownload;
    assert.equal(reviewFile.suggestedFilename(),'team-architecture-review.json');assert.equal(JSON.parse(fs.readFileSync(await reviewFile.path(),'utf8')).summary.reviewFlags,1);
    await page.locator('[data-tab=flow]').click();
    await page.locator('[data-step=build] .policy-panel select').selectOption('a1');
    await page.locator('[data-tab=contracts]').click();
    assert.deepEqual(await result(),['5','0','0','0','0','0']);
    await page.locator('[data-tab=review]').click();assert.match(await page.locator('.review-warning h3').innerText(),/No structural changes detected/);
    await page.locator('[data-tab=contracts]').click();
    await page.locator('#newContract').click();
    await page.locator('#contractName').fill('Double outage');
    await page.locator('#addFault').click();await page.locator('[data-cfault="0"]').selectOption(JSON.stringify({type:'agent',id:'a0'}));
    await page.locator('#addFault').click();await page.locator('[data-cfault="1"]').selectOption(JSON.stringify({type:'agent',id:'a1'}));
    await page.locator('[data-cstep="0"]').selectOption('release');
    await page.locator('[data-cexpect="0"]').selectOption('notComplete');
    await page.locator('#saveContract').click();assert.deepEqual(await result(),['6','0','0','0','0','0']);
    const downloadPromise=page.waitForEvent('download');await page.locator('#contractExport').click();const download=await downloadPromise;
    assert.equal(download.suggestedFilename(),'team-behavior-contracts.json');assert.equal(JSON.parse(fs.readFileSync(await download.path(),'utf8')).cases.length,6);
    await page.reload();await page.locator('[data-tab=contracts]').click();assert.deepEqual(await result(),['6','0','0','0','0','0']);
    await page.locator('#lang').click();assert.match(await page.locator('#pane h2').innerText(),/Контракты поведения/);
    await page.locator('[data-tab=review]').click();assert.match(await page.locator('#pane h2').innerText(),/Ревизия изменений архитектуры/);
    assert.match(await page.locator('.review-warning h3').innerText(),/Структурные изменения не обнаружены/);
    await page.locator('[data-tab=lab]').click();await page.locator('.lab-metrics').waitFor();assert.equal(await page.locator('.lab-metrics strong').first().innerText(),'10');
    await page.locator('[data-tab=audit]').click();assert.match(await page.locator('#pane h2').innerText(),/Аудитор пробелов/);
    await page.locator('#lang').click();assert.match(await page.locator('#pane h2').innerText(),/Contract gap auditor/);
    assert.deepEqual(await page.locator('.audit-metrics strong').allTextContents(),['7','2','0','2','1/1','34']);
    await page.locator('[data-audit-rule=backupRecovery] [data-audit-add]').click();await page.locator('#confirmDialog button[value=cancel]').click();await page.locator('#confirmDialog').waitFor({state:'hidden'});assert.equal(await page.locator('.audit-metrics strong').first().innerText(),'7');
    await page.locator('[data-audit-rule=backupRecovery] [data-audit-add]').click();await page.locator('#confirmDialog button[value=confirm]').click();
    await page.waitForFunction(()=>document.querySelector('.audit-metrics strong')?.textContent==='6');
    assert.deepEqual(await page.locator('.audit-metrics strong').allTextContents(),['6','3','0','2','1/1','33']);
    await page.locator('#auditFilter').selectOption('covered');assert.equal(await page.locator('[data-audit-rule=backupRecovery]').count(),1);assert.equal(await page.locator('[data-audit-add]').count(),0);
    const auditDownload=page.waitForEvent('download');await page.locator('#auditExport').click();const auditFile=await auditDownload;
    assert.equal(auditFile.suggestedFilename(),'team-contract-gap-audit.json');assert.equal(JSON.parse(fs.readFileSync(await auditFile.path(),'utf8')).summary.covered,3);
    await page.reload();await page.locator('[data-tab=audit]').click();assert.equal(await page.locator('.audit-metrics strong').first().innerText(),'6');
    const overflow=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,wider:[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1&&!el.closest('.lab-scroll')).slice(0,15).map(el=>({tag:el.tagName,cls:String(el.className),right:Math.round(el.getBoundingClientRect().right)}))}));assert.ok(overflow.documentWidth<=overflow.viewport+1,JSON.stringify(overflow));
    assert.deepEqual(errors,[]);console.log('PASS UI smoke: '+width+'px');
   }finally{await context.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
