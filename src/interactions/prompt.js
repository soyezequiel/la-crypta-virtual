// Independent action bars own their own labels and visibility.
export function prompt(button,tip){
  const label=button.querySelector('span'),key=button.querySelector('b')
  let pool=false,aiming=false
  return function show(selected,touch,ctx){
    const info=selected.definition?.describe?.(ctx,selected.target)
    const text=typeof info==='string'?info:info?.label
    if(pool!==!!info?.pool)button.classList.toggle('pool',pool=!!info?.pool)
    if(aiming!==!!info?.precise)button.classList.toggle('aiming',aiming=!!info?.precise)
    if(button.hidden!==!text)button.hidden=!text
    if(!text)return
    if(label.textContent!==text)label.textContent=text
    if(key.hidden!==touch)key.hidden=touch
    if(!info?.keepTip&&!tip.hidden)tip.hidden=true
  }
}
