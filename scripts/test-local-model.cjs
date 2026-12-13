// Use ordinary self-contained model files under the production CSP.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const url = process.env.DOG_URL || 'http://127.0.0.1:4178/?mode=play';

function modelFile(extension) {
  const vertices = Buffer.from(new Float32Array([-0.3,0,0, 0.3,0,0, 0,0.6,0, 0,0, 1,0, 0.5,1]).buffer);
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGN8Xu3yn4GBgYEJRIAwACkrAqmJkYUfAAAAAElFTkSuQmCC', 'base64');
  const bin = extension === 'glb' ? Buffer.concat([vertices, image]) : vertices;
  const gltf = {
    asset: { version: '2.0' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, material: 0 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-0.3,0,0], max: [0.3,0.6,0] },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
    ],
    bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 24 }],
    buffers: [{ byteLength: bin.length }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    images: [{ mimeType: 'image/png', bufferView: 2 }],
  };
  if (extension === 'gltf') {
    gltf.buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64');
    gltf.images[0] = { uri: 'data:image/png;base64,' + image.toString('base64') };
    return { name: 'second.gltf', mimeType: 'model/gltf+json', buffer: Buffer.from(JSON.stringify(gltf)) };
  }
  gltf.bufferViews.push({ buffer: 0, byteOffset: vertices.length, byteLength: image.length });
  const pad = (buffer, fill) => Buffer.concat([buffer, Buffer.alloc((4 - buffer.length % 4) % 4, fill)]);
  const json = pad(Buffer.from(JSON.stringify(gltf)), 0x20);
  const body = pad(bin, 0);
  const header = Buffer.alloc(20);
  [0x46546c67, 2, 28 + json.length + body.length, json.length, 0x4e4f534a]
    .forEach((n, i) => header.writeUInt32LE(n, i * 4));
  const bodyHeader = Buffer.alloc(8);
  bodyHeader.writeUInt32LE(body.length, 0);
  bodyHeader.writeUInt32LE(0x004e4942, 4);
  return { name: 'first.glb', mimeType: 'model/gltf-binary', buffer: Buffer.concat([header, json, bodyHeader, body]) };
}

(async () => {
  const browser = process.env.DOG_WEBKIT ? await webkit.launch() : await chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.modelBlocks = [];
      document.addEventListener('securitypolicyviolation', e => window.modelBlocks.push(e.effectiveDirective));
    });
    await page.clock.setFixedTime(new Date(2026, 11, 13, 13));
    const response = await page.goto(url);
    assert(response.headers()['content-security-policy']);
    const rig = page.locator('canvas[data-model-rendered]');
    const usual = page.locator('.stage-canvas canvas[data-motion-ready="true"]');
    const tool = page.getByRole('button', { name: 'Attach a 3D model file' });
    const form = page.locator('[aria-label="Attach a 3D model"]');
    async function openModel() {
      if (!await form.isVisible()) {
        await page.getByRole('tab', { name: 'Record', exact: true }).click();
        await page.getByRole('tab', { name: /^Photos/ }).click();
        await tool.click();
      }
    }
    async function attach(file) {
      await openModel();
      await form.locator('input[type=file]').setInputFiles(file);
      await form.getByText(file.name + ' · On this device', { exact: true }).waitFor({ timeout: 12000 });
      await rig.waitFor();
    }
    await usual.waitFor();
    await attach(modelFile('glb'));
    await page.reload();
    await rig.waitFor();
    const saved = await context.storageState();
    const otherDevice = await browser.newContext({ storageState: saved });
    try {
      const elsewhere = await otherDevice.newPage();
      await elsewhere.clock.setFixedTime(new Date(2026, 11, 13, 13));
      await elsewhere.goto(url);
      await elsewhere.getByText('The model file is missing on this device.', { exact: false }).waitFor();
      await elsewhere.locator('.stage-canvas .illustrated-stage canvas').waitFor();
    } finally { await otherDevice.close(); }
    await openModel();
    await form.getByText('first.glb · On this device').waitFor();
    await form.locator('input[type=file]').setInputFiles({ name: 'broken.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('incomplete file') });
    await form.getByText(/That model could not be opened/).waitFor();
    await rig.waitFor();
    const address = form.getByRole('textbox', { name: 'Model URL' });
    await page.route('**/bad-dog.glb', route => route.fulfill({ status: 404, body: 'Missing model' }));
    await address.fill(new URL('/bad-dog.glb', url).href);
    await form.getByRole('button', { name: 'Attach', exact: true }).click();
    await form.getByText('No readable model was found at that URL.', { exact: false }).waitFor();
    await rig.waitFor();
    await page.route('**/fixture-dog.glb', route => route.fulfill({
      contentType: 'model/gltf-binary', body: modelFile('glb').buffer,
    }));
    await address.fill(new URL('/fixture-dog.glb', url).href);
    await form.getByRole('button', { name: 'Attach', exact: true }).click();
    await form.getByText('Model URL attached.', { exact: true }).waitFor();
    await rig.waitFor();
    await attach(modelFile('gltf'));
    await form.getByRole('button', { name: 'Clear', exact: true }).click();
    await usual.waitFor();
    assert.equal(await rig.count(), 0);
    assert.deepEqual(await page.evaluate(() => window.modelBlocks), []);
    console.log('Textured GLB reload, rejected replacement, embedded glTF and clear under CSP');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
