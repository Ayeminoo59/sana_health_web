let database

function open() {
  if(!database) database = new Promise((resolve,reject)=>{
    const req = indexedDB.open('sana-diary', 1)
    req.onupgradeneeded = ()=>req.result.createObjectStore('entries',{keyPath:'id',autoIncrement:true})
    req.onsuccess = ()=>resolve(req.result)
    req.onerror = ()=>reject(req.error)
  })
  return database
}

export async function deviceApi(path, method='GET', data={}) {
  if(path==='session') return {username:'device',now:new Date().toISOString()}
  const db = await open()
  return new Promise((resolve,reject)=>{
    const tx = db.transaction('entries',method==='GET'?'readonly':'readwrite')
    const store = tx.objectStore('entries')
    const id = Number(path.split('/')[1])
    let request
    if(method==='GET') request=store.getAll()
    else if(method==='DELETE') request=store.delete(id)
    else if(method==='PUT') request=store.put({...data,id})
    else if(method==='POST' && path==='entries') request=store.add(data)
    else throw Error('invalid')
    tx.onabort = ()=>reject(tx.error)
    tx.oncomplete = ()=>resolve(method==='GET' ?
      request.result.sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id) : request.result)
  })
}

let installPrompt
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault()
  installPrompt=e
})
export async function install(t,modal) {
  if(installPrompt) {
    const prompt=installPrompt
    installPrompt=null
    await prompt.prompt()
    return
  }
  const cached = navigator.serviceWorker?.controller
  modal.innerHTML = `<div class="row"><h2>Sana Health AI</h2><button data-act="close" aria-label="Close">✕</button></div>
    <p>${t('ဒီစက်ရဲ့ browser မှာပဲ မှတ်တမ်းတွေ သိမ်းပါတယ်။ Browser data ဖျက်ရင် မှတ်တမ်းတွေပါ ပျက်နိုင်ပါတယ်။','Entries stay in this browser. Clearing site data can erase them. Install before you start a diary.')}</p>
    <p><b>Android</b> · Chrome → ⋮ → Install app</p>
    <p><b>iPhone / iPad</b> · Safari → Share → Add to Home Screen</p>
    <p><b>Mac</b> · Safari → File → Add to Dock</p>
    <small>${cached?t('လမ်းညွှန်တွေကို အင်တာနက်မရှိလည်း ဖတ်နိုင်ပါပြီ။','Offline guides ready.'):t('HTTPS သို့မဟုတ် localhost မှ ဖွင့်ပြီး ပြန်စမ်းပါ။','Use HTTPS or localhost and reload to check offline access.')}</small>`
  modal.showModal()
}
