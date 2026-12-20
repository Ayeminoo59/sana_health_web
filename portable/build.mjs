import {build} from 'esbuild'
import {mkdirSync,copyFileSync,cpSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const portableOnly = process.argv.includes('--pages')
const out = portableOnly ? 'pages' : 'dist'
mkdirSync(out,{recursive:true})
const runtime = 'node_modules/@wllama/wllama'
// Safari needs the wasm32 build. Keep the loader and binary in sync.
const wasm = readFileSync(runtime+'/esm/single-thread/wllama.wasm')
if (createHash('sha256').update(wasm).digest('hex') !== '529c780d43cb57cb9ac7ef4c42e16463afb0b2dec4ecaae9a6df8179c435fd71')
  throw Error('Expected the tested wasm32 build. Run npm ci --prefix portable.')
writeFileSync(out+'/wllama.wasm', wasm)
copyFileSync(runtime+'/LICENCE',out+'/wllama-license.txt')
await build({absWorkingDir:process.cwd(),entryPoints:['model.js'],bundle:true,format:'esm',minify:true,outfile:out+'/model.js'})
for (const dir of ['js','css','img']) cpSync('../sana/static/'+dir, out+'/static/'+dir,{recursive:true})
for (const file of ['index.html','manifest.webmanifest','180.png','192.png','512.png']) copyFileSync(file,out+'/'+file)
if (!portableOnly) writeFileSync(out+'/index.html',readFileSync('index.html','utf8').replace('data-portable','data-portable data-server'))
const cloud = process.env.SANA_CLOUD_URL
if (portableOnly && cloud) {
  if (!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(cloud)) throw Error('Invalid Render URL')
  writeFileSync(out+'/index.html',readFileSync('index.html','utf8').replace('data-portable',`data-portable data-cloud="${cloud}"`))
}
if (portableOnly) copyFileSync('update.html', out+'/update.html')
const files = readdirSync(out,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()&&!f.parentPath.endsWith('/weights-v1')&&f.name!=='sw.js'&&f.name!=='update.html').map(f=>f.parentPath.slice(out.length+1)+(f.parentPath===out?'':'/')+f.name).sort()
const worker = readFileSync('worker.js','utf8')
const hash = createHash('sha256').update(worker)
for(const f of files) hash.update(f).update(readFileSync(out+'/'+f))
writeFileSync(out+'/sw.js', 'const version = "sana-shell-'+hash.digest('hex').slice(0,16)+'"\nconst assets = '+JSON.stringify(files)+'\n'+worker)
const {passages,patterns,urgent,excluded}=await import('../sana/static/js/retrieve.js')
writeFileSync('corpus.json',JSON.stringify({passages,patterns,urgent:urgent.source,excluded:excluded.source},null,2))
