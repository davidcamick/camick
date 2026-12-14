import { mkdir, copyFile } from 'node:fs/promises'
await copyFile('CNAME','dist/CNAME')
await copyFile('dist/index.html','dist/404.html')
for (const path of ['links','resume','events','video','contact','sfx']){
  await mkdir('dist/'+path,{recursive:true})
  await copyFile('dist/index.html','dist/'+path+'/index.html')
}
