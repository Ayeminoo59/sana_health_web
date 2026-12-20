import {retrieve,passages,normalize} from './retrieve.js'
import {topics} from './guides.js'

let engine, loading, active=false, running=false, controller
let progress = 0, modelName='', failure='', parts=0, total=0, checking=false, unknown=false
const localModel = ()=>import('../../model.js?v=529c780d')

export function showAssistant({t,en,warning,esc,icon}) {
  const app = document.getElementById('app')
  const server = document.documentElement.hasAttribute('data-server')
  const cloud = document.documentElement.dataset.cloud
  const endpoint = server ? './api/ask' : cloud ? cloud + '/api/ask' : ''
  let online = Boolean(endpoint) && localStorage.getItem('sana.mode')==='online'
  const examples = [t('ဝမ်းပျော့','Soft stool'),t('အစာမကြေ','Indigestion'),
    t('ဝမ်းချုပ်ရင် ဘာစားရမလဲ','What can I eat for constipation?'),
    t('ပျို့နေရင် ရေဘယ်လိုသောက်ရမလဲ','How can I drink water when nauseated?')]
  app.innerHTML = `<section class="ask-layout">
    <div>
      <div class="question-title"><div class="badge">${icon('ask')}</div><div>
      <h1>${t('Sana ကို မေးမယ်','Ask Sana')}</h1>
      <small>${t('လူကြီးများအတွက် အစာခြေကျန်းမာရေး လမ်းညွှန်','Digestive health information for adults')}</small></div></div>
      <article class="composer">
        <div class="mode-switch" role="group" aria-label="AI mode">
          <button id="online" ${endpoint?'':'disabled'}>Online</button>
          <button id="offline">Offline</button>
        </div>
        <p id="privacy"></p>
        <form id="askForm">
          <label for="question">${t('ဘာမေးချင်လဲ။','What would you like to know?')}</label>
          <textarea id="question" rows="3" maxlength="240" required placeholder="${examples[0]}"></textarea>
          <div class="row"><small id="mode"></small><button class="primary">${t('မေးမယ်','Ask')}${icon('arrow')}</button></div>
        </form>
        <div class="samples">${examples.map((s,i)=>`<button data-sample="${i}">${s}</button>`).join('')}</div>
      </article>
      <div id="reply" role="status"></div>
    </div>
    <div class="support">
      <article><h2>${icon('lock')}${t('စက်ပေါ်က AI','On-device AI')}</h2>
      <p>${t('အင်တာနက်မရှိချိန်မှာ လမ်းညွှန်ထဲက အဖြေကို ရွေးပေးဖို့ SmolLM2 ကို သုံးနိုင်ပါတယ်။ Model မရှိလည်း လမ်းညွှန်တွေ ဖတ်နိုင်ပါတယ်။','SmolLM2 can select an answer offline. You can read all eight guides without downloading it.')}</p>
      <strong id="modelState" role="status"></strong>
      <small id="modelInfo"></small>
      <button id="model" class="wide"></button><small id="modelStatus" role="status"></small>
      <details id="modelSettings" hidden><summary>${t('သိမ်းထားတဲ့ဖိုင် စီမံရန်','Manage saved files')}</summary>
      <button id="resetModel">${t('AI model ဖျက်မယ်','Remove saved model')}</button></details>
      </article>
      ${warning()}
      <small>${t('လက္ခဏာအားလုံးကို မသိနိုင်ပါ။ ရောဂါရှာဖွေခြင်းနဲ့ ဆေးညွှန်းပေးခြင်း မပြုပါ။','This tool can miss warning signs. It cannot diagnose or prescribe treatment.')}</small>
    </div></section>`
  const form = document.getElementById('askForm')
  const q = document.getElementById('question')
  const result = document.getElementById('reply')
  const status = document.getElementById('modelStatus')
  const toggle = document.getElementById('model')
  const reset = document.getElementById('resetModel')
  const state = document.getElementById('modelState')
  const settings = document.getElementById('modelSettings')
  const mode = document.getElementById('mode')
  const on = document.getElementById('online')
  const off = document.getElementById('offline')
  const privacy = document.getElementById('privacy')
  const label = ()=> {
    on.disabled = !endpoint || running || checking || Boolean(loading)
    off.disabled = running || checking || Boolean(loading)
    on.setAttribute('aria-pressed',String(online))
    off.setAttribute('aria-pressed',String(!online))
    privacy.textContent = online ?
      t('မေးခွန်းနဲ့ ဘာသာစကားကိုသာ Sana server ဆီ ပို့ပါမယ်။ ကိုယ်ရေးအချက်အလက် မထည့်ပါနဲ့။ Model ဒေါင်းစရာ မလိုပါ။','Only your question and language go to the Sana server. Leave out personal details. No model download needed.') :
      t('မေးခွန်းကို ဒီစက်မှာပဲ ရှာပါတယ်။ AI မရှိသေးရင် လမ်းညွှန်မှာ ရှာပေးမယ်။','Questions stay on this device. Guide search works without a model.')
    if(!endpoint) privacy.textContent+=' '+t('Online server မချိတ်ရသေးပါ။','Online service is not connected.')
    toggle.closest('article').hidden=online
    document.getElementById('modelInfo').textContent=modelName==='360M'?'SmolLM2 360M · 271 MB':'SmolLM2 135M · 92 MB'
    const saved=Boolean(modelName)
    const opening=loading && (saved || progress===100)
    state.textContent = checking ? t('ဖိုင် စစ်နေပါတယ်…','Checking saved files…')
      : unknown ? t('ဖိုင် စစ်မရသေးပါ','File status unknown')
      : active ? t('✓ သိမ်းပြီးပါပြီ · AI သုံးနိုင်ပါပြီ','✓ Saved · AI ready')
      : saved || opening ? t('✓ ဒီစက်မှာ သိမ်းပြီးပါပြီ','✓ Saved on this device')
      : loading ? t('ဒေါင်းနေပါတယ်','Downloading')
      : parts ? t('တစ်စိတ်တစ်ပိုင်း သိမ်းထားပါတယ်','Partly saved')+' · '+parts+'/'+total
      : t('ဒီစက်မှာ မသိမ်းရသေးပါ','Not saved on this device')
    state.dataset.saved=String(saved || Boolean(opening))
    status.textContent=active ? t('အင်တာနက်မလိုဘဲ မေးနိုင်ပါပြီ။','Ask questions without internet.')
      : opening ? t('သိမ်းထားတဲ့ဖိုင်နဲ့ AI ဖွင့်နေပါတယ်…','Starting AI from saved files…')
      : loading ? t('ဒီစာမျက်နှာကို ဖွင့်ထားပါ။','Keep this page open.') : failure
    mode.textContent = online ? 'Online · FastAPI' : active ? 'Offline · SmolLM2' : t('လမ်းညွှန် ရှာရန်','Guide search')
    toggle.hidden=Boolean(active || opening || checking)
    toggle.textContent = loading ? t('ရပ်မယ်','Pause')+' · '+progress+'%'
      : unknown ? t('ပြန်စစ်မယ်','Check again')
      : saved ? t('AI ပြန်ဖွင့်မယ်','Start saved AI')
      : parts ? t('ဆက်ဒေါင်းမယ်','Resume download')
      : t('AI ဒေါင်းလုဒ်လုပ်ရန်','Download AI')
    settings.hidden=Boolean(checking || loading || (!parts && !saved))
    reset.disabled=toggle.disabled=Boolean(running || checking || opening)
    form.querySelector('button').disabled=running
  }
  async function readFiles() {
    engine=await localModel()
    const files=await engine.inventory()
    unknown=false
    modelName=files.name
    parts=files.count
    total=files.total
  }
  async function enable(allowDownload) {
    if(loading) return loading
    failure=''
    progress=0
    controller=new AbortController()
    loading=(async()=>{
      engine=await localModel()
      modelName=await engine.start(n=>{progress=n;label()},controller.signal,null,allowDownload)
      active=true
    })()
    label()
    try {await loading}
    catch(e) {
      await readFiles().catch(()=>{unknown=true})
      const messages = {
        storage:t('သိမ်းရန် နေရာလွတ်နဲ့ browser ခွင့်ပြုချက်ကို စစ်ပါ။','Check free space and browser storage permissions.'),
        integrity:t('ဖိုင်မပြည့်စုံပါ။ ပြန်နှိပ်ပြီး ဆက်ဒေါင်းပါ။','The file is incomplete. Resume to repair it.'),
        network:t('လိုင်းပြတ်သွားပါတယ်။ အင်တာနက်စစ်ပြီး ဆက်ဒေါင်းပါ။','Download interrupted. Reconnect and resume the download.'),
        wasm:t('ဒီ browser မှာ AI ဖွင့်မရပါ။ Model မဖျက်ပါနဲ့။ Sana နဲ့ browser ကို အပ်ဒိတ်လုပ်ပါ။','This browser cannot run the AI engine. Keep the model and update Sana and your browser.'),
        runtime:t('AI မဖွင့်နိုင်သေးပါ။ ထပ်ဒေါင်းစရာ မလိုပါ။ တခြား tab တွေပိတ်ပြီး AI ပြန်ဖွင့်ပါ။','AI could not start. Close other tabs and retry. No download needed.'),
        unsupported:t('နောက်ဆုံးထွက် Safari သို့မဟုတ် Chrome မှာ HTTPS နဲ့ဖွင့်ပါ။','Use an updated Safari or Chrome over HTTPS.')
      }
      failure=e.name==='AbortError'?t('ရပ်ထားပါတယ်။ ပြန်နှိပ်ပြီး ဆက်ဒေါင်းပါ။','Paused. Resume when ready.'):messages[e.message]||t('AI ကို ဖွင့်မရပါ။ လမ်းညွှန်ကို သုံးနိုင်ပါတယ်။','Could not start AI. Guides are still available.')
      if(e.detail) failure+=' ['+e.detail+']'
    } finally {
      loading=null
      label()
      window.dispatchEvent(new Event('sana-model'))
    }
  }
  if(loading || running || checking) window.addEventListener('sana-model',label,{once:true})
  reset.onclick=toggle.onclick=async event=>{
    if(loading) {controller.abort();return}
    if(event.currentTarget===reset) {
      if(!confirm(t('ဒီစက်က AI model ကို ဖျက်မလား။','Remove the downloaded model?'))) return
      await engine.remove()
      failure=''
      unknown=false
      modelName=''
      parts=0
      settings.open=false
      active=false
      label()
    } else if(unknown) await resume()
    else await enable(!modelName)
  }
  async function resume() {
    if(online || active || loading || checking) return label()
    checking=true
    label()
    try {
      await readFiles()
      failure=''
    } catch {
      unknown=true
      failure=t('သိမ်းထားတဲ့ဖိုင် စစ်မရပါ။ Browser ရဲ့ storage ခွင့်ပြုချက်ကို စစ်ပါ။','Cannot check files. Check browser storage permissions.')
    } finally {
      checking=false
      label()
      window.dispatchEvent(new Event('sana-model'))
    }
    if(modelName && !failure && form.isConnected && !online && !running) enable(false)
  }
  function selectMode(value) {
    if(running || loading || checking || online===value) return
    online=value
    localStorage.setItem('sana.mode',online?'online':'offline')
    result.replaceChildren()
    q.value=''
    label()
    if(online && active) {
      active=false
      engine.unload().catch(()=>{})
    }
    resume()
  }
  on.onclick=()=>selectMode(true)
  off.onclick=()=>selectMode(false)
  resume()
  for (const b of app.querySelectorAll('[data-sample]')) b.onclick=()=>{
    q.value=examples[b.dataset.sample]
    q.focus()
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    const text=normalize(q.value)
    if(!text||running) return
    const found=retrieve(text)
    if(found.kind==='urgent') {
      result.innerHTML=`<div role="alert">${warning()}<b>${t('ဆေးဘက်ဆိုင်ရာ အကူအညီ အမြန်ရယူပါ။','Get medical help promptly.')}</b></div>`
      result.scrollIntoView({block:'nearest'})
      return
    }
    if(found.kind==='outside') {
      const reason = /ဆေး|ရောဂါ|ကလေး|dose|medic|drug|diagnos|child|baby/i.test(text)
        ? t('ဆေးညွှန်း၊ ရောဂါအမည်နဲ့ ကလေးအတွက် အကြံဉာဏ်ကို ဆရာဝန်ထံ မေးပါ။','Ask a clinician about diagnosis, medicine or children.')
        : t('လူကြီးတွေအတွက် အောက်က လက္ခဏာ ၈ မျိုးကို ရှင်းပြနိုင်ပါတယ်။ တစ်ခုရွေးကြည့်ပါ။','Choose one of the eight adult digestive health guides below.')
      result.innerHTML=`<article><p>${reason}</p><div class="samples">${topics.map((topic,i)=>`<button type="button" data-topic="${i}">${topic[Number(en)]}</button>`).join('')}</div></article>`
      for(const button of result.querySelectorAll('[data-topic]')) button.onclick=()=>{
        q.value=topics[button.dataset.topic][Number(en)]
        q.focus()
      }
      result.scrollIntoView({block:'nearest'})
      return
    }
    running=true
    label()
    result.textContent=t('လမ်းညွှန်ထဲမှာ ရှာနေပါတယ်…','Checking the guides…')
    const language=en?'en':'my'
    let selected=found.matches[0], source=t('လမ်းညွှန်','Guide search')
    try {
      if(!online && active) {
        selected=await engine.answer(text,found.matches)
        source='SmolLM2 · '+t('ဒီစက်ပေါ်မှာ','On device')
      } else if(online && endpoint) {
        result.textContent=t('Server နိုးလာဖို့ တစ်မိနစ်ခန့် ကြာနိုင်ပါတယ်။','The free server may take a minute to wake up.')
        const res=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({question:text,language}),signal:AbortSignal.timeout(95000)})
        if(!res.ok) throw Error('offline')
        const row=await res.json()
        const verified=found.matches.find(p=>p.id===row.id && p[language]===row.answer && p.url===row.source)
        if(!verified || row.kind!=='rag') throw Error('unverified')
        selected=verified
        source='Sana AI · Qdrant + LLM'
      }
    } catch {
      source=t('AI ချိတ်မရပါ။ လမ်းညွှန်မှ ရှာပေးထားပါတယ်။','AI unavailable · Guide search')
    } finally {
      running=false
      label()
      window.dispatchEvent(new Event('sana-model'))
    }
    const topic=topics[selected.topic]
    result.innerHTML=`<article><small>${source}</small><h2>${topic[Number(en)]}</h2>
      <p>${esc(selected[language])}</p>
      <p class="context">${passages.filter(p=>p.topic===selected.topic && p.id!==selected.id).map(p=>p[language]).join(' ')}</p>
      <a target="_blank" rel="noreferrer" href="${selected.url}">NHS · ${topic[1]} ↗</a></article>`
    for(const [i,guide] of topics.entries()) {
      if(i===selected.topic || !guide[2].test(text)) continue
      const row=passages.find(p=>p.topic===i)
      result.insertAdjacentHTML('beforeend',`<article><small>${t('လမ်းညွှန်','Guide search')}</small>
        <h2>${guide[Number(en)]}</h2><p>${guide[3+Number(en)]}</p>
        <a target="_blank" rel="noreferrer" href="${row.url}">NHS · ${guide[1]} ↗</a></article>`)
    }
    result.scrollIntoView({block:'nearest'})
  }
}
