import {retrieve,passages} from './retrieve.js'
import {topics} from './guides.js'

let engine, loading, active=false, running=false, controller
let progress = 0
const localModel = ()=>import('../../model.js')

export function showAssistant({t,en,warning,esc,icon}) {
  const app = document.getElementById('app')
  const server = document.documentElement.hasAttribute('data-server')
  const cloud = document.documentElement.dataset.cloud
  const endpoint = server ? './api/ask' : cloud ? cloud + '/api/ask' : ''
  let online = Boolean(endpoint) && localStorage.getItem('sana.mode')==='online'
  const examples = [t('ရင်ပူရင် ညဘက် ဘာဂရုစိုက်ရမလဲ','What helps with heartburn at night?'),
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
      <p>${t('အင်တာနက်မရှိချိန်မှာ လမ်းညွှန်ထဲက အဖြေကို ရွေးပေးဖို့ SmolLM2 ကို သုံးနိုင်ပါတယ်။ Model မရှိလည်း လမ်းညွှန်တွေ ဖတ်နိုင်ပါတယ်။','SmolLM2 can select an answer offline. You can read all five guides without downloading it.')}</p>
      <small>SmolLM2 360M · 271 MB · Hugging Face</small>
      <button id="model" class="wide"></button><small id="modelStatus" role="status"></small>
      </article>
      ${warning()}
      <small>${t('လက္ခဏာအားလုံးကို မသိနိုင်ပါ။ ရောဂါရှာဖွေခြင်းနဲ့ ဆေးညွှန်းပေးခြင်း မပြုပါ။','This tool can miss warning signs. It cannot diagnose or prescribe treatment.')}</small>
    </div></section>`
  const form = document.getElementById('askForm')
  const q = document.getElementById('question')
  const result = document.getElementById('reply')
  const status = document.getElementById('modelStatus')
  const toggle = document.getElementById('model')
  const mode = document.getElementById('mode')
  const on = document.getElementById('online')
  const off = document.getElementById('offline')
  const privacy = document.getElementById('privacy')
  const label = ()=> {
    on.disabled = !endpoint || running || Boolean(loading)
    off.disabled = running || Boolean(loading)
    on.setAttribute('aria-pressed',String(online))
    off.setAttribute('aria-pressed',String(!online))
    privacy.textContent = online ?
      t('မေးခွန်းနဲ့ ဘာသာစကားကိုသာ Sana server ဆီ ပို့ပါမယ်။ ကိုယ်ရေးအချက်အလက် မထည့်ပါနဲ့။ Model ဒေါင်းစရာ မလိုပါ။','Only your question and language go to the Sana server. Leave out personal details. No model download needed.') :
      t('မေးခွန်းကို ဒီစက်မှာပဲ ရှာပါတယ်။ AI မရှိသေးရင် လမ်းညွှန်မှာ ရှာပေးမယ်။','Questions stay on this device. Guide search works without a model.')
    if(!endpoint) privacy.textContent+=' '+t('Online server မချိတ်ရသေးပါ။','Online service is not connected.')
    toggle.closest('article').hidden=online
    mode.textContent = online ? 'Online · FastAPI' : active ? 'Offline · SmolLM2' : t('လမ်းညွှန် ရှာရန်','Guide search')
    toggle.textContent = active ? t('Model ဖျက်မယ်','Remove model') : loading ?
      (progress===100?t('ပြင်ဆင်နေပါတယ်…','Loading…'):t('ရပ်မယ်','Cancel')+' · '+progress+'%') :
      t('AI ဒေါင်းလုဒ်လုပ်ရန်','Download AI')
    toggle.disabled = Boolean(running || (loading && progress===100))
    form.querySelector('button').disabled=running
  }
  label()
  async function enable() {
    if(loading) return loading
    progress=0
    controller=new AbortController()
    loading=(async()=>{
      engine=await localModel()
      await engine.start(n=>{progress=n;label()},controller.signal)
      active=true
    })()
    label()
    try {await loading}
    catch(e) {
      if(e.name!=='AbortError') status.textContent=t('AI မရပါ။ နေရာလွတ်နဲ့ အင်တာနက် စစ်ပါ။ လမ်းညွှန်ကို သုံးနိုင်ပါတယ်။','Model unavailable. Check storage and connection. Guides still work.')
    } finally {
      loading=null
      label()
      window.dispatchEvent(new Event('sana-model'))
    }
  }
  if(loading || running) window.addEventListener('sana-model',label,{once:true})
  toggle.onclick=async()=>{
    if(loading) {controller.abort();return}
    status.textContent=''
    if(active) {
      if(!confirm(t('ဒီစက်က AI model ကို ဖျက်မလား။','Remove the downloaded model?'))) return
      await engine.remove()
      active=false
      label()
    } else await enable()
  }
  function resume() {
    if(online || active || loading || !('caches' in window)) return
    localModel().then(m=>m.saved()).then(saved=>{
      if(saved && form.isConnected && !active && !online && !running) enable()
    }).catch(()=>{})
  }
  function selectMode(value) {
    if(running || loading || online===value) return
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
    const text=q.value.trim()
    if(!text||running) return
    const found=retrieve(text)
    if(found.kind==='urgent') {
      result.innerHTML=`<div role="alert">${warning()}<b>${t('ဆေးဘက်ဆိုင်ရာ အကူအညီ အမြန်ရယူပါ။','Get medical help promptly.')}</b></div>`
      result.scrollIntoView({block:'nearest'})
      return
    }
    if(found.kind==='outside') {
      result.innerHTML=`<article>${t('ဒီမေးခွန်းအတွက် လမ်းညွှန် မရှိသေးပါ။ ဆရာဝန်နဲ့ တိုင်ပင်ပါ။','No guide covers this question. Ask a clinician.')} <a href="#guides">${t('လမ်းညွှန်','Guides')} →</a></article>`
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
    result.scrollIntoView({block:'nearest'})
  }
}
