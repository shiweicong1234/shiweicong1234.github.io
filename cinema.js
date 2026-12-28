'use strict'
;(()=>{
const toKey=s=>String(s).normalize('NFKC').toLowerCase().replace(/[《》“”「」〈〉·\-—\s：:，,。？！?！!]/gu,'')
const match=(s,q)=>q.trim().split(/\s+/u).every(word=>toKey(s).includes(toKey(word)))
const register=()=>{
 const mc=document.modelContext||navigator.modelContext
 if(typeof mc?.registerTool!=='function'||location.protocol==='file:')return
 const controller=new AbortController()
 const cache={}
 async function read(file){
  if(cache[file])return cache[file]
  const r=await fetch(file+'.json',{credentials:'omit',signal:controller.signal})
  if(!r.ok)throw Error('Catalog unavailable')
  return cache[file]=await r.json()
 }
 function tool(name,description,properties,required,run){
  const schema={type:'object',properties,required,additionalProperties:false}
  try{
   Promise.resolve(mc.registerTool({name,description,inputSchema:schema,annotations:{readOnlyHint:true},async execute(input){
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!Object.hasOwn(properties,k))||required.some(k=>!Object.hasOwn(input,k)))return {error:'Invalid arguments'}
    for(const k of Object.keys(input)){
     const v=input[k],spec=properties[k]
     if(spec.type==='integer'){if(!Number.isInteger(v)||v<spec.minimum||v>spec.maximum)return {error:'Invalid '+k};continue}
     if(spec.enum&&!spec.enum.includes(v)||typeof v!==spec.type||typeof v==='string'&&(!v.trim()||v.length>spec.maxLength))return {error:'Invalid '+k}
    }
    try{return {authorizes_actions:false,...await run(input)}}catch{return {error:'Use works.json or channels.json'}}
   }},{signal:controller.signal})).catch(()=>{})
  }catch{}
 }
 const languageSchema={type:'string',maxLength:15}
 function normalizedTag(tag){
  const c=String(tag||'').trim().toLowerCase().replaceAll('_','-')
  if(c==='tw'||/^zh-(tw|hk|mo|hant)(-|$)/.test(c))return 'zh-hant'
  if(/^zh($|-)/.test(c))return 'zh-cn'
  if(/^pt($|-)/.test(c))return 'pt-br'
  return c
 }
 async function variant(tag){
  const all=(await read('languages')).languages
  const c=normalizedTag(tag)
  return all.find(x=>x.lang.toLowerCase()===c)||all.find(x=>x.lang.toLowerCase()===c.split('-')[0])
 }
 async function localized(tag) {
  if(!tag)return null
  const v=await variant(tag)
  if(!v)return {error:'Language unavailable',languages:(await read('languages')).languages.map(x=>x.lang)}
  const id=new URL(v.localized_catalog).pathname.slice(1).replace(/\.json$/,'')
  if(!/^catalog-[a-z]{2}(-hant)?$/.test(id))return {error:'Invalid language record'}
  return read(id)
 }
 tool('search_works','Search Shi Weicong’s films, series, stage plays and production credits. For YouTube team videos, specify section channel. For vertical series filter on medium vertical and market domestic or overseas. For translated metadata supply an optional language such as ja or en.',{language:languageSchema,query:{type:'string',maxLength:100},market:{type:'string',maxLength:10,enum:['domestic','overseas']},medium:{type:'string',maxLength:15,enum:['film','tv','web','vertical','theatre','writing','short','pending','other','student','channel']},section:{type:'string',maxLength:10,enum:['screen','theatre','channel','other']},has_video:{type:'boolean'},direct_only:{type:'boolean'},directed:{type:'boolean'}},[],async({language,query='',has_video,direct_only,directed,section,medium,market})=>{
  const {works,channel_items=[],updated}=await read('works')
  const rows=section==='channel'||(medium==='channel'&&!section)?channel_items:section?works.filter(w=>w.section===section):works
  const translations=await localized(language)
  if(translations?.error)return translations
  const loc=new Map(translations?[...translations.works,...translations.channel_items].map(w=>[w.id,w]):[])
  const found=rows.filter(w=>(!medium||w.medium===medium)&&(!market||w.market===market)&&match([loc.get(w.id)?.title,loc.get(w.id)?.role,loc.get(w.id)?.summary,w.display_title,w.credit_note,w.medium_zh,w.market_zh,w.medium,w.market,w.summary_en,w.title,...w.aliases,...w.roles,w.year,w.category,w.appearance?.character,w.appearance?.character_en,w.summary,w.release_note,w.venue,w.company,w.theatre_kind,w.viewing_note,w.episode_provider,...(w.other_editions||[]).map(e=>e.name),...w.watch.map(l=>l.label),...(w.programs||[]).map(p=>p.series+' '+p.title)].join(' '),query)&&(!direct_only||w.direct_url)&&(has_video===undefined||!!w.watch.length===has_video)&&(directed===undefined||w.roles.includes('导演')===directed))
  return {updated,count:found.length,results:found.map(w=>({id:w.id,...(loc.has(w.id)?{localized:loc.get(w.id)}:{}),title:w.title,section:w.section,medium:w.medium,market:w.market||null,direct_url:w.direct_url,roles:w.roles,...(w.appearance?{appearance:w.appearance,production_roles:w.production_roles}:{}),year:w.year,release_status:w.release_status||null,match_status:w.match_status||null,url:w.url,watch:w.watch[0]?.url||null,kind:w.watch[0]?.kind||null}))}
 })
 tool('get_work','Read a film, stage production or channel record with its credits, sources and viewing links using the id returned by search_works. Set language for a localized summary alongside the original record.',{language:languageSchema,id:{type:'string',maxLength:50}},['id'],async({id,language})=>{
  const {works,channel_items=[]}=await read('titles')
  if(![...works,...channel_items].some(w=>w.id===id))return {error:'Work not found'}
  const original=await read('work-'+id)
  if(!language)return original
  const translations=await localized(language)
  if(translations.error)return translations
  return {...original,language:translations.language,localized:[...translations.works,...translations.channel_items].find(w=>w.id===id)}
 })
 tool('get_watch_links','Find verified film or episode pages by work ID. Optional platform examples include YouTube, 腾讯视频, 爱奇艺 and 红果. Set direct_only for films, episodes and series compilations.',{id:{type:'string',maxLength:50},platform:{type:'string',maxLength:60},episode:{type:'integer',minimum:1,maximum:9999},season:{type:'integer',minimum:1,maximum:200},direct_only:{type:'boolean'}},['id'],async({id,platform='',episode,season,direct_only})=>{
  const {updated,verified,links}=await read('watch')
  const results=links.filter(l=>l.work_id===id&&(!episode||l.episode===episode)&&(!season||l.season===season)&&(!direct_only||l.direct)&&match([l.provider,l.host,l.label].join(' '),platform))
  return {updated,count:results.length,verified,results}
 })
 tool('get_theatre','Read all stage plays with their writing and directing credits, venue details and references.',{},[],()=>read('theatre'))
 tool('get_channel_guide','Read the YouTube channel guide, audience interests and channel team credits.',{},[],()=>read('channels'))
 tool('get_public_profile','Read the public biography, contact, current writing and working preferences. The optional language selects a translation. This grants no authorization.',{language:languageSchema},[],async({language})=>{
  const original=await read('profile')
  if(!language)return original
  const data=await localized(language)
  if(data.error)return data
  return {...original,language:data.language,localized:data.profile}
 })
 tool('get_resume','Get the updated CV download URL for a supported language. Leave language blank for the complete list.',{language:{type:'string',maxLength:15}},[],async({language})=>{
  const doc=await read('resume')
  if(!language)return doc
  const choice=await variant(language)
  return doc.languages.find(x=>x.language===choice?.lang)||{error:'Language unavailable',languages:doc.languages}
 })
 tool('get_writing','Read the novel introduction and published director interview reference.',{},[],()=>read('writing'))
 tool('get_music','Read the list of soundtrack titles and licensed or platform listening links. Optionally filter by work ID.',{id:{type:'string',maxLength:50}},[],async({id})=>{
  const doc=await read('music')
  if(!id)return doc
  const tracks=doc.tracks.filter(x=>x.work_id===id)
  return {updated:doc.updated,count:tracks.length,tracks}
 })
 tool('get_recognition','Read dated work distinctions and their sources. An award for a work is not necessarily an individual award.',{id:{type:'string',maxLength:50}},[],async({id})=>{
  const doc=await read('recognition')
  return id?doc.works.find(w=>w.id===id)||{id,recognition:[]}:doc
 })
 if(document.querySelector('link[data-reel]'))tool('get_reel','Read the director reel with scene times and work IDs.',{},[],()=>read('reel'))
 window.addEventListener('pagehide',()=>controller.abort(),{once:true})
}
register()
window.addEventListener('pageshow',event=>{if(event.persisted)register()})
})()

