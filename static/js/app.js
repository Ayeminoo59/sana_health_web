import {api as serverApi} from './client.js'
import {deviceApi, install} from './device.js'
import {showAssistant} from './ask.js'

const portable = document.documentElement.hasAttribute('data-portable')
const api = portable ? deviceApi : serverApi
import {topics} from './guides.js'
import {icon} from './icons.js'

const $ = id => document.getElementById(id)
const modal = $('modal')
const codes = ['pain','diarrhoea','vomiting','constipation','heartburn','other']
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let en = localStorage.getItem('sana.language') === 'en'
let user, records = [], offset = 0, timer, pending, busy = false
const t = (mm,eng) => en ? eng : mm
const name = code => topics[codes.indexOf(code)]?.[Number(en)] ?? t('အခြား','Other')
const severity = i => (en ? ['','Mild','Moderate','Severe'] : ['','အနည်းငယ်','အသင့်အတင့်','ပြင်းထန်'])[i]
const page = () => (portable ? ['diary','guides','ask'] : ['diary','guides']).includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home'
const now = () => new Date(Date.now()+offset+390*60000).toISOString().slice(0,16)
function dateLabel(day, options) {
  const d = new Date(day.slice(0,10)+'T12:00:00Z')
  if (en) return d.toLocaleDateString('en-GB',{timeZone:'UTC',...options})
  const weekday = ['တနင်္ဂနွေ','တနင်္လာ','အင်္ဂါ','ဗုဒ္ဓဟူး','ကြာသပတေး','သောကြာ','စနေ'][d.getUTCDay()]
  if (options.weekday === 'short') return ['နွေ','လာ','ဂါ','ဟူး','တေး','ကြာ','နေ'][d.getUTCDay()]
  const month = ['ဇန်နဝါရီ','ဖေဖော်ဝါရီ','မတ်','ဧပြီ','မေ','ဇွန်','ဇူလိုင်','ဩဂုတ်','စက်တင်ဘာ','အောက်တိုဘာ','နိုဝင်ဘာ','ဒီဇင်ဘာ'][d.getUTCMonth()]
  return (options.weekday ? weekday+'နေ့၊ ' : '') + month+' '+d.getUTCDate()+(options.year?', '+d.getUTCFullYear():'')
}
const dateTime = day => dateLabel(day,{day:'numeric',month:'short',year:'numeric'})+' · '+day.slice(11)
const add = () => `<button class="primary" data-act="add">${icon('plus')}${t('လက္ခဏာ မှတ်မယ်','Log a symptom')}</button>`
const badge = code => `<span class="badge ${code}">${icon(code)}</span>`
const warning = () => `<aside>${icon('info')}<div><strong>${t('အရေးပေါ်','Emergency')}</strong> · ${t('ရုတ်တရက် ဗိုက်အလွန်နာခြင်း၊ သွေးအန်ခြင်း၊ အစိမ်းရောင်အန်ခြင်း၊ ဝမ်းမည်းပျစ်ခြင်း၊ သွေးအများကြီးထွက်ခြင်း၊ ဝမ်းရော လေရော လုံးဝမသွားနိုင်ခြင်း သို့မဟုတ် အသက်ရှူခက်ခြင်းရှိရင် အရေးပေါ်ဆေးကုသမှု ချက်ချင်းခံယူပါ။','Seek emergency care now for sudden severe abdominal pain, bloody or green vomit, black sticky stools, heavy bleeding, inability to pass either stool or gas, or trouble breathing.')} <a href="https://www.nhs.uk/symptoms/stomach-ache/" target="_blank" rel="noreferrer">NHS ↗</a></div></aside>`

function toast(message) {
  clearTimeout(timer)
  $('toast').textContent = message
  $('toast').hidden = false
  timer = setTimeout(()=> $('toast').hidden = true, 4000)
}
function failure(error) {
  const messages = {
    expired:t('စာမျက်နှာကို ပြန်ဖွင့်ပြီး ဝင်ပါ။','Refresh the page and sign in again.'),
    credentials:t('အကောင့်အမည် သို့မဟုတ် စကားဝှက် မှားနေပါတယ်။','Incorrect username or password.'),
    taken:t('ဒီအမည်ကို သုံးထားပြီးပါပြီ။','This username is taken.'),
    format:t('အမည်နဲ့ စကားဝှက် သတ်မှတ်ချက်ကို စစ်ပါ။','Check the username and password requirements.'),
    limit:t('တစ်မိနစ်စောင့်ပြီး ပြန်စမ်းပါ။','Wait a minute before trying again.'),
    invalid:t('အချက်အလက်တွေ စစ်ပြီး ပြန်စမ်းပါ။','Check your details and try again.')
  }
  if(portable) {
    const msg = t('စက်ထဲမှာ သိမ်းမရပါ။ နေရာလွတ်နဲ့ browser ခွင့်ပြုချက်ကို စစ်ပါ။','Check browser storage and free space.')
    if(modal.open) $('error').textContent=msg
    else toast(msg)
    return
  }
  const msg = messages[error.message] || t('Server ချိတ်မရပါ။ ပြန်စမ်းပါ။','Cannot reach the server. Please try again.')
  if (modal.open) $('error').textContent = msg
  else toast(msg)
}
function session(data) {
  user = data.username
  offset = Date.parse(data.now) - Date.now()
}
function week() {
  const days = Array.from({length:7}, (_,i)=>new Date(Date.parse(now().slice(0,10))-(6-i)*86400000).toISOString().slice(0,10))
  const counts = days.map(d=>records.filter(r=>r.date.startsWith(d)).length)
  const max = Math.max(...counts,1)
  return `<article><h2>${icon('chart')}${t('၇ ရက်စာ အနှစ်ချုပ်','Last 7 days')}</h2>
    <div class="total"><b>${counts.reduce((a,b)=>a+b,0)}</b> ${t('ကြိမ် မှတ်ထားပါတယ်','entries logged')}</div>
    <div class="week">${days.map((day,i)=>`<div class="${i===6?'today':''}"><small>${counts[i]}</small><progress aria-label="${day}" max="${max}" value="${counts[i]}"></progress><small>${dateLabel(day,{weekday:'short'})}</small></div>`).join('')}</div></article>`
}
function list(rows) {
  if (!rows.length) return `<div class="empty">${icon('diary')}<b>${records.length?t('ကိုက်ညီတဲ့ မှတ်တမ်းမရှိပါ','No matching entries'):t('မှတ်တမ်း မရှိသေးပါ','No entries yet')}</b>
   ${records.length?'':user?add():`<button class="link" data-act="register">${t('မှတ်တမ်းသိမ်းဖို့ အကောင့်ဖွင့်ပါ','Create an account to start tracking')}${icon('arrow')}</button>`}</div>`
  return rows.map(r=>`<section class="entry">${badge(r.symptom)}<div class="details"><b>${name(r.symptom)}</b> <span class="level l${r.severity}">${severity(r.severity)}</span>
    <small>${dateTime(r.date)}</small><p>${esc(r.note)}</p></div>
    <button data-act="edit" data-id="${r.id}" aria-label="${t('ပြင်ရန်','Edit')}">${icon('edit')}</button>
    <button data-act="delete" data-id="${r.id}" aria-label="${t('ဖျက်ရန်','Delete')}">${icon('trash')}</button></section>`).join('')
}
function home() {
  return `<section class="hero"><div class="intro">
    <div class="date">${icon('calendar')}${dateLabel(now(),{weekday:'long',day:'numeric',month:'long'})}</div>
    <h1>${t('ဒီနေ့ နေကောင်းလား။','How are you feeling today?')}</h1>
    <p>${t('အစာအိမ်နဲ့ အူလမ်းကြောင်း ကျန်းမာရေးအတွက် နေ့စဉ် လက္ခဏာတွေကို မှတ်ထားပါ။','Keep track of digestive symptoms and see how your week unfolds.')}</p>${add()}</div></section>
    ${portable ? `<a class="ask-link" href="#ask">${icon('ask')}<div><b>${t('Sana ကို မေးမယ်','Ask Sana')}</b><small>${t('အစာခြေကျန်းမာရေးအကြောင်း မြန်မာ၊ English နှစ်ဘာသာနဲ့ မေးနိုင်ပါတယ်။','Ask about digestion in Burmese or English. See the source with each answer.')}</small></div>${icon('arrow')}</a>` : ''}
    <div class="row heading"><h2>${t('လက္ခဏာ လမ်းညွှန်','Symptom guides')}</h2><a class="link" href="#guides">${t('အားလုံးကြည့်ရန်','All guides')}${icon('arrow')}</a></div>
    <div class="tiles">${codes.slice(0,5).map(c=>`<button data-act="guide" data-code="${c}">${badge(c)}${name(c)}${icon('next')}</button>`).join('')}</div>
    <div class="columns"><article><div class="row"><h2>${icon('diary')}${t('နောက်ဆုံးမှတ်တမ်းများ','Recent entries')}</h2><a class="link" href="#diary">${t('အားလုံး','View all')}${icon('arrow')}</a></div>${list(records.slice(0,3))}</article>${week()}</div>`
}
function diary() {
  return `<div class="row heading"><h1>${t('ကျန်းမာရေးမှတ်တမ်း','Symptom diary')}</h1>${add()}</div>
  <article><div class="filters"><select id="filter" aria-label="Symptom"><option value="">${t('လက္ခဏာအားလုံး','All symptoms')}</option>${options()}</select>
    <select id="period" aria-label="Period"><option value="0">${t('အချိန်အားလုံး','All time')}</option><option value="7">${t('၇ ရက်','7 days')}</option><option value="30">${t('ရက် ၃၀','30 days')}</option></select>
    <button data-act="print" class="link">${icon('print')}${t('ပုံနှိပ် / PDF','Print / PDF')}</button></div>
    <small>${t('မြန်မာစံတော်ချိန်','Myanmar time')} (UTC+6:30)</small><div id="entries"></div></article>`
}
function filterDiary() {
  const since = Number($('period').value)
  const start = new Date(Date.parse(now().slice(0,10))-(since-1)*86400000).toISOString().slice(0,10)
  const rows = records.filter(r=>(!$('filter').value||r.symptom===$('filter').value)&&(!since||r.date>=start))
  $('entries').innerHTML = list(rows)
  document.querySelector('[data-act="print"]').disabled = !rows.length
}
function guides() {
  return `<div class="heading"><h1>${t('ကျန်းမာရေး လမ်းညွှန်','Digestive health guides')}</h1>
    <p>${t('လူကြီးများအတွက် အထွေထွေဗဟုသုတသာ ဖြစ်ပါတယ်။ ရောဂါရှာဖွေခြင်း မပြုပါ။','General education for adults. Search matches keywords and cannot diagnose symptoms.')}</p></div>
    <label class="search">${icon('search')}<input type="search" id="query" placeholder="${t('မြန်မာ၊ အင်္ဂလိပ်လို ရှာပါ','Search in English or Burmese')}"></label>
    ${warning()}<div id="results" class="guideGrid"></div>`
}
function search() {
  const q = $('query').value.trim()
  const risk = /သွေး|မည်း|မဲ|ပြင်း|အရမ်း|အလွန်|အသက်ရှ|အစိမ်း|ရင်ဘတ်|မသွား|မရဘူး|ရုတ်တရက်|blood|black|severe|sudden|breath|green|chest|cannot|can't/i.test(q)
  $('results').innerHTML = risk ? t('ဆေးဘက်ဆိုင်ရာအကူအညီ အမြန်ရယူပါ။','Seek prompt medical help.') :
    topics.map((topic,i)=>!q || topic[2].test(q) || topic[0].includes(q) || topic[1].toLowerCase().includes(q.toLowerCase()) ?
    `<article><h2>${badge(codes[i])}${name(codes[i])}</h2><p>${topic[3+Number(en)]}</p>
    <div class="row"><a href="https://www.nhs.uk/${topic[5]}/" target="_blank" rel="noreferrer">NHS ↗</a>
    <button class="link" data-act="add" data-code="${codes[i]}">${icon('plus')}${t('မှတ်မယ်','Log symptom')}</button></div></article>`:'').join('') ||
    t('ရှာမတွေ့ပါ။ စိုးရိမ်ရင် ဆရာဝန်နဲ့ တိုင်ပင်ပါ။','No matching guide. Consult a clinician if concerned.')
}
function render() {
  document.documentElement.lang = en?'en':'my'
  $('nav').innerHTML = [['home',t('ပင်မ','Home')],...(portable ? [['ask',t('မေးရန်','Ask Sana')]] : []),['diary',t('မှတ်တမ်း','Diary')],['guides',t('လမ်းညွှန်','Guides')]].map(([k,l])=>
    `<a href="#${k}" class="${page()===k?'active':''}">${icon(k==='guides'?'book':k)}${l}</a>`).join('')
  $('actions').innerHTML = `<button data-act="lang">${icon('globe')}${t('EN','မြန်မာ')}</button>
    ${portable ? `<button class="account" data-act="install">${icon("install")}${t("ထည့်ရန်","Install")}</button>` : `<button class="account" data-act="${user?'account':'login'}">${icon('person')}<span>${user?esc(user):t('ဝင်ရန်','Sign in')}</span></button>`}`
  if(page()==='ask') showAssistant({t,en,warning,esc,icon})
  else $('app').innerHTML = page()==='diary'?diary():page()==='guides'?guides():home()
  if(portable && page()==='diary') $('app').insertAdjacentHTML('afterbegin',`<small>${t('စမ်းသပ်မှတ်တမ်းသာ ထည့်ပါ။ ဒီ browser ထဲမှာ စာဝှက်မထားဘဲ သိမ်းပါတယ်။','Use sample data. Entries are saved without encryption in this browser.')}</small>`)
  if(page()==='diary') {
    $('period').onchange = $('filter').onchange = filterDiary
    filterDiary()
  }
  if(page()==='guides') {
    $('query').oninput = search
    search()
  }
  $('footer').innerHTML = `<span>© Sana Health</span><span>${t('ရောဂါစစ်ဆေးပေးခြင်း မပြုပါ။ စိုးရိမ်ရင် ဆရာဝန်နဲ့ တိုင်ပင်ပါ။','For education only. Talk to a clinician if concerned.')}</span>`
}
const options = selected => codes.map(c=>`<option value="${c}" ${c===selected?'selected':''}>${name(c)}</option>`).join('')
function popup(title, action, body, submit) {
  modal.innerHTML = `<form id="form" data-kind="${action}"><div class="row"><h2>${title}</h2>
  <button type="button" data-act="close" aria-label="Close">${icon('close')}</button></div>${body}
  <p id="error" role="alert"></p><button class="primary wide">${submit}</button></form>`
  if(!modal.open) modal.showModal()
}
function auth(register) {
  const login = t('အကောင့်ဝင်ရန်','Sign in'), create = t('အကောင့်ဖွင့်ရန်','Create account')
  popup(register?create:login,register?'register':'login',`
    <p>${t('ဒီစက်ရဲ့ MySQL ထဲမှာ သင့်မှတ်တမ်းကို သိမ်းပါမယ်။','Your diary is saved in MySQL on this computer.')}</p>
    <label>${t('အကောင့်အမည်','Username')}<input required name="username" autocomplete="username" pattern="[A-Za-z0-9_.\\-]{3,40}" minlength="3" maxlength="40" placeholder="e.g. sana_01"></label>
    <small>${t('အင်္ဂလိပ်စာလုံး၊ နံပါတ်၊ _ . - (၃ မှ ၄၀ လုံး)','3–40 letters (A–Z), numbers, dots, _ or -')}</small>
    <label>${t('စကားဝှက်','Password')}<input type="password" name="password" autocomplete="${register?'new':'current'}-password" minlength="8" maxlength="128" required></label>
    <small>${t('အနည်းဆုံး ၈ လုံး','At least 8 characters')}</small>
    <button class="link switch" type="button" data-act="${register?'login':'register'}">${register?t('အကောင့်ရှိပြီးသားလား။ ဝင်ရန်','Already registered? Sign in'):t('အကောင့်မရှိသေးဘူးလား။ အသစ်ဖွင့်ရန်','New to Sana? Create account')}</button>`,register?create:login)
}
function edit(r={}) {
  popup(r.id?t('မှတ်တမ်းပြင်မယ်','Edit entry'):t('လက္ခဏာ မှတ်မယ်','Log a symptom'),'entry',`
    ${portable?`<small>${t('စမ်းသပ်မှတ်တမ်းသာ ထည့်ပါ။ ဒီ browser ထဲမှာ စာဝှက်မထားဘဲ သိမ်းပါတယ်။','Use sample data. Saved without encryption in this browser.')}</small>`:''}
    <label>${t('လက္ခဏာ','Symptom')}<select name="symptom">${options(r.symptom)}</select></label>
    <label>${t('ဖြစ်ချိန် (မြန်မာစံတော်ချိန်)','When (Myanmar time)')}<input required name="date" type="datetime-local" value="${r.date||now()}" min="1900-01-01T00:00" max="${now()}"></label>
    <fieldset><legend>${t('ပြင်းထန်မှု','Severity')}</legend>
    ${[1,2,3].map(i=>`<label><input type="radio" name="severity" value="${i}" ${(r.severity||1)===i?'checked':''}><span>${severity(i)}</span></label>`).join('')}</fieldset>
    <div id="urgent"></div>
    <label>${t('မှတ်ချက် (မဖြစ်မနေ မလိုပါ)','Notes (optional)')}<textarea rows="3" maxlength="1500" name="note">${esc(r.note||'')}</textarea></label>`,t('သိမ်းမယ်','Save entry'))
  $('form').dataset.id = r.id || ''
  const check = ()=>$('urgent').innerHTML = $('form').elements.severity.value==='3'?warning():''
  $('form').onchange = check
  check()
}
function action(button) {
  const {act,id,code} = button.dataset
  const item = records.find(r=>r.id===Number(id))
  if(act==='install') install(t,modal)
  if(act==='lang') {en=!en;localStorage.setItem('sana.language',en?'en':'my');render()}
  if(act==='login'||act==='register') auth(act==='register')
  if(act==='account') popup(esc(user),'logout',`<p>${t('မျှဝေသုံးတဲ့စက်ဆိုရင် သုံးပြီးတိုင်း အကောင့်ထွက်ပါ။','Sign out after using a shared device.')}</p>`,t('အကောင့်ထွက်မယ်','Sign out'))
  if(act==='close') modal.close()
  if(act==='print') window.print()
  if(act==='guide') {
    history.pushState(null,'','#guides')
    render()
    $('query').value=name(code)
    search()
    window.scrollTo(0,0)
  }
  if(act==='add') {
    if(user) edit({symptom:code})
    else {pending=code||'pain';auth(true)}
  }
  if(act==='edit') edit(item)
  if(act==='delete') {
    popup(t('မှတ်တမ်းဖျက်မလား။','Delete entry?'),'delete',`<p>${name(item.symptom)} · ${dateTime(item.date)}</p><p>${t('ပြန်ယူလို့မရပါ။','This cannot be undone.')}</p>`,t('ဖျက်မယ်','Delete'))
    $('form').dataset.id=id
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-act]')
  if(button&&!busy) action(button)
})
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
modal.addEventListener('close',()=>{pending=null; if(!modal.open) modal.innerHTML=''})
modal.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy) return
  const form=e.target, {kind,id}=form.dataset
  const data=Object.fromEntries(new FormData(form))
  busy=true
  form.querySelector('.primary').disabled=true
  try {
    if(kind==='entry') {
      data.severity=Number(data.severity)
      await api(id?'entries/'+id:'entries',id?'PUT':'POST',data)
    } else if(kind==='delete') await api('entries/'+id,'DELETE')
    else session(await api(kind,'POST',data))
    const follow=pending
    pending=null
    modal.close()
    records=[]
    render()
    if(user) records=await api('entries')
    render()
    if(follow&&user) edit({symptom:follow})
    if(kind==='entry'||kind==='delete') toast(kind==='entry'?t('သိမ်းပြီးပါပြီ','Entry saved'):t('ဖျက်ပြီးပါပြီ','Entry deleted'))
  } catch(err) { failure(err) }
  finally {busy=false;form.querySelector('.primary').disabled=false}
})
window.addEventListener('hashchange',()=>{if(modal.open)modal.close();render();window.scrollTo(0,0)})
async function init(){
  if(portable && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(()=>toast(t('Offline သုံးရန် မပြင်ဆင်နိုင်ပါ။','Offline setup failed.')))

  try {
    session(await api('session'))
    if(user) records=await api('entries')
    render()
  } catch(err) { if(portable){render();failure(err);return} $('app').textContent=t('ချိတ်ဆက်မရပါ။ စာမျက်နှာပြန်ဖွင့်ပါ။','Connection failed. Reload to retry.');failure(err) }
}
init()
