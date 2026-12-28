/* Manual controls keep the selected film in view until the visitor moves on. */
(() => {
  const stage = document.querySelector('.panorama')
  if(!stage) return
  const all = s=>Array.from(document.querySelectorAll(s))
  const dots = all('[data-goto]'), meter = stage.querySelector('.meter8 b')
  const rack = document.querySelector('.rail8'), back=document.querySelector('[data-rail-step="-1"]'), next=document.querySelector('[data-rail-step="1"]')
  function choose(i){
    i=(i+dots.length)%dots.length
    if(Number(stage.dataset.scene)===i)return
    stage.classList.add('changing8')
    stage.dataset.scene=i
    meter.textContent=String(i+1).padStart(2,'0')
    dots.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
    const image=stage.querySelector('.still8[data-scene-id="'+i+'"] img')
    if(image)image.loading='eager'
  }
  const turn = by=>choose(Number(stage.dataset.scene)+by)
  dots.forEach((btn,n)=>btn.addEventListener('click',()=>choose(n)))
  all('[data-scene-step]').forEach(b=>b.addEventListener('click',()=>turn(Number(b.dataset.sceneStep))))
  stage.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault()
    const moveFocus=e.target.hasAttribute('data-goto')
    turn(e.key==='ArrowRight'?1:-1)
    if(moveFocus)dots[Number(stage.dataset.scene)].focus({preventScroll:true})
  })
  let from=null, swipe=false
  stage.addEventListener('pointerdown',e=>{
    swipe=false
    from=e.pointerType!=='mouse'&&e.isPrimary ? [e.clientX,e.clientY]:null
  })
  stage.addEventListener('pointercancel',()=>{from=null})
  stage.addEventListener('pointerup',e=>{
    if(!from)return
    const dx=e.clientX-from[0],dy=e.clientY-from[1]
    from=null
    if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.5)return
    swipe=true
    turn(dx<0?1:-1)
  })
  stage.addEventListener('click',e=>{
    if(swipe&&e.detail){e.stopPropagation();e.preventDefault()}
    swipe=false
  },true)
  const rtl=document.documentElement.dir==='rtl'
  const update=()=>{
    const x=Math.abs(rack.scrollLeft)
    back.disabled=x<2
    next.disabled=rack.scrollWidth-rack.clientWidth-x<2
  }
  function page(dir){
    const width=rack.firstElementChild.getBoundingClientRect().width+parseFloat(getComputedStyle(rack).gap)
    rack.scrollBy({left:(rtl?-1:1)*dir*width*Math.max(1,Math.floor((rack.clientWidth+4)/width)),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  }
  next.addEventListener('click',()=>page(1))
  back.addEventListener('click',()=>page(-1))
  rack.addEventListener('scroll',update,{passive:true})
  new ResizeObserver(update).observe(rack)
  update()
})()
