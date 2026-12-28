/* The original search and role filters still run in studio.js. This adds
   the archive's type selector, layout switch and sharable filter URLs. */
(() => {
  'use strict'
  const root = document.querySelector('.archive-page')
  const search = root?.querySelector('#look')
  if (!search) return
  const cards = Array.from(root.querySelectorAll('.piece[data-title]'))
  const select = root.querySelector('#cat')
  const view = root.querySelector('#view')
  const reset = root.querySelector('[data-reset]')
  const kind = root.querySelector('[data-filter="kind"]')
  const names = {watch:'play',feature:'direct',dir:'director'}
  const toggles = Array.from(root.querySelectorAll('button[data-filter]'))
  const pressed = el => el?.getAttribute('aria-pressed') === 'true'
  function layout(list) {
    root.classList.toggle('list8',!!list)
    view?.setAttribute('aria-pressed',String(!!list))
  }
  function matchCategory() {
    if (!select) return
    const type = select.value
    kind.setAttribute('aria-pressed',String(Boolean(type)))
    for (const card of cards) {
      const {type:format,market,legacy} = card.dataset
      card.dataset.kind = (!type || type===format || type===market || type===legacy) ? '1' : '0'
    }
  }
  function update() {
    const url = new URL(location.href)
    function set(key, value) {
      if (value) url.searchParams.set(key,value)
      else url.searchParams.delete(key)
    }
    set('type',select?.value)
    set('q',search.value.trim())
    set('list',pressed(view)?'1':'')
    for (const b of toggles) set(names[b.dataset.filter],pressed(b)?'1':'')
    if (location.href!==url.href) {
      try {history.replaceState(history.state,'',url)} catch (_) { /* Restricted file previews still filter locally. */ }
    }
  }
  function apply() {
    matchCategory()
    search.dispatchEvent(new Event('input',{bubbles:true}))
  }
  function restore() {
    const query = new URL(location.href).searchParams
    const type = query.get('type') || ''
    if (select) {
      if (type && !Array.from(select.options).some(o=>o.value===type) &&
          cards.some(card=>[card.dataset.legacy,card.dataset.market].includes(type))) {
        select.add(new Option(type,type))
      }
      select.value=type
      if (select.selectedIndex<0) select.selectedIndex=0
    }
    search.value=query.get('q') || ''
    for (const b of toggles) b.setAttribute('aria-pressed',String(query.get(names[b.dataset.filter])==='1'))
    layout(view && query.get('list')==='1')
    apply()
  }
  restore()
  select?.addEventListener('change',apply)
  view?.addEventListener('click',()=>{layout(!pressed(view));update()})
  for (const b of toggles) b.addEventListener('click',update)
  search.addEventListener('input',update)
  reset?.addEventListener('click',()=>{
    if (select) select.value=''
    layout(false)
    apply()
  })
  root.querySelector('[data-retry8]')?.addEventListener('click',()=>reset.click())
  window.addEventListener('popstate',restore)
})()
