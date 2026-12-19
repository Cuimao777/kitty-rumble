/* Reproduce README captures from the standalone game. A throwaway offline copy
 * exposes the clock and camera to Chromium. The shipped game is untouched. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.XD_QUALITY_PLAYWRIGHT || 'playwright-core');
const root = path.resolve(__dirname, '..');
const work = path.join(root, '.taptap-dev', 'screens');
const out = path.join(root, 'docs', 'images');
for (const dir of [work, out]) fs.mkdirSync(dir, { recursive: true });
function instrument(name) {
  const original = fs.readFileSync(path.join(root, name), 'utf8');
  const source = original.replace(/\nboot\(\);\s*\n\}\)\(\);/, [
  '',
  'window.capture={get done(){return ready && stage.large},get stage(){return stage},',
  'get game(){return g},studio,show,stopLoop,render,perform,',
  'advance(seconds){for(let i=0;i<Math.round(seconds/STEP);i++){',
  'visual+=STEP;hud.update(STEP);g.step();fx.update(STEP*(g.stop?.36:1));cam=camera.follow(g,v,fx,STEP)',
  '}render()}};', 'boot();', '})();'
].join('\n'));
  assert.notEqual(source === original, true);
  const copy = path.join(work, name);
  fs.writeFileSync(copy, source);
  return copy;
}

async function open(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: lang });
  await page.context().setOffline(true);
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => { throw error; });
  await page.addInitScript(() => {
    let seed = 7011931;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    Date.now = () => 1800000000000;
  });
  const copy = instrument(lang === 'en' ? 'kitty-rumble-en.html' : '猫咪大作战.html');
  await page.goto(pathToFileURL(copy).href);
  await page.waitForFunction(() => !!window.capture?.done);
  await page.evaluate(() => { capture.stopLoop(); capture.render(); });
  assert.equal(await page.title(), lang === 'en' ? 'Kitty Rumble' : '猫咪大作战');
  return page;
}

function closeup({ width, height, lesson, frame, yaw, pitch, distance, focus }) {
  const { studio, stage, show } = capture;
  const { viewAt } = Paw;
  const cv = stage.canvas;
  cv.width = width;
  cv.height = height;
  show('drill');
  const dr = studio.practice;
  dr.reset(lesson);
  dr.act('swipe');
  let taps = 0;
  for (let i = 0; i < frame; i++) {
    if (dr.state === 'go' && taps < 4 && dr.elapsed > .192 + taps * .251) {
      dr.act('swipe');
      taps++;
    }
    dr.step(1 / 90);
  }
  const g = dr.g;
  const [a, b] = g.cats;
  const x = g.pair?.cx ?? (a.x + b.x) / 2;
  const z = g.pair?.cz ?? (a.z + b.z) / 2;
  const d = distance * Math.cos(pitch);
  const eye = [x - Math.sin(yaw) * d, focus + Math.sin(pitch) * distance, z + Math.cos(yaw) * d];
  const cam = viewAt(width, height, eye, yaw, pitch, .45, width * .5, height * .5);
  stage.draw(g, cam, dr.elapsed, studio.fx);
  return cv.toDataURL('image/jpeg', .95).split(',')[1];
}
async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.XD_QUALITY_BROWSER,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']
  });
  try {
    const hero = await open(browser, 'zh-CN');
    const landscape = await hero.evaluate(closeup, {
      width: 1800, height: 810, lesson: 0, frame: 17,
      yaw: 1.42, pitch: .092, distance: 1.38, focus: .385
    });
    fs.writeFileSync(path.join(out, 'clinch.jpg'), Buffer.from(landscape, 'base64'));
    await hero.close();
    for (const lang of ['zh-CN', 'en']) {
      const page = await open(browser, lang);
      const shot = async name => {
        const file = path.join(out, name + '-' + lang + '.jpg');
        await page.screenshot({ path: file, quality: 93, animations: 'disabled' });
        console.log(path.basename(file));
      };
      await page.evaluate(() => capture.render());
      await shot('rooftop');
      await page.evaluate(() => {
        capture.perform('attack', 1);
        capture.advance(.78);
      });
      await shot('tussle');
      await page.evaluate(() => {
        capture.advance(1.16);
      });
      await shot('impact');
      await page.evaluate(() => {
        capture.show('drill');
        const dr = capture.studio.practice;
        dr.reset(2);
        dr.act('swipe');
        for (let i = 0; i < 185; i++) {
          if ([18, 38, 59, 80].includes(i)) dr.act('swipe');
          dr.step(1 / 90);
        }
        dr.act('study');
        if (!capture.studio.isReview) throw Error('Sparring clip unavailable');
        const s = capture.studio;
        s.act('rate-0.25');
        s.act('play');
        s.time = .591;
        capture.render();
      });
      await shot('replay');
      await page.evaluate(() => {
        capture.show('coats');
        const s = capture.studio;
        s.act('skin-5');
        s.act('tab-4');
        s.act('trait-4');
        capture.render();
      });
      await shot('portrait');
      await page.evaluate(() => {
        capture.studio.act('tab-0');
        capture.render();
      });
      await shot('studio');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
