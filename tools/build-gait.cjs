/* Build a bilingual, offline WebGL gait viewer using the shipped game rig. */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const game = path.join(root, 'catcity-3d');
const lab = path.join(root, 'gait');
const media = {};
for (const key of 'city tabby floor brick wood paint roof cracks bump cat'.split(' ')) {
  const name = key === 'cat' ? 'cat.bin' : key + '.webp';
  const mime = key === 'cat' ? 'application/octet-stream' : 'image/webp';
  media[name] = 'data:' + mime + ';base64,' + fs.readFileSync(path.join(game, name)).toString('base64');
}
const scripts = ['window.GAIT_FILES=' + JSON.stringify(media) + ';'];
let html = fs.readFileSync(path.join(lab, 'index.html'), 'utf8')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' +
    fs.readFileSync(path.join(lab, 'style.css'), 'utf8') + '\n</style>')
  .replace(/<script defer src="([^"]+)"><\/script>\s*/g, (_, src) => {
    assert(/^(?:\.\.\/)?[a-z-]+\.js$/.test(src), 'Unexpected script');
    scripts.push(fs.readFileSync(path.join(src.startsWith('../') ? game : lab, path.basename(src)), 'utf8'));
    return '';
  });
assert.equal(scripts.length, 9);
const bundle = scripts.map(s => '<script>\n' + s.replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
html = html.replace('</body>', () => bundle + '\n<!--\n' +
  fs.readFileSync(path.join(game, 'CREDITS.txt'), 'utf8') + '\n-->\n</body>');
const file = path.join(root, 'kitty-rumble-gait.html');
fs.writeFileSync(file, html);
console.log('Gait Lab', path.basename(file), fs.statSync(file).size);
