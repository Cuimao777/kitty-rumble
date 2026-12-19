/* Build an offline edition of the same directory. Requires only Node's built-ins. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dest=path.resolve(__dirname,'..'),root=path.join(dest,'catcity-3d');
const read=(f,enc='utf8')=>fs.readFileSync(path.join(root,f),enc);
const data=f=>'data:'+(f.endsWith('.webp')?'image/webp':f.endsWith('.mp3')?'audio/mpeg':'application/octet-stream')+';base64,'+read(f,null).toString('base64');
const media=Object.fromEntries(['cat.bin','cat-light.bin','tabby.webp','city.webp','roof.webp','faces.webp','floor.webp','wood.webp','brick.webp','bump.webp','paint.webp','cracks.webp','meows.mp3','neon.mp3','pads.mp3','skyline.mp3'].map(f=>[f,data(f)]));
for(const tag of ['en','zh-CN'])media['locales/'+tag+'.json']=JSON.parse(read('locales/'+tag+'.json'));
let html=read('index.html').replace(/<link rel="preload".*?>\s*/g,'');
const sheet=read('style.css').replace('url("faces.webp")','url("'+media['faces.webp']+'")');
delete media['faces.webp'];
html=html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+sheet+'\n</style>');
const boot=['window.PAW_FILES='+JSON.stringify(media)+';'];
html=html.replace(/<script defer src="([^"]+)"><\/script>\s*/g,(_,f)=>{
 let s=read(f);
 if(f==='gyro.js')s+='\n'+fs.readFileSync(path.join(__dirname,'browser-motion.js'),'utf8');
 if(f==='xd-play.js')s=s.replace(/^ \* Copy this file.*$/m,'');
 if(f==='xd-i18n.js'){
  s=s.replace(/^\/\/.*?<script src=.*$/m,'');
  const key='var instance = createI18n({ window: window,';
  assert(s.includes(key));
  s=s.replace(key,key+' lang:new URLSearchParams(location.search).get("lang")||"zh-CN",fetch:async function(name){var d=window.PAW_FILES[name];return {ok:!!d,status:d?200:404,json:async function(){return d;}}},');
 }
 boot.push(s);
 return '';
});
const scripts=boot.map(s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n');
html=html.replace('</body>',()=>scripts+'\n<!--\n'+read('CREDITS.txt')+'\n-->\n</body>');
assert(boot.length===19);
assert(!html.includes('<script src=')&&!html.includes('<link rel="stylesheet"'));
// Keep both languages embedded. Only the initial locale and page title differ.
const defaultLocale='new URLSearchParams(location.search).get("lang")||"zh-CN"';
assert.equal(html.split(defaultLocale).length,2);
for (const [lang, name] of [['zh-CN','猫咪大作战.html'],['en','kitty-rumble-en.html']]) {
 const title=media['locales/'+lang+'.json']._meta.title;
 const page=html.replace('<html lang="zh-CN">','<html lang="'+lang+'">')
   .replace(/<title>[^<]*<\/title>/,'<title>'+title+'</title>')
   .replace(defaultLocale,defaultLocale.replace('"zh-CN"',JSON.stringify(lang)));
 const output=path.join(dest,name);
 fs.writeFileSync(output,page,'utf8');
 console.log('Offline file',name,fs.statSync(output).size);
}
