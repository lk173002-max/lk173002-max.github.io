// 미리보기용 간단 서버: node tools/serve.js
const http=require("http"),fs=require("fs"),path=require("path");
const root=path.resolve(__dirname,"..");
const T={".html":"text/html;charset=utf-8",".css":"text/css",".js":"text/javascript",".json":"application/json",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml"};
http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split("?")[0]);if(p.endsWith("/"))p+="index.html";const f=path.join(root,p);
if(!f.startsWith(root))return s.writeHead(403).end();fs.readFile(f,(e,d)=>{if(e)return s.writeHead(404).end("404");s.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream"});s.end(d);});}).listen(5173,()=>console.log("http://localhost:5173"));
