/* Bind only to this machine. No account, telemetry or publishing. */
const {createServer}=require('node:http'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../catcity-3d');
const browserMotion=fs.readFileSync(path.join(__dirname,'browser-motion.js'),'utf8');
const types={css:'text/css',html:'text/html',js:'text/javascript',webp:'image/webp',png:'image/png',jpg:'image/jpeg',json:'application/json',bin:'application/octet-stream',gz:'application/octet-stream',mp3:"audio/mpeg",ogg:'audio/ogg'};
createServer((req,res)=>{
 let route=req.url.split('?')[0];
 if(route==='/')route='/index.html';
 if(route==='/gait'||route==='/gait/'){
  if(route==='/gait'){res.writeHead(302,{Location:'/gait/'+req.url.slice(route.length)});res.end();return}
  route='/gait/index.html'
 }
 const isGait=/^\/gait\/(?:index\.html|style\.css|stride\.js|viewer\.js)$/.test(route);
 if(route==='/favicon.ico'){res.writeHead(204);res.end();return}
 let ext=route.split('.').pop();
 if((!isGait&&!/^\/(?:locales\/)?[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(route))||!Object.hasOwn(types,ext)){
  res.writeHead(404);res.end();return
 }
 fs.readFile(isGait?path.join(__dirname,'..',route):path.join(dir,route),(err,data)=>{
  if(err){res.writeHead(404);res.end();return}
  if(route==='/gyro.js')data=Buffer.from(data.toString('utf8')+'\n'+browserMotion);
  res.writeHead(200,{'Content-Type':types[ext],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Length':data.length});
  res.end(data)
 })
}).listen(Number(process.env.PORT)||8794,'127.0.0.1',function(){
 const base='http://127.0.0.1:'+this.address().port;
 console.log('Local play',base+'/?lang=zh-CN');
 console.log('Gait Lab  ',base+'/gait/');
});
