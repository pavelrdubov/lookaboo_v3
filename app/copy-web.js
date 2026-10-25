/* Копирует сайт (index.html, css, js, img, иконки) в app/www — эти файлы лежат внутри приложения,
   поэтому оно работает и без интернета (кроме погоды). Запускается перед каждой сборкой: npm run sync */
const fs=require('fs'), path=require('path');
const ROOT=path.resolve(__dirname,'..'), OUT=path.join(__dirname,'www');
const ITEMS=['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','css','js','img'];
const SKIP=new Set(['_new']);                         // необработанные картинки в приложение не идут
fs.rmSync(OUT,{recursive:true,force:true}); fs.mkdirSync(OUT,{recursive:true});
function copy(src,dst){
  const st=fs.statSync(src);
  if(st.isDirectory()){ if(SKIP.has(path.basename(src)))return; fs.mkdirSync(dst,{recursive:true});
    for(const f of fs.readdirSync(src))copy(path.join(src,f),path.join(dst,f)); }
  else fs.copyFileSync(src,dst);
}
for(const it of ITEMS)copy(path.join(ROOT,it),path.join(OUT,it));
/* в приложении страница не заходит под строку состояния Android: без viewport-fit=cover система сама даёт отступ */
const ix=path.join(OUT,'index.html'); fs.writeFileSync(ix,fs.readFileSync(ix,'utf8').replace(', viewport-fit=cover',''));
console.log('www готов:',fs.readdirSync(OUT).join(', '));
