/* Browser acceptance checks for the two localized gait viewer layouts.
 * --images refreshes the README stills in docs/images. */
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.XD_QUALITY_PLAYWRIGHT || 'playwright-core');
const root = path.resolve(__dirname, '..');
const file = pathToFileURL(path.join(root, 'kitty-rumble-gait.html')).href;
const temp = path.join(root, '.taptap-dev', 'gait-qa');
fs.mkdirSync(temp, { recursive:true });
async function main() {
  const b = await chromium.launch({
    executablePath: process.env.XD_QUALITY_BROWSER,
    args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio']
  });
  try {
    const p = await b.newPage({ viewport: {width:1240, height:780}, locale:'zh-CN', reducedMotion:'reduce' });
    const errors = [];
    p.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    p.on('console', m => { if(m.type()==='error'){errors.push(m.text()); console.error(m.text().slice(0,200));} });
    await p.context().setOffline(true);
    await p.goto(file);
    await p.locator('#wait').waitFor({state:'hidden',timeout:14000});
    const click = s => p.locator(s).click({timeout:4000});
    const snapshot = async (w,h,lang) => {
      await p.setViewportSize({width:w,height:h});
      await p.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
      });
      const result = await p.evaluate(() => ({
        html:document.documentElement.lang,
        at:document.querySelector('#phase').textContent,
        size:[document.documentElement.scrollWidth,innerWidth],
        overflow:[...document.querySelectorAll('button,aside,header,nav,.player,.stats,.segments')]
          .filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.id || el.className || el.textContent),
        rows:document.querySelectorAll('[data-paw]').length,
        width:document.querySelector('#cat').width,
        error:document.querySelector('#cat').getContext('webgl2').getError()
      }));
      const name = path.join(temp,lang + '-' + w + '.jpg');
      await p.screenshot({path:name,fullPage:true,quality:94});
      console.log(lang, w, result.at, result.size, result.overflow);
      assert.equal(result.html,lang);
      assert.equal(result.size[0],result.size[1]);
      assert.equal(result.rows,4);
      assert(result.width>200 && result.error===0);
      assert.deepEqual(result.overflow,[]);
      if (w===1240 && process.argv.includes('--images')) {
        await p.locator('main').screenshot({path:path.join(root,'docs/images/gait-'+lang+'.jpg'),quality:93});
      }
    };
    for (const lang of ['zh-CN','en']) {
      if (lang==='en') await click('#lang');
      for (const [w,h] of [[1240,780],[980,738],[760,880],[390,844],[320,568]]) await snapshot(w,h,lang);
    }
    for (const [name,lag] of [['stalk','33.94%'],['walk','37.18%'],['trot','43.30%']]) {
      await click('[data-clip="'+name+'"]');
      assert.equal(await p.locator('#lag').innerText(),lag);
      await click('[data-paw="RH"]');
      assert.equal(await p.locator('#phase').innerText(),'50.0%');
      await click('#next');
      assert(parseFloat(await p.locator('#phase').innerText())>50);
      await click('#prev');
      await click('[data-paw="LH"]');
      assert.equal(await p.locator('#phase').innerText(),'0.0%');
    }
    await click('#spots');
    assert.equal(await p.locator('#spots').getAttribute('aria-pressed'),'false');
    await click('#orbit');
    await click('[data-rate=".25"]');
    await click('#play');
    await p.waitForFunction(() => parseFloat(document.querySelector('#phase').textContent)>3);
    await click('#play');
    assert.deepEqual(errors,[]);
    console.log('Gait Lab offline controls OK');
  } finally {
    await b.close();
  }
}
main().catch(e => { console.error(e);process.exitCode=1; });
