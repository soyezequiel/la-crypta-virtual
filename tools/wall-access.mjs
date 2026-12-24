import assert from 'node:assert/strict'
import {scene} from './interaction-scene.mjs'

for(const mobile of [false,true])await scene({mobile},async page=>{
  page.setDefaultTimeout(6000)
  const press=selector=>mobile?page.tap(selector):page.click(selector)
  const closed=()=>page.evaluate(()=>crypta.state.active&&!crypta.mural.active)
  const pose=()=>page.evaluate(()=>{
    const {walker,camera}=crypta
    // place() and tick() add the eye offset in different orders.
    return [...camera.position.toArray(),walker.yaw,walker.pitch].map(n=>+n.toFixed(12))
  })
  const face=()=>page.evaluate(()=>{
    crypta.walker.place(['Muro',null,[1.91,9.8,4.96],[.352,10.06,4.76]])
  })
  const bar=page.locator('.wall-actions[open]')
  await press('#places')
  await press('#rooms button:has-text("Muro de firmas")')
  await page.locator('#wall-dock .here').waitFor()
  await press('#enter')
  await page.waitForFunction(()=>crypta.state.active)
  // The menu viewpoint can see the full wall but is outside gameplay reach.
  assert.equal(await page.evaluate(()=>!!crypta.mural.target(null,true)),false)
  await face()
  await page.waitForFunction(()=>!document.querySelector('#use').hidden&&document.querySelector('#use span').textContent.includes('muro'))
  const initial=await pose()
  if(mobile){
    await page.touchscreen.tap(400,225)
    assert(await closed())
    const cdp=await page.context().newCDPSession(page)
    for(const [type,x] of [['touchStart',400],['touchMove',415],['touchMove',430],['touchEnd',0]]){
      // A zero-duration CDP swipe is a fling: Chromium eats the next tap
      // to stop inertial scrolling, before dispatching the button click.
      if(type!=='touchStart')await page.waitForTimeout(120)
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:225}]:[]})
    }
    assert(await closed())
    assert.notEqual((await pose())[3],initial[3])
    await face()
    await page.waitForTimeout(500)
    await press('#use')
  }else{
    await page.mouse.click(400,225)
    assert(await closed())
    await page.keyboard.down('e')
    await page.waitForSelector('#use.wall-hold')
    await page.keyboard.up('e')
    await page.waitForTimeout(650)
    assert(await closed())
    await page.keyboard.down('e')
    await page.evaluate(()=>crypta.walker.look(1000,0))
    await page.waitForSelector('#use.wall-hold',{state:'detached'})
    await face()
    await page.waitForTimeout(650)
    assert(await closed())
    await page.keyboard.up('e')
    await page.keyboard.down('e')
    await page.waitForSelector('#use.wall-hold')
    assert(await page.evaluate(()=>getComputedStyle(document.querySelector('#use b'),'::after').animationDuration==='0.6s'))
    await page.waitForTimeout(250)
    assert(await closed())
  }
  await bar.waitFor()
  if(!mobile)await page.keyboard.up('e')
  assert.deepEqual(await pose(),initial)
  assert.equal(await page.locator('dialog[open]').count(),1)
  if(mobile)await page.setViewportSize({width:390,height:844})
  assert(await bar.locator('div').evaluate(el=>{
    const b=el.getBoundingClientRect()
    return b.x>=0&&b.right<=innerWidth&&b.bottom<=innerHeight
  }))
  if(process.env.WALL_SHOTS)await page.screenshot({path:`work/wall-actions-${mobile?'touch':'desktop'}.png`})
  await press('.wall-actions .archive')
  await page.waitForSelector('.wall-panel select')
  await press('.wall-panel .dismiss')
  await press('.wall-actions .here')
  await page.waitForSelector('.ink .sheet canvas')
  await press('.ink .dismiss')
  await press('.wall-actions .exit')
  await page.waitForFunction(()=>crypta.state.active&&!crypta.mural.active)
  assert.deepEqual(await pose(),initial)
  assert.equal(await page.evaluate(()=>document.querySelector('#touch').hidden),!mobile)
  if(!mobile){
    await page.keyboard.down('e')
    await bar.waitFor()
    await page.keyboard.up('e')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>crypta.state.active&&!crypta.mural.active)
    await page.keyboard.down('e')
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await page.keyboard.up('e')
    await page.waitForTimeout(650)
    assert(await page.evaluate(()=>!crypta.mural.active&&!crypta.state.active&&document.querySelector('#wall-dock').hidden))
  }
  console.log(mobile?'Touch':'Desktop','wall access, cancellation, toolbar and return OK')
})
