import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {launchTestBrowser} from './test-browser.mjs'

function cursorBounds(){
  return execFileSync('powershell.exe',[
    '-NoProfile','-NonInteractive','-Command',
    'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Cursor]::Clip.ToString()'
  ],{windowsHide:true,encoding:'utf8'}).trim()
}

test('Pointer lock stays in the test page on Windows',{skip:process.platform!=='win32'},async t=>{
  const browser=await launchTestBrowser()
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:680,height:400}})
  await page.goto('data:text/html,<canvas onclick="this.requestPointerLock()"></canvas>')
  const before=cursorBounds()
  for(let i=0;i<2;i++){
    if(i)await page.reload()
    // Fail before the click if a Playwright upgrade bypasses the init script.
    assert.equal(await page.evaluate(()=>Element.prototype.requestPointerLock.toString().includes('[native code]')),false)
    await page.evaluate(()=>{
      window.locks=[]
      document.addEventListener('pointerlockchange',()=>locks.push(document.pointerLockElement?.tagName??null))
    })
    await page.click('canvas')
    await page.waitForFunction(()=>locks.length===1,null,{timeout:3000})
    assert.equal(cursorBounds(),before)
    await page.evaluate(()=>document.exitPointerLock())
    await page.waitForFunction(()=>locks.length===2,null,{timeout:3000})
    assert.deepEqual(await page.evaluate(()=>locks),['CANVAS',null])
  }
  assert.equal(cursorBounds(),before)
})
