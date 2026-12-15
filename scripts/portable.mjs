// Optional local review file. Run after npm run build. The full films still
// open on the original providers. No masters are copied or redistributed.
import { build } from 'esbuild'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { extname } from 'node:path'
import { aboutPhotos } from '../src/data/photos.mjs'
import { films, resume } from '../src/data/catalog.mjs'
import { projectScreens } from '../src/data/projectScreens.mjs'

const clubFiles=(await readdir('dist/assets/dimes')).filter(f=>/\.(webp|png|mp3)$/.test(f))
const files=[...projectScreens.map(s=>s.src),...clubFiles.map(f=>'/assets/dimes/'+f),'/mark.svg',...films.map(f=>f.preview).filter(Boolean),resume,'/assets/clients/ALABAMA.jpg',...aboutPhotos.map(p=>p.src),
  ...films.filter(f=>f.poster.startsWith('/')).map(f=>f.poster)]
const mime={'.mp4':'video/mp4','.png':'image/png','.mp3':'audio/mpeg','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.pdf':'application/pdf'}
const data={}
for (const path of files) data[path]=[mime[extname(path)],(await readFile('dist'+path)).toString('base64')]
const {outputFiles}=await build({
  entryPoints:['src/main.jsx'],bundle:true,format:'iife',write:false,minify:true,
  outfile:'bundle.js',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}
})
const cssName=(await readdir('dist/assets')).find(f=>f.endsWith('.css'))
const css=await readFile('dist/assets/'+cssName,'utf8')
const script=outputFiles[0].text.replace(/<\/script/ig,'<\\/script')
if(script.includes('./index.css')) throw new Error('Unexpected external CSS import in review build')
const init=`window.__camickFiles={};
function unpack(data){
  const bytes=atob(data),out=new Uint8Array(bytes.length)
  for(let i=0;i<bytes.length;i++)out[i]=bytes.charCodeAt(i)
  return out
}
for(const [key,[type,body]] of Object.entries(${JSON.stringify(data)})){
  window.__camickFiles[key]=URL.createObjectURL(new Blob([unpack(body)],{type}))
}`
const head=(await readFile('index.html','utf8')).split('</head>')[0].replace(/<link [^>]+>/g,'')
await writeFile(process.argv[2]||'dist/Camick-2027.html',
  head+'<style>'+css+'</style></head><body><div id="root"></div><script>'+init+'\n'+script+'</script></body></html>')
