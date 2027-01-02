// Run from the repository root with Playwright installed: node v3.3.15/browser-test.mjs
// Test the published build with WF_URL=https://bloch133.github.io/worldForge/v3.3.15/
// Default URL assumes a local static server on port 8080.
import {chromium,firefox,webkit,devices} from 'playwright';
const base=process.env.WF_URL||'http://127.0.0.1:8080/v3.3.15/';
const matrix=[['Chromium desktop',chromium,{viewport:{width:1366,height:768}}],['Firefox desktop',firefox,{viewport:{width:1280,height:800}}],['WebKit desktop',webkit,{viewport:{width:1280,height:800}}],['WebKit iPhone portrait',webkit,{...devices['iPhone 13']}],['WebKit iPhone landscape',webkit,{...devices['iPhone 13 landscape']}]];
let failed=0;
for(const [name,engine,options] of matrix){
 let browser;
 try{
  browser=await engine.launch({headless:true});
  const context=await browser.newContext(options),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const url=new URL(base);url.searchParams.set('2d','1'); // deterministic fallback; real GPU test is separate.
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>window.WFReady===true,{timeout:45000});
  const initial=await page.evaluate(()=>window.WFCompatibilityReport());
  if(!initial||initial.version!=='3.3.15')throw Error('Missing compatibility report');
  await page.evaluate(()=>document.getElementById('resume').click());
  await page.waitForFunction(()=>document.getElementById('app').classList.contains('creating')&&!window.WFPlatformState().loading,{timeout:45000});
  await page.evaluate(()=>window.WFBuilderPanels.showObjects());
  await page.waitForFunction(()=>document.getElementById('refUI').dataset.panel==='objects');
  const builder=await page.evaluate(()=>window.WFCompatibilityReport());
  if(builder.checks.some(c=>!c.ok))throw Error('Builder layout: '+JSON.stringify(builder.checks));
  await page.evaluate(()=>window.WFBuilderPanels.close());
  await page.setViewportSize({width:options.viewport.height,height:options.viewport.width});
  const rotated=await page.evaluate(()=>window.WFCompatibilityReport());
  if(!rotated||rotated.checks.some(c=>!c.ok))throw Error('Rotated layout: '+JSON.stringify(rotated?.checks));
  if(errors.length)throw Error(errors.join('\n'));
  console.log('PASS',name,builder.layout,rotated.layout);
 }catch(e){failed++;console.error('FAIL',name,e.message);}finally{await browser?.close();}
}
process.exitCode=failed?1:0;
