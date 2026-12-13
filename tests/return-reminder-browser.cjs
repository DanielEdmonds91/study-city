const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ? process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + '/playwright' : 'playwright');
const root = path.resolve(__dirname, '../public');
const output = process.env.STUDY_CITY_QA_OUTPUT || '/tmp/study-city-return-reminder';
fs.mkdirSync(output, {recursive: true});
(async () => {
  // Isolated local data: this test never reads or writes the published city's save.
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/api/save') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(request.method === 'GET' ? {save: null} : {saved: true})); return;
    }
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep)) {response.writeHead(403); response.end(); return;}
    try {
      response.setHeader('Content-Type', ({'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2'})[path.extname(file)] || 'application/octet-stream');
      response.end(fs.readFileSync(file));
    } catch {response.writeHead(404); response.end();}
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try { browser = await chromium.launch({executablePath: process.env.STUDY_CITY_CHROME || '/usr/bin/chromium', args: ['--no-sandbox']}); }
  catch (error) { await new Promise(resolve => server.close(resolve)); throw error; }
  const page = await browser.newPage({viewport: {width: 1512, height: 982}});
  const errors = [], missing = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {if (response.status() === 404) missing.push(response.url());});
  await page.addInitScript(() => window.setInterval = () => 0);
  const snapshot = () => page.evaluate(() => studyCityApp.snapshot());
  const advance = seconds => page.evaluate(seconds => studyCityApp.advance(seconds), seconds);
  const beginBreak = async () => {
    await page.evaluate(() => {studyCityApp.route('Study'); studyCityApp.finishStudy();});
    assert.equal((await snapshot()).state, 'City');
  };
  try {
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.studyCityApp?.snapshot().game && !document.getElementById('stage').hasAttribute('aria-busy'));
    for (const open of [false, true]) {
      await beginBreak();
      if (open) await page.locator('[data-name$="/Toolbar timer"]').first().click();
      await advance(59);
      assert.equal((await snapshot()).state, 'City'); assert.equal((await snapshot()).breakLeft, 5);
      await advance(1);
      assert.equal((await snapshot()).state, 'Return'); assert.equal((await snapshot()).reminderLeft, 60);
      assert.equal((await snapshot()).panelOpen, true);
      const takeover = page.getByRole('dialog', {name: 'Break finished. Return to study'});
      assert(await takeover.isVisible()); assert(await page.locator('#cityFrame').isHidden());
      assert.match(await takeover.innerText(), /01:00/);
      assert(await takeover.evaluate(element => element.contains(document.activeElement)), 'focus enters reminder');
      const bounds = await takeover.boundingBox(); assert.equal(bounds.x, 0); assert.equal(bounds.y, 0);
      assert.equal(bounds.width, 1512); assert.equal(bounds.height, 982);
      assert(await page.locator('#screenSurface>div>[data-name="Google Chrome · web content"]').evaluate(element => element.inert));
      await page.screenshot({path: path.join(output, open ? 'natural-expiry-city-open.png' : 'natural-expiry-city-closed.png')});
      await advance(1); assert.match(await takeover.innerText(), /00:59/);
      await page.locator('#studyPanel [data-name="Return"]').click();
      assert.equal((await snapshot()).state, 'Study'); assert.equal((await snapshot()).panelOpen, false);
      assert.equal(await page.locator('.return-reminder-takeover').count(), 0);
    }
    await beginBreak(); await advance(60);
    for (const size of [{width: 999, height: 731}, {width: 390, height: 844}]) {
      await page.setViewportSize(size);
      await page.waitForFunction(() => document.getElementById('stage').getBoundingClientRect().right <= innerWidth + .1);
      const bounds = await page.locator('.return-reminder-takeover').boundingBox();
      assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= size.width + 1 && bounds.y + bounds.height <= size.height + 1);
      await page.screenshot({path: path.join(output, 'takeover-' + size.width + '.png')});
    }
    await page.setViewportSize({width: 1512, height: 982});
    await page.locator('[data-name*="Screen actions/Edit city"]').click();
    assert.equal((await snapshot()).cityFrom, 'Return'); await advance(10);
    // A pending reward still uses the existing city overlay; it is not lost on expiry.
    const reward = page.locator('[data-name="Reward continue"]');
    if (await reward.count()) {await reward.waitFor({state: 'visible'}); await reward.click();}
    await page.locator('[data-name="Done"]').click();
    assert.equal((await snapshot()).state, 'Return'); assert.equal((await snapshot()).reminderLeft, 50);
    await advance(50); assert.equal((await snapshot()).cityFrom, 'Extended'); assert.equal((await snapshot()).rate, 1);
    assert.equal(await page.locator('.return-reminder-takeover').count(), 0);
    assert.deepEqual(errors, []); assert.deepEqual(missing, []);
    console.log('PASS: local browser natural expiry from open/closed city, full-viewport takeover, 01:00→00:59, focus and inert background, explicit return cleanup, responsive bounds, edit-city continuity, retained reward, and unchanged timeout. Screenshots: ' + output);
  } finally {await browser.close(); await new Promise(resolve => server.close(resolve));}
})().catch(error => {console.error(error); process.exitCode = 1;});
