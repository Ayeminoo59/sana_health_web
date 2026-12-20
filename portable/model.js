import { Wllama } from '@wllama/wllama'

const base = document.documentElement.hasAttribute('data-server')
  ? 'https://ayeminoo59.github.io/sana_health_web/weights-v1/'
  : new URL('./weights-v1/',location.href).href
const key = 'sana-model-135m-q40-v1'
const oldKey = 'sana-model-2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'
const oldUrl = 'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/7be6f65f1db715fe5dc5a4634c0d459b4eed42ec/SmolLM2-360M-Instruct-Q4_K_M.gguf'
const size = 91893088
const step = 4 * 1024 * 1024
const hashes = [
  "0cfc21d80a50f8842d4575c18ff5561a55759f88d3a0968a9a05c20e58b1d499",
  "8723ad2051cadd0db36c338a63406074b4c2ea2f6789053a76a16f05cc8c37db",
  "b651937a5881fcbcffba6a70272affcf67bdfbefe03bd721537344eaddcfdd2b",
  "ee798d43b0d47e0c2763f356077a0c98e1c9da57c73b6178e36575039f51aae7",
  "7f933f7f3bf47333b637097dc613e88302badae234089b8bed683b2f85f63333",
  "2372007167bcdf7466311fd8d9eca0ddea2ccc55c66ccbc97361a2cebd0c448b",
  "083ba40a2ad815999cef38f531d8a767810996aa18008e31bdb38c047f1632c4",
  "32617e81c451b77d5d1ed34995789fa4284d1d488108728a1439f393baaa7c4c",
  "3d70c9234d7d0e9251a9fc1e2c115478f776ae27db8d6f508c7777ad321f7c9e",
  "b7364508e50cea6dd9ea91ecba705e409da8e3da6e69c3b40bc9fae026961f52",
  "fa8ff7aa3317e8dd00f5e04b52803485e915c8c0d1671b0eb17f9d2d528b6dd3",
  "09fba5cfc2614294558ac796cf353a6faa84e9d26207fb4c6265a6f21e061b40",
  "813fe2e8b954cff1bd786b7f92ccd92aaf17ffc0072903844a903f28cdc9de32",
  "4592d43405851dc7ade27404cab58c581606185a82c7ecf67046d095f8f0477d",
  "aaa5a2433f776699c363123d86a34f539609e3e4d30c85c8da701f4fbc56c009",
  "e27f7d2b93f1b8613096745d3e078ee0695f66bd526fe267ebfe506d74aad257",
  "0715723813796ce04d2d18a0acd2748b5d7bdf405333c0ce3e3b66d9dc4d3cbe",
  "58c97a85ffa635c30b19ea7dcc1f1e9b96cce14be906c001927609aef1e64820",
  "47dbcfc266346ce3463885292a3793105e8981d544a180ba124feec7d01adbe7",
  "6e3570ba2be66ea8d90b3dc0d5dbca7c178d25895eaebb09b938c4a17e0b1fd6",
  "388dd01306056c8312e94b94c953692ff0bb9363e8dc29b628d8d4d868b032bd",
  "67b223a75dacd330fc21c90f5638dc4c22e2b7b4e42ea8ad19b0afdacdf494bb"
]
const part = i=>base+String(i).padStart(2,'0')+'.bin'
let llm

// Read small slices to keep WebKit from buffering the entire model.
function modelStream(parts) {
  return {size:parts.reduce((n,part)=>n+part.size,0), stream(){
    let index=0, cursor=0
    return new ReadableStream({async pull(controller){
      if(index===parts.length) return controller.close()
      const blob=parts[index]
      const bytes=await blob.slice(cursor,cursor+262144).arrayBuffer()
      if(!bytes.byteLength) throw Error('integrity')
      cursor+=bytes.byteLength
      if(cursor===blob.size) {index++;cursor=0}
      controller.enqueue(new Uint8Array(bytes))
    }})
  }}
}

async function storage() {
  try {return await caches.open(key)}
  catch {throw Error('storage')}
}

export async function inventory() {
  const cache = await storage()
  if(await caches.has(oldKey) && await (await caches.open(oldKey)).match(oldUrl)) return {name:'360M',count:1,total:1}
  const keys = new Set((await cache.keys()).map(r=>r.url))
  const count=hashes.filter((_,i)=>keys.has(part(i))).length
  return {name:count===hashes.length?'135M':'',count,total:hashes.length}
}

export async function saved() {
  return (await inventory()).name || null
}

export async function unload() {
  const current = llm
  llm = null
  if(current) await current.exit()
}

export async function remove() {
  await unload()
  await caches.delete(key)
  await caches.delete(oldKey)
}

async function valid(blob,i) {
  if(blob.size!==Math.min(step,size-i*step)) return false
  const hash = await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===hashes[i]
}

async function download(i,signal,update) {
  const start=i*step, end=Math.min(size,start+step)
  for(let attempt=0;attempt<3;attempt++){
    const ctrl=new AbortController()
    const stop=()=>ctrl.abort()
    signal.addEventListener('abort',stop,{once:true})
    let timer
    const reset=()=>{clearTimeout(timer);timer=setTimeout(stop,45000)}
    try {
      if(signal.aborted) throw new DOMException('Cancelled','AbortError')
      reset()
      const res=await fetch(part(i),{signal:ctrl.signal,
        cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
      if(res.status!==200) {
        await res.body?.cancel()
        throw Error('network')
      }
      const reader=res.body.getReader()
      const pieces=[]
      let count=0
      while(true) {
        const {value,done}=await reader.read()
        if(done) break
        reset()
        count+=value.length
        if(count>end-start) {await reader.cancel();throw Error('integrity')}
        pieces.push(value)
        update(start+count)
      }
      const blob=new Blob(pieces)
      if(!await valid(blob,i)) throw Error('integrity')
      return blob
    } catch(err) {
      if(signal.aborted) throw new DOMException('Cancelled','AbortError')
      if(attempt===2) throw Error(err.message==='integrity'?'integrity':'network')
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort',stop)
    }
  }
}

async function prepare(progress,signal,file,allowDownload) {
  const cache=await storage()
  if(file && file.size!==size) throw Error('integrity')
  if(!file && await caches.has(oldKey)) {
    const old=await (await caches.open(oldKey)).match(oldUrl)
    if(old) return [[await old.blob()],'360M']
  }
  const pieces=[]
  const update=n=>progress(Math.min(99,Math.floor(100*n/size)))
  for(let i=0;i<hashes.length;i++){
    if(signal.aborted) throw new DOMException('Cancelled','AbortError')
    const cached=await cache.match(part(i))
    let blob=cached && await cached.blob()
    if(!blob || !await valid(blob,i)){
      if(!allowDownload && !file) {
        if(cached) await cache.delete(part(i))
        throw Error('integrity')
      }
      if(file){
        blob=file.slice(i*step,(i+1)*step)
        if(!await valid(blob,i)) throw Error('integrity')
      } else blob=await download(i,signal,update)
      try {await cache.put(part(i),new Response(blob))}
      catch {throw Error('storage')}
    }
    pieces.push(blob)
    update((i+1)*step)
  }
  return [pieces,'135M']
}

export async function start(progress, signal, file, allowDownload=true) {
  if(llm) return saved()
  if(!window.isSecureContext || !window.crypto?.subtle || !window.WebAssembly) throw Error('unsupported')
  const [model,name]=await prepare(progress,signal,file,allowDownload)
  if(signal.aborted) throw new DOMException('Cancelled','AbortError')
  progress(100)
  let engine,wasmUrl
  let stage='wasm'
  try {
    // Read the cached engine here so the worker can start without a network.
    const response=await fetch(new URL('./wllama.wasm?v=529c780d',import.meta.url))
    if(!response.ok) throw Error('Missing engine')
    const bytes=await response.arrayBuffer()
    if(!WebAssembly.validate(bytes)) throw Error('Invalid WebAssembly.Module')
    wasmUrl=URL.createObjectURL(new Blob([bytes],{type:'application/wasm'}))
    stage='worker'
    engine = new Wllama({'single-thread/wllama.wasm':wasmUrl},
      {logger:{debug(){}, log(){}, warn(){}, error(){}}})
    stage='load'
    await engine.loadModel([modelStream(model)], {n_threads:1, n_ctx:768, n_batch:64})
    llm = engine
    return name
  } catch(error) {
    if(engine) await engine.exit().catch(()=>{})
    const detail=String(error?.message || error).replace(/https?:\/\/\S+|blob:\S+/g,'').slice(0,200)
    const code=stage==='wasm' || /Memory64|WebAssembly.Module|CompileError/i.test(detail) ? 'wasm' : 'runtime'
    throw Object.assign(Error(code),{detail:stage+' · '+detail})
  } finally {
    if(wasmUrl) URL.revokeObjectURL(wasmUrl)
  }
}

// Only allow a verbatim passage from the retrieved context. Translate by ID,
// so the model never has to invent medical wording in either language.
export async function answer(question, passages) {
  const choices = passages.map(p => p.en)
  const context = choices.map((s,i)=>i+'. '+s).join('\n')
  const prompt = '<|im_start|>system\nSelect the best answer by number.<|im_end|>\n<|im_start|>user\n'+context+'\nQuestion: '+question.replace(/[<>]/g,'').slice(0,150)+'<|im_end|>\n<|im_start|>assistant\n'
  const grammar = 'root ::= ' + choices.map((_,i)=>'"'+i+'"').join(' | ') + '\n'
  const result = await llm.createCompletion(prompt,{nPredict:1,sampling:{temp:0,grammar}})
  if(!/^[0-5]$/.test(result) || !passages[result]) throw Error('unverified')
  return passages[result]
}
