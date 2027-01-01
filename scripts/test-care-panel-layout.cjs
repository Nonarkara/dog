const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { installPushFixture, ready } = require('./fixtures/push.cjs');

const base = process.env.DOG_URL || 'http://127.0.0.1:4190';
const out = process.env.DOG_EVIDENCE;
if (out) fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await (process.env.DOG_WEBKIT ? webkit.launch() : chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
  }));
  try {
    for (const [width, height] of [[320,568], [390,844], [768,900], [1024,768], [1440,900]]) {
      const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await installPushFixture(page);
      await page.clock.setFixedTime(new Date(2026,11,8,13));
      await ready(page, base);
      await page.evaluate(() => {
        const key = 'canine_os_save_v3';
        const save = JSON.parse(localStorage.getItem(key));
        const dog = save.pets['expo-2021'];
        Object.assign(dog.needs, {hunger:12,energy:14,hygiene:9});
        Object.assign(dog, {trust:10,arousal:2});
        localStorage.setItem(key,JSON.stringify(save));
      });
      await page.reload();
      const care = page.locator('.region-care');
      const help = care.getByRole('button',{name:'How care works'});
      const reminder = care.getByRole('button',{name:'Let Expo call when the app is closed'});
      await reminder.waitFor();
      const reach = await reminder.evaluate(button => {
        const r = button.getBoundingClientRect();
        return [r.bottom,button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];
      });
      assert(reach[0] <= height && reach[1],`Calls are reachable at ${width}px`);
      if (width === 320) {
        const canvas = await page.locator('.stage-canvas').boundingBox();
        assert(canvas.height >= height/2,`Eligible reminder reduced the hero to ${canvas.height}px`);
      }
      if (out) await page.screenshot({path:`${out}/care-${width}.png`});

      await page.addStyleTag({content:'.help-tip{font-size:24px!important}'});
      await help.focus();
      const tip = page.getByRole('tooltip');
      await page.waitForFunction(() => {
        const box = document.querySelector('[role="tooltip"]')?.getBoundingClientRect();
        return box && box.left >= 7 && box.top >= 7 && box.right <= innerWidth-7 && box.bottom <= innerHeight-7;
      }, null, {timeout: 3000});
      const box = await tip.boundingBox();
      assert(box.x >= 7 && box.y >= 7 && box.x+box.width <= width-7 && box.y+box.height <= height-7,`Help clips at ${width}px: ${JSON.stringify(box)}`);
      await page.keyboard.press('Escape');
      await tip.waitFor({state:'hidden'});

      await care.getByRole('button',{name:'History and care details'}).click();
      const dialog = page.getByRole('dialog',{name:'Expo care details'});
      await dialog.getByText('empty',{exact:true}).waitFor();
      for (const size of [12,24]) {
        await page.addStyleTag({content:`.care-details-dialog .care-meter-reading .label{font-size:${size}px!important}`});
        const warnings = await dialog.locator('.care-meter-value>.label').evaluateAll(nodes=>nodes.map(label=>{
          const slot=label.parentElement.getBoundingClientRect();
          const range=document.createRange();
          range.selectNodeContents(label);
          const lines = range.getClientRects();
          return lines.length === 1 && lines[0].left >= slot.left-1 && lines[0].right <= slot.right+1;
        }));
        assert(warnings.length>=4&&warnings.every(Boolean),`Detailed warning wraps or clips at ${width}px and ${size}px text: ${warnings}`);
      }
      if (out) await page.screenshot({path:`${out}/details-${width}.png`});
      await dialog.getByRole('button',{name:'How care works'}).focus();
      await tip.waitFor();
      await page.keyboard.press('Escape');
      await tip.waitFor({state:'hidden'});
      assert(await dialog.isVisible(),'Escape dismisses help first');
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});

      if (width === 390) {
        const tabs = page.getByRole('tablist',{name:'Regions'});
        const careTab = tabs.getByRole('tab',{name:'Care'});
        await careTab.focus();
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.evaluate(()=>document.activeElement?.id),'region-tab-coach');
        assert.equal(await careTab.getAttribute('aria-selected'),'true');
        await page.keyboard.press('Enter');
        await page.getByRole('tabpanel',{name:'Coach'}).waitFor();
        await page.keyboard.press('End');
        assert.equal(await page.evaluate(()=>document.activeElement?.id),'region-tab-commons');
        await page.keyboard.press('Enter');
        const home = page.getByRole('button',{name:'Back to dog'});
        await home.waitFor();
        await page.waitForFunction(()=>document.activeElement?.matches('.park-navigation--home'));
        await page.keyboard.press('Enter');
        await page.getByRole('tabpanel',{name:'Care'}).waitFor();
      }
      if (width >= 1024) {
        const skip = page.getByRole('link',{name:'Go to care controls'});
        await skip.focus();
        await page.keyboard.press('Enter');
        assert(await page.getByRole('button',{name:'Feed Expo',exact:true}).evaluate(button=>document.activeElement===button),
          'The desktop care shortcut must reach Feed ahead of Coach and Record');
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    const phone = await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce',acceptDownloads:true});
    await phone.route('**/api/me',route=>route.fulfill({json:{user:null}}));
    await phone.clock.setFixedTime(new Date(2026,11,11,13));
    await phone.goto(new URL('/?mode=own',base).href);
    await phone.getByRole('textbox',{name:"Your dog's name"}).fill('Mochi');
    await phone.getByRole('button',{name:'Bring Mochi home'}).click();
    const canvas = phone.locator('.stage-canvas');
    await canvas.locator('canvas').waitFor();
    await phone.evaluate(()=>document.fonts.ready);
    const home = await canvas.boundingBox();
    assert(home.height >= 284,`Owned home reduced the dog to ${home.height}px`);
    const backup = phone.getByRole('button',{name:'Back up Mochi'});
    await phone.getByRole('button',{name:'Pet Mochi',exact:true}).click();
    const tipFits = () => phone.locator('.stage-note-slot').evaluate(slot=>slot.scrollHeight<=slot.clientHeight+1);
    await phone.locator('[data-first-tip="pet"]').waitFor();
    assert(await tipFits(),'The full pet tip remains legible beside Backup');
    const [download] = await Promise.all([phone.waitForEvent('download'),backup.click()]);
    assert.match(download.suggestedFilename(),/mochi.*\.json$/i);
    await phone.getByRole('progressbar',{name:'Care days toward adulthood'}).waitFor();
    await phone.getByRole('button',{name:'Open food pantry'}).click();
    const pantry = phone.getByRole('region',{name:'Food pantry'});
    const serve = pantry.getByRole('button',{name:'Serve a meal'});
    await serve.waitFor();
    const pantryStage = await canvas.boundingBox();
    assert(pantryStage.height >= 284,`Owned pantry reduced the dog to ${pantryStage.height}px`);
    const target = await serve.boundingBox();
    assert(target.y >= pantryStage.y + pantryStage.height && target.y+target.height <= 568);
    const guide = pantry.getByRole('button',{name:'Food & rewards'});
    await guide.focus();
    await phone.keyboard.press('Enter');
    const dialog = phone.getByRole('dialog',{name:'Food & rewards'});
    await dialog.getByText(/emergency bowl is free/).waitFor();
    assert.deepEqual(await canvas.boundingBox(),pantryStage,'Reading must not displace the dog');
    await phone.addStyleTag({content:'.pantry-guide {font-size:28px!important}'});
    const reading = await dialog.boundingBox();
    assert(reading.y >= 0 && reading.y + reading.height <= 568,'The large-print guide stays in view');
    await phone.keyboard.press('Escape');
    assert(await guide.evaluate(button=>document.activeElement===button),'Closing the guide restores focus to its trigger');
    const key = 'canine_os_save_v3_owned_v1';
    const meal = () => phone.evaluate(key=>JSON.parse(localStorage.getItem(key)).pets['oreo-frenchie'].game.portions,key);
    const portions = await meal();
    await serve.click();
    await phone.waitForFunction(([key,portions])=>JSON.parse(localStorage.getItem(key)).pets['oreo-frenchie'].game.portions===portions-1,[key,portions]);
    await pantry.waitFor({state:'hidden'});
    await phone.locator('[data-first-tip="feed"]').waitFor();
    assert(await tipFits(),'The full feed tip remains legible beside Backup');
    assert.deepEqual(await canvas.boundingBox(),pantryStage,'Serving must not displace the dog');
    assert(await backup.evaluate(button=>{
      const r=button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),'Feedback must leave Backup reachable');
    await phone.close();
    console.log('PASS owned short-phone home and pantry, backup, guide and meal without moving the dog');
    console.log('PASS care actions and half-height short hero, 200% help and warnings, keyboard region tabs at five widths');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exit(1);});
