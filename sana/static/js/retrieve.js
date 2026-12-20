import {topics,sourceUrl} from './guides.js'

export const urgent = /သွေး|မည်း|မဲ|ပြင်း|အရမ်း|အလွန်|အသက်ရှ|(?:အစိမ်း.*(?:အန်|အော့)|(?:အန်|အော့).*အစိမ်း)|ရင်ဘတ်|မသွား|မရဘူး|ရုတ်တရက်|ကိုယ်ဝန်|မသောက်နိုင်|မူးလဲ|blood|bleed|black|tarry|severe|sudden|breath|(?:green.*(?:vomit|sick|bile|puk|throw|threw)|(?:vomit|sick|bile|puk|throw|threw).*green)|chest|cannot|can't|can’t|pregnan|faint|collapse|unbearable|coffee ground|dehydrat|keep .*down|won.t stop|stuck|intense/i
export const excluded = /dose|dosage|medicine|tablet|drug|medication|antibiotic|mg\b|diagnos|child|baby|infant|toddler|ဆေး|ကလေး|ရောဂါ/i
const intents = [
  /drink|fluid|water|sip|ရေသောက်|ရေဓာတ်|သောက်/i,
  /eat|food|meal|fibre|fiber|စား|အစာ|အမျှင်/i,
  /night|sleep|bed|ညဘက်|အိပ်/i,
  /doctor|care|clinician|persist|daily|often|ဆရာဝန်|နေ့တိုင်း|မသက်သာ/i,
  /rehydrat|pharmac|ဓာတ်ဆား/i,
  /record|track|note|မှတ်/i
]
const tags = [[[5],[3],[3]],[[0],[4],[3]],[[0],[3]],[[0,1],[3]],[[1],[2],[3]],[[1],[3],[]],[[0],[2],[3]],[[],[5],[3]]]
const common = [...topics.map(t=>t[2]),...intents]
export const patterns = common.map(r=>r.source)
export const passages = topics.flatMap(([myName,enName,pattern,my,en,path],topic)=>{
  const mm = my.match(/[^။]+။/g).map(s=>s.trim())
  const sentences = en.match(/[^.]+\./g).map(s=>s.trim())
  if(mm.length!==sentences.length) throw Error('Missing translation')
  return sentences.map((line,i)=>({
    id:topic*10+i,topic,en:line,my:mm[i],label:enName,url:sourceUrl(path),
    vector:common.map((_,j)=>j===topic?3:Number(tags[topic][i].includes(j-topics.length)))
  }))
})

export function normalize(q) {
  return q.normalize('NFC').replace(/[\u200b-\u200d\ufeff]/g,'')
    .replace(/([\u1000-\u109f])\s+(?=[\u1000-\u109f])/g,'$1')
    .replace(/၀(?=မ်း)/g,'ဝ')
    .replace(/\s+/g,' ').trim()
}

export function retrieve(q) {
  q=normalize(q)
  if(urgent.test(q)) return {kind:'urgent'}
  if(excluded.test(q)) return {kind:'outside'}
  const vector = common.map((r,j)=>Number(r.test(q))*(j<topics.length?3:1))
  const matches = passages.filter(p=>vector[p.topic]).map(p=>{
    const dot = p.vector.reduce((s,x,i)=>s+x*vector[i],0)
    return {...p,score:dot/Math.hypot(...p.vector)}
  }).sort((a,b)=>b.score-a.score || a.id-b.id)
  const focused = matches.filter(p=>p.vector.some((v,j)=>j>=topics.length && v && vector[j]))
  return {kind:matches.length?'guide':'outside',matches:(focused.length ? focused : matches).slice(0,6)}
}
