import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {networkInterfaces} from 'node:os';
import {randomInt} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {act,join,room,view} from './game.js';

const assets=new Map();
for(const [url,path,mime] of [
 ['/','public/index.html','text/html; charset=utf-8'],
 ['/app.js','public/app.js','text/javascript'],
 ['/style.css','public/style.css','text/css'],
 ['/radios.svg','public/radios.svg','image/svg+xml'],
 ['/qr.js','node_modules/qrcode-generator/qrcode.js','text/javascript'],
 ['/display.woff2','node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2','font/woff2'],
 ['/body.woff2','node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','font/woff2']
])assets.set(url,[readFileSync(new URL(path,import.meta.url)),mime]);

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=()=>Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('');
const ttl=6*60*60*1000;
export function gameServer(){
 const rooms=new Map();
 function handle(a){
 const now=Date.now();
 if(['create','practice'].includes(a.type)){
 for(const [k,v] of rooms)if(now-v.active>ttl)rooms.delete(k);
 if(rooms.size>=500)throw new Error('Too many rooms. Try again later.');
 let id=code();
 while(rooms.has(id))id=code();
 const r=room(id,a.type==='practice');
 const m=join(r,r.solo?'You':a.name);
 r.active=now;
 rooms.set(id,r);
 return {token:m.token,state:view(r,m)};
 }
 const r=rooms.get(a.code);
 if(!r||now-r.active>ttl)return {gone:true,error:'Room not found. Check the code or start a new room.'};
 if(a.type==='join'){
 const m=join(r,a.name);
 r.active=now;
 return {token:m.token,state:view(r,m)};
 }
 const m=r.members.find(p=>p.token===a.token);
 if(!m)return {gone:true,error:'You are no longer in this room.'};
 r.active=now;
 if(a.type==='sync' && a.version===r.version)return {};
 if(a.type!=='sync'){
 if(a.version!==r.version)return {state:view(r,m),error:'Room updated. Check the board and try again.'};
 act(r,m,a);
 if(a.type==='leave'){
 if(!r.members.length)rooms.delete(r.code);
 return {left:true};
 }
 }
 return {state:view(r,m)};
 }
 return createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'");
 const url=req.url.split('?')[0];
 if(req.method==='GET' && assets.has(url)){
 const [data,mime]=assets.get(url);
 res.writeHead(200,{'Content-Type':mime});res.end(data);return;
 }
 if(url!=='/api'||req.method!=='POST'||req.headers['content-type']!=='application/json'){
 res.writeHead(404);res.end();return;
 }
 res.setHeader('Content-Type','application/json');
 try{
 let size=0;const chunks=[];
 for await (const chunk of req){
 size+=chunk.length;
 if(size>4096){res.writeHead(413);res.end();return;}
 chunks.push(chunk);
 }
 const action=JSON.parse(Buffer.concat(chunks).toString());
 if(!action||typeof action.type!=='string')throw new Error('Invalid request.');
 res.end(JSON.stringify(handle(action)));
 }catch(e){
 res.writeHead(400);res.end(JSON.stringify({error:e instanceof SyntaxError?'Invalid request.':e.message}));
 }
 });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT||3210);
 const host=process.env.HOST||'0.0.0.0';
 gameServer().listen(port,host,()=>{
 console.log('Paircast • Open the same Wi-Fi address on every device, including the host.');
 for(const group of Object.values(networkInterfaces())){
 for(const iface of group){
 if(host==='0.0.0.0' && iface.family==='IPv4' && !iface.internal)console.log('http://'+iface.address+':'+port);
 }
 }
 console.log('Local practice • http://127.0.0.1:'+port);
 });
}
