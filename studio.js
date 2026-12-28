/* All essential records, viewing links and media references are in the HTML.
   Enhancements below have no analytics, API, external scripts or background uploads. */
(() => {
  'use strict'
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s))
  const on = (node, event, handler, opts) => node?.addEventListener(event, handler, opts)
  const all = (s, fn) => $$(s).forEach(fn)
  const txt = (el, value) => { if (el) el.textContent = value }
  const data = JSON.parse($('#site-data').textContent)
  const smallMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const normal = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[《》“”「」〈〉·\-—\s：:，,。？！?！!]/gu,'')
  const root = document.documentElement
  root.classList.remove('no-js')
  root.classList.add('has-js')
  const viewer = $('.lightbox'), share = $('#share-dialog')
  let timeout
  function feedback(message) {
    const status = share.open ? $('.status',share) : $('#feedback')
    txt(status,message)
    clearTimeout(timeout)
    timeout = setTimeout(() => txt(status,''),2600)
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value)
      feedback(data.copied)
    } catch {
      const field = document.createElement('textarea')
      field.className = 'temp-field'
      field.value = value
      const parent = share.open ? share : document.body
      parent.append(field)
      field.select()
      if(document.execCommand('copy')) feedback(data.copied)
      else if(share.open) $('#shareurl').select()
      else feedback(value)
      field.remove()
    }
  }
  all('[data-copy]', b => on(b,'click',() => copy(b.dataset.copy)))
  all('.picker', el => {
    on(el,'toggle',()=> {
      if(el.open) all('.picker[open]', other => { if(other!==el) other.open = false })
    })
    on(el,'focusout', e => { if(e.relatedTarget && !el.contains(e.relatedTarget)) el.open=false })
  })
  on(document,'click', e => all('.picker[open]',el => { if(!el.contains(e.target)) el.open=false }))
  on(document,'keydown',e => {
    if(e.key==='Escape') all('.picker[open]',el => { el.open=false; $('summary',el).focus() })
  })
  const finder = $('#look')
  if(finder) {
    const cards = $$('.piece[data-title]').map(el=>[el,normal(el.dataset.title)])
    const toggles = $$('[data-filter]')
    function filter() {
      const words = finder.value.trim().split(/\s+/).map(normal).filter(Boolean)
      const enabled = toggles.filter(el=>el.getAttribute('aria-pressed')==='true').map(el=>el.dataset.filter)
      let count=0
      for(const [el,terms] of cards) {
        el.hidden = !(enabled.every(k=>el.dataset[k]==='1') && words.every(w=>terms.includes(w)))
        if(!el.hidden) count++
      }
      const filtering = !!(words.length || enabled.length)
      all('[data-category]',group=>{
        const visible=$$('.piece:not([hidden])',group).length
        group.hidden=!visible
        txt($('h2 sup',group),String(visible).padStart(2,'0'))
        all('.postergrid,.listing',g=>{g.hidden=!$('.piece:not([hidden])',g)})
      })
      all('.marketlinks a',a=>{a.hidden=Boolean($(a.hash)?.hidden)})
      all('.archive-page>.interval',a=>{a.hidden=filtering})
      txt($('#count'),count+' / '+cards.length)
      $('#noresults').hidden=count!==0
    }
    on(finder,'input',filter)
    toggles.forEach(b=>on(b,'click',()=>{
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed')!=='true')
      filter()
    }))
    on($('[data-reset]'),'click',()=>{
      finder.value=''
      toggles.forEach(b=>b.setAttribute('aria-pressed','false'))
      filter()
      finder.focus()
    })
    const q=new URLSearchParams(location.search).get('q')
    if(q) finder.value=q
    filter()
  }
  const curtain=dlg=>{
    if(!dlg.open) dlg.showModal()
    root.classList.add('in-dialog')
  }
  all('dialog',dlg=>{
    on(dlg,'close',()=>root.classList.toggle('in-dialog',!!$('dialog[open]')))
    on(dlg,'click',e=>{
      const r=dlg.getBoundingClientRect()
      if(e.target===dlg && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dlg.close()
    })
    on($('[data-close]',dlg),'click',()=>dlg.close())
  })
  let album=[], index=0
  function slide(delta) {
    index=(index+album.length+delta)%album.length
    const a=album[index], img=$('#big')
    img.src=a.href
    img.alt=a.dataset.caption
    txt($('.counter'),(index+1)+'  /  '+album.length)
    txt($('.lightcaption span'),a.dataset.caption)
    $('#bigopen').href=a.href
    all('[data-step]',b=>b.hidden=album.length<2)
  }
  all('[data-zoom]',a=>on(a,'click',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !viewer.showModal) return
    e.preventDefault()
    album=$$('[data-zoom]').filter(v=>v.dataset.zoom===a.dataset.zoom)
    index=album.indexOf(a)
    slide(0)
    curtain(viewer)
  }))
  all('[data-step]',b=>on(b,'click',()=>slide(Number(b.dataset.step))))
  on(viewer,'keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft') {
      e.preventDefault()
      slide((e.key==='ArrowRight'?1:-1)*(root.dir==='rtl'?-1:1))
    }
  })
  let touch
  on(viewer,'touchstart',e=>{touch=e.touches.length===1 && e.touches[0]},{passive:true})
  on(viewer,'touchend',e=>{
    if(!touch || e.touches.length) return
    const end=e.changedTouches[0], dx=end.clientX-touch.clientX
    if(Math.abs(dx)>56 && Math.abs(dx)>Math.abs(end.clientY-touch.clientY)*1.5) slide((dx<0?1:-1)*(root.dir==='rtl'?-1:1))
    touch=null
  },{passive:true})
  // QR data are generated from canonical public URLs at build time.
  function qr(str) {
    const [size,bits]=str.split('_'), n=Number(size), bytes=atob(bits)
    const c=document.createElement('canvas'), px=16
    c.width=c.height=(n+8)*px
    const g=c.getContext('2d')
    g.fillStyle='#fff'
    g.fillRect(0,0,c.width,c.height)
    g.fillStyle='#131510'
    for(let i=0;i<n*n;i++) if(bytes.charCodeAt(i>>3)&(128>>(i%8))) g.fillRect((i%n+4)*px,(Math.floor(i/n)+4)*px,px,px)
    return c.toDataURL('image/png')
  }
  let item
  function shareItem(pdf) {
    const title=pdf ? data.owner+' · '+data.resume+' (PDF)' : document.title
    const url=pdf ? data.pdf : data.url
    item={url,title}
    const u=encodeURIComponent(url),t=encodeURIComponent(title),both=encodeURIComponent(title+' '+url)
    const dest={
      weibo:'https://service.weibo.com/share/share.php?url='+u+'&title='+t,
      qzone:'https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url='+u+'&title='+t,
      x:'https://twitter.com/intent/tweet?text='+t+'&url='+u,
      fb:'https://www.facebook.com/sharer/sharer.php?u='+u,
      whatsapp:'https://wa.me/?text='+both,
      telegram:'https://t.me/share/url?url='+u+'&text='+t,
      linkedin:'https://www.linkedin.com/sharing/share-offsite/?url='+u,
      line:'https://social-plugins.line.me/lineit/share?url='+u,
      reddit:'https://www.reddit.com/submit?url='+u+'&title='+t,
      threads:'https://www.threads.net/intent/post?text='+both
    }
    all('[data-net]',a=>a.href=dest[a.dataset.net])
    txt($('#itemtitle'),title)
    txt($('.status',share),'')
    txt($('#share-title'),pdf?data.sharepdf:data.social)
    $('#shareurl').value=url
    $('#shareqr').src=$('#saveqr').href=qr(pdf?data.pdfqr:data.qrdata)
    $('#saveqr').download='Shi-Weicong-'+(pdf?'CV':document.body.dataset.view)+'-QR.png'
    $('[data-device]').hidden=!navigator.share
    $('.carddownload').hidden=pdf
    curtain(share)
  }
  all('[data-share]',b=>on(b,'click',()=>shareItem(b.dataset.share==='pdf')))
  on($('[data-copyurl]'),'click',()=>copy(item.url))
  on($('[data-copytext]'),'click',()=>copy(item.title+'\n'+item.url))
  on($('#shareurl'),'focus',e=>e.target.select())
  on($('[data-device]'),'click',async()=>{
    try { await navigator.share(item) }
    catch(e) { if(e.name!=='AbortError') await copy(item.url) }
  })
  const audio=$('#music-player'), video=$('#showreel')
  // Some static hosts serve the entire file with no byte ranges. In that case
  // browsers may report seekable=[0,0] even after the file has buffered.
  // Request a local blob only for the two short, user-selected audio tracks
  // and the reel when a time jump needs one. Never prefetch a third-party URL.
  const pending=new WeakMap(),prepared=new Map()
  function cancelJump(el){if(el)pending.delete(el)}
  function moveTo(el,pos,resume,ready=()=>{}){
    const token={}
    pending.set(el,token)
    const valid=()=>pending.get(el)===token
    function apply(){
      if(!valid())return
      const current=el.currentSrc||el.src
      const range=el.seekable
      if(pos>0&&/^https?:/.test(current)&&new URL(current).origin===location.origin &&
        /\/(?:screen-light\.mp3|teachers-opening\.mp3|reel\.mp4)$/.test(current)&&
        (!range.length||range.end(range.length-1)<.01)&&Number.isFinite(el.duration)){
        el.pause()
        el.setAttribute('aria-busy','true')
        if(!prepared.has(current)){
          const local=fetch(current,{credentials:'same-origin',redirect:'error'}).then(r=>{
            if(!r.ok)throw Error('media')
            return r.blob()
          }).then(blob=>URL.createObjectURL(blob))
          prepared.set(current,local)
        }
        prepared.get(current).then(src=>{
          if(!valid())return
          el.removeAttribute('aria-busy')
          el.src=src
          el.addEventListener('loadedmetadata',apply,{once:true})
          el.load()
        }).catch(()=>{
          prepared.delete(current)
          if(valid()){
            el.removeAttribute('aria-busy')
            feedback(data.wait)
            if(resume)el.play().catch(()=>el.focus())
          }
        })
        return
      }
      el.currentTime=pos
      ready()
      if(resume)el.play().catch(()=>el.focus())
    }
    if(el.readyState>0)apply()
    else {
      el.addEventListener('loadedmetadata',apply,{once:true})
      if(el.networkState!==HTMLMediaElement.NETWORK_LOADING)el.load()
    }
  }
  const range=$('#range'), level=$('#level'), titleLink=$('#track-title')
  const initialLink=titleLink?.getAttribute('href')
  const trackList={'teacher-intro':'teachers-opening.mp3','screen-light':'screen-light.mp3'}
  let selected='teacher-intro', scrub=false
  const memo=(k,v)=>{
    try {
      if(v===undefined) return sessionStorage.getItem('swc-'+k)
      sessionStorage.setItem('swc-'+k,v)
    } catch {}
  }
  audio.volume=Math.min(1,Math.max(0,Number(memo('level')??0.24)||0))
  if(level) level.value=audio.volume
  function playbackState() {
    const playing=!audio.paused && !audio.ended
    root.classList.toggle('playing',playing)
    all('[data-audio]',b=>{
      const active=playing && (!b.dataset.audio || selected===b.dataset.audio)
      const label=(b.dataset.audio||selected)==='screen-light'?data.cuetitle:data.trackname
      b.setAttribute('aria-pressed',String(active))
      b.setAttribute('aria-label',(active?data.pause:data.play)+' · '+label)
      b.title=b.getAttribute('aria-label')
      txt($('[data-playlabel]',b),active?data.pause:data.play)
    })
    all('[data-song]',li=>li.classList.toggle('chosen',li.id===selected))
  }
  function choose(id) {
    if(!(id in trackList) || !Object.hasOwn(trackList,id))return
    if(selected!==id) {
      cancelJump(audio)
      audio.removeAttribute('aria-busy')
      audio.pause()
      selected=id
      audio.src=trackList[id]
      if(range) range.value=0
      txt($('#elapsed'),'00:00')
    }
    const score=selected==='screen-light'
    if(titleLink) {
      $('.recordplayer').classList.toggle('score',score)
      titleLink.href=score?titleLink.dataset.scoreHref:initialLink
      txt(titleLink,score?data.cuetitle:data.trackname)
      txt($('.audio-info .eyebrow'),(score?data.score:data.soundtrack)+' · 00:45')
      const img=$('.record-cover img')
      if(!img.dataset.first)img.dataset.first=img.getAttribute('src')
      img.src=score?'reel-cover.webp':img.dataset.first
      img.alt=titleLink.textContent
      txt($('.record-cover b'),titleLink.textContent)
      txt($('.record-cover span'),score?'SCORE　/　2026':'OPENING　/　2006')
    }
    playbackState()
  }
  async function playMusic(fromGesture) {
    cancelJump(video)
    video?.removeAttribute('aria-busy')
    video?.pause()
    if(audio.ended)audio.currentTime=0
    try { await audio.play() }
    catch(e) {
      if(fromGesture && e.name!=='AbortError') feedback(data.wait)
      playbackState()
    }
  }
  all('[data-audio]',b=>on(b,'click',()=>{
    const id=b.dataset.audio||selected
    if(id===selected && !audio.paused) {audio.pause();memo('paused','1');return}
    choose(id)
    memo('paused','0')
    playMusic(true)
  }))
  for(const event of ['play','playing','pause','ended','error']) on(audio,event,playbackState)
  on(audio,'timeupdate',()=>{
    if(!range || scrub || audio.hasAttribute('aria-busy')) return
    range.value=Math.min(45,audio.currentTime)
    txt($('#elapsed'),'00:'+String(Math.floor(audio.currentTime)).padStart(2,'0'))
  })
  on(level,'input',()=>{audio.volume=Number(level.value);memo('level',level.value)})
  on(range,'input',()=>{scrub=true;txt($('#elapsed'),'00:'+String(Math.floor(range.value)).padStart(2,'0'))})
  on(range,'change',()=>{
    scrub=false
    const pos=Number(range.value)
    moveTo(audio,pos,!audio.paused)
  })
  const picker=$('#pick-track')
  on(picker,'change',()=>all('[data-song]',li=>li.hidden=picker.value!=='all' && li.dataset.song!==picker.value))
  function fromAnchor() {
    if(!titleLink) return
    const id=location.hash.slice(1)
    if(Object.hasOwn(trackList,id)) choose(id)
    if(id && $('.tracks')?.contains(document.getElementById(id))) {
      picker.value='all'
      picker.dispatchEvent(new Event('change'))
    }
  }
  fromAnchor()
  on(window,'hashchange',fromAnchor)
  playbackState()
  if(document.body.dataset.view==='home' && !memo('arrival') && memo('paused')!=='1' && !document.hidden && !navigator.connection?.saveData) {
    memo('arrival','1')
    playMusic(false)
  }
  on(window,'pagehide',e=>{
    cancelJump(audio);cancelJump(video);audio.pause();video?.pause()
    if(!e.persisted)for(const source of prepared.values())source.then(url=>URL.revokeObjectURL(url)).catch(()=>{})
  })
  on(document,'visibilitychange',()=>{if(document.hidden)audio.pause()})
  on(document,'play',e=>{
    if(e.target!==audio)audio.pause()
    if(e.target!==video)video?.pause()
  },true)
  if(video) {
    // A file opened directly from disk cannot always load its sibling VTT.
    // Keep the native web track. Only the local copy uses the same cues in memory.
    const labels = $('track[data-local-cues]',video)
    if(location.protocol==='file:' && labels && video.addTextTrack && window.VTTCue) {
      const cueList = JSON.parse(labels.dataset.localCues)
      const mode = labels.track.mode
      labels.remove()
      const track = video.addTextTrack('captions',labels.label,labels.srclang)
      track.mode='hidden'
      cueList.forEach(([a,b,label])=>track.addCue(new VTTCue(a,b,label)))
      track.mode=mode
    }
    const marks=$$('.playtime[data-t]'), now=$('#nowfilm')
    let last=-1
    function sync(){
      const t=video.currentTime+0.001
      const current=marks.findIndex(a=>t>=Number(a.dataset.t)&&t<Number(a.dataset.end))
      if(current===last) return
      last=current
      marks.forEach((a,i)=>{
        a.parentElement.classList.toggle('showing',i===current)
        if(current===i)a.setAttribute('aria-current','time')
        else a.removeAttribute('aria-current')
      })
      if(current>=0) {
        const link=marks[current].nextElementSibling
        now.href=link.href
        txt(now,link.textContent.trim())
      } else {
        now.href='#scenes'
        txt(now,data.page)
      }
    }
    function cue(seconds,play) {
      if(!Number.isFinite(seconds)||seconds<0||seconds>=45)return
      if(play) {
        cancelJump(audio)
        audio.removeAttribute('aria-busy')
        audio.pause()
        video.scrollIntoView({block:'center',behavior:smallMotion.matches?'instant':'smooth'})
      }
      moveTo(video,seconds,play,sync)
    }
    on(video,'timeupdate',sync)
    on(video,'seeked',sync)
    on(video,'loadedmetadata',sync)
    if(video.requestVideoFrameCallback){
      let handle
      const step=()=>{sync();if(!video.paused)handle=video.requestVideoFrameCallback(step)}
      on(video,'playing',()=>{if(handle)video.cancelVideoFrameCallback(handle);step()})
    }
    marks.forEach(a=>on(a,'click',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
      e.preventDefault()
      const target=Number(a.dataset.t)
      const url=new URL(location.href)
      url.hash=''
      url.searchParams.set('t',target)
      try{history.replaceState(null,'',url)}catch{}
      cue(target,true)
    }))
    const start=new URLSearchParams(location.search).get('t')
    if(start!==null && /^\d+(\.\d+)?$/.test(start) && Number(start)<45) {
      video.preload='auto'
      on(video,'loadedmetadata',()=>cue(Number(start),false),{once:true})
      video.load()
    }
    sync()
  }
  const list=$('#online-filter')
  on(list,'input',()=>{
    const q=normal(list.value)
    all('#online [data-terms]',row=>row.hidden=!normal(row.dataset.terms).includes(q))
    all('#online .onshelf',s=>{s.hidden=!$('[data-terms]:not([hidden])',s)})
    $('#empty-online').hidden=!!$('#online [data-terms]:not([hidden])')
  })
})()
