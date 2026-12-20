import { Wllama } from '@wllama/wllama'

const url = 'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/7be6f65f1db715fe5dc5a4634c0d459b4eed42ec/SmolLM2-360M-Instruct-Q4_K_M.gguf'
const digest = '2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'
const bytes = 270590880
const key = 'sana-model-' + digest
let llm

export async function saved() {
  return Boolean(await (await caches.open(key)).match(url))
}

export async function unload() {
  const current = llm
  llm = null
  if (current) await current.exit()
}

export async function remove() {
  await unload()
  await caches.delete(key)
}

export async function start(progress, signal) {
  if (llm) return
  const cache = await caches.open(key)
  let response = await cache.match(url)
  if (!response) {
    const download = await fetch(url, {signal, credentials:'omit', referrerPolicy:'no-referrer'})
    if (!download.ok) throw Error('download')
    const reader = download.body.getReader()
    const data = new Uint8Array(bytes)
    let pos = 0
    for (;;) {
      const {done, value} = await reader.read()
      if (done) break
      data.set(value, pos)
      pos += value.length
      progress(Math.floor(100 * pos / bytes))
    }
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
    if (pos !== bytes || Array.from(hash, b => b.toString(16).padStart(2,'0')).join('') !== digest)
      throw Error('model integrity')
    await cache.put(url, new Response(data))
    response = await cache.match(url)
  }
  progress(100)
  const engine = new Wllama({'single-thread/wllama.wasm':new URL('./wllama.wasm', location.href).href},
    {logger:{debug(){}, log(){}, warn(){}, error(){}}})
  try {
    await engine.loadModel([await response.blob()], {n_threads:1, n_ctx:1024, n_batch:64})
    llm = engine
  } catch (e) {
    await engine.exit().catch(()=>{})
    throw e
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
