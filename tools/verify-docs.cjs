/* Validate local references and release links without reaching the network. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkg = require('../package.json');
const game = require('../catcity-3d/game.json');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const repo = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
const tag = 'v' + pkg.version;
const download = repo + '/releases/download/' + tag + '/';
const files = [
  ['zh-CN', 'README.md', 'docs/ENGINEERING.zh-CN.md', 'kitty-rumble.html'],
  ['en', 'README.en.md', 'docs/ENGINEERING.en.md', 'kitty-rumble-en.html']
];
const images = new Set();
let checked = 0;
assert.equal(game.title, '猫咪大作战');
assert(read('catcity-3d/index.html').includes('<title>' + game.title + '</title>'));
for (const [locale, home, notes, offline] of files) {
  const gait = 'docs/GAIT.' + locale + '.md';
  const metadata = JSON.parse(read('catcity-3d/locales/' + locale + '.json'))._meta;
  const overview = read(home);
  assert(overview.includes(metadata.title));
  assert(overview.includes(locale === 'en' ? 'href="README.md"' : 'href="README.en.md"'));
  for (const asset of [offline, 'kitty-rumble-' + tag + '.zip', 'kitty-rumble-30s.mp4',
    'kitty-rumble-gait.html','kitty-rumble-gaits.zip']) {
    assert(overview.includes(download + asset), 'Missing release link ' + asset);
  }
  assert(overview.includes(notes));
  assert(read(notes).includes('../' + home));
  assert(overview.includes(gait));
  assert(read(gait).includes('../' + home));
  for (const file of [home, notes, gait]) {
    const content = read(file);
    if (file !== gait) assert(content.includes(pkg.homepage), 'Missing play link in ' + file);
    const localDir = path.dirname(path.join(root, file));
    const links = content.matchAll(/(?:\]\(|(?:href|src)=")([^"\s)]+)/g);
    for (const [, url] of links) {
      checked++;
      if (/^https?:\/\//.test(url)) {
        const parsed = new URL(url);
        if (parsed.protocol === 'http:') assert.equal(parsed.hostname, '127.0.0.1');
        continue;
      }
      const target = path.resolve(localDir, decodeURIComponent(url.split('#')[0]));
      const relative = path.relative(root, target).split(path.sep).join('/');
      assert(!relative.startsWith('../') && !path.isAbsolute(relative), 'Outside project ' + url);
      assert(fs.existsSync(target), file + ' points to a missing path ' + url);
      // Exact casing also matters on GitHub and Linux.
      let parent = root;
      for (const part of relative.split('/')) {
        assert(fs.readdirSync(parent).includes(part), 'Check path case ' + url);
        parent = path.join(parent, part);
      }
      if (relative.startsWith('docs/images/')) images.add(relative);
    }
  }
  for (const scene of ['rooftop','tussle','impact','portrait','studio','replay','gait']) {
    const file = 'docs/images/' + scene + '-' + locale + '.jpg';
    assert(images.has(file), 'Unused frame ' + file);
    assert(fs.readFileSync(path.join(root, file)).readUInt16BE(0) === 0xffd8, 'Invalid JPEG ' + file);
  }
  const plate = 'docs/images/stride-' + locale + '.webp';
  assert(images.has(plate));
  const raw = fs.readFileSync(path.join(root,plate));
  assert.equal(raw.toString('ascii',8,12),'WEBP');
  let frames = 0, time = 0;
  for (let i=12; i+8<=raw.length;) {
    const len = raw.readUInt32LE(i+4);
    if (raw.toString('ascii',i,i+4)==='ANMF') {
      frames++;
      time += raw.readUIntLE(i+20,3);
    }
    i += len + (len%2) + 8;
  }
  assert.equal(frames,48);
  assert(Math.abs(time-1600)<5,'Unexpected stride duration');
}
for (const name of ['clinch.jpg', 'taptap.svg', 'taptap.png']) {
  assert(images.has('docs/images/' + name));
}
console.log('Docs OK', { locales: files.length, references: checked, images: images.size, tag });
