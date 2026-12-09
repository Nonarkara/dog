const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.DOG_URL || 'http://127.0.0.1:4190';
const playKey = 'canine_os_save_v3';
const ownKey = 'canine_os_save_v3_owned_v1';

(async () => {
  const browser = await (process.env.DOG_WEBKIT ? webkit.launch() : chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
    headless: true,
  }));
  try {
    const preview = { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' };
    const page = await browser.newPage(preview);
    const open = path => page.goto(new URL(path, base).href);
    const start = await (await page.request.get(new URL('/manifest.webmanifest', base).href)).json();
    const mode = () => new URL(page.url()).searchParams.get('mode');
    const pet = () => page.getByLabel('Care controls').getByRole('button', { name: /^Pet / });
    const waitForDog = () => pet().waitFor();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date(2026, 10, 22, 12));

    await open(start.start_url);
    await page.getByRole('link', { name: /^Play/ }).click();
    await waitForDog();
    await pet().click();
    await page.waitForFunction(key => localStorage.getItem(key), playKey);

    await open(start.start_url);
    await waitForDog();
    assert.equal(mode(), 'play');
    await open('/');
    await page.getByRole('button', { name: /^Own a dog/ }).click();
    await page.getByRole('textbox', { name: "Your dog's name" }).fill('Mochi');
    await page.getByRole('button', { name: /^Bring Mochi home/ }).click();
    await waitForDog();
    await pet().click();
    await page.waitForFunction(key => localStorage.getItem(key), ownKey);
    const playBefore = await page.evaluate(key => localStorage.getItem(key), playKey);

    await open(start.start_url);
    await waitForDog();
    assert.equal(mode(), 'own');
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).adoption.name, ownKey), 'Mochi');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), playKey), playBefore);

    const download = page.waitForEvent('download');
    await page.getByRole('button',{name:'Back up Mochi'}).click();
    const backup=await (await download).path();
    const receiver=await browser.newPage(preview);
    await receiver.goto(new URL('/?mode=own',base).href);
    await receiver.getByRole('textbox',{name:"Your dog's name"}).fill('Taro');
    await receiver.getByRole('button',{name:'Bring Taro home'}).click();
    await receiver.getByRole('button',{name:'Pet Taro',exact:true}).waitFor();
    await receiver.goto(new URL('/',base).href);
    const upload=receiver.getByLabel('Choose an owned-dog backup');
    await upload.setInputFiles(backup);
    await receiver.getByRole('button',{name:'Restore Mochi'}).waitFor();
    await receiver.getByRole('button',{name:'Cancel',exact:true}).click();
    await receiver.getByRole('link',{name:/Continue Taro/}).waitFor();
    await upload.setInputFiles([]);
    await upload.setInputFiles(backup);
    await receiver.getByRole('button',{name:'Restore Mochi'}).click();
    await receiver.getByRole('button',{name:'Pet Mochi',exact:true}).waitFor();
    await receiver.close();

    await open('/?mode=play&source=call');
    await waitForDog();
    assert.equal(mode(), 'play');
    await open('/?source=home&mode=own');
    await waitForDog();
    assert.equal(mode(), 'own');

    await open('/?source=home&park=tama-guest-park');
    await page.getByRole('link', { name: /^Play/ }).waitFor();
    assert.equal(mode(), null);

    // An old preference alone cannot take you into an ownership session.
    await page.evaluate(key => {
      localStorage.removeItem(key);
      localStorage.removeItem('tama_dog_chi_adoption_v1');
    }, ownKey);
    await open(start.start_url);
    await page.getByRole('button', { name: /^Own a dog/ }).waitFor();
    assert.equal(mode(), null);
    assert.deepEqual(errors, []);
    console.log('PASS Home Screen resume, separate dog saves, fresh launch and deep links');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
