import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root=process.cwd();
const extension=path.join(root,'.output/chrome-mv3');
const context=await chromium.launchPersistentContext(await mkdtemp(path.join(tmpdir(),'buddy-brand-')), {channel:'chromium',headless:true,args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],viewport:{width:390,height:850}});
try {
 const worker=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker');
 const id=new URL(worker.url()).host;
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`chrome-extension://${id}/sidepanel.html`);
 const button=page.getByRole('button',{name:'General settings',exact:true});await button.waitFor();
 assert.equal(await page.title(),'Side Buddy Manager');
 const logo=button.locator('svg'); const back=logo.locator('.buddy-back');
 assert.equal(await back.evaluate(e=>getComputedStyle(e).animationName),'none');
 await button.hover();
 assert.equal(await back.evaluate(e=>getComputedStyle(e).animationName),'buddy-back-hide');
 const middle=await back.evaluate(e=>{const a=e.getAnimations()[0];a.pause();a.currentTime=400;return getComputedStyle(e).transform;});
 assert.match(middle,/0\.7/);
 await back.evaluate(e=>{e.getAnimations()[0].currentTime=900;});
 assert.equal(await back.evaluate(e=>getComputedStyle(e).transform),'matrix(1, 0, 0, 1, 0, 0)');
 await page.mouse.move(0,0);await page.keyboard.press('Tab');await button.focus();
 assert.equal(await back.evaluate(e=>getComputedStyle(e).animationName),'buddy-back-hide');
 await page.emulateMedia({reducedMotion:'reduce'});await button.hover();
 assert.equal(await back.evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await button.click();
 await page.getByRole('button',{name:'About',exact:true}).click();
 await page.getByRole('region',{name:'About Side Buddy Manager'}).waitFor();
 await page.screenshot({path:path.join(root,'output/side-buddy-manager/integrated-about.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS: loaded production extension, branding, idle, hover collapse/return, keyboard focus, reduced motion, About screen; no page errors.');
} finally {await context.close();}

