import {chromium} from 'playwright'

// Even hidden Chromium windows can clip the physical cursor on Windows.
// Keep pointer lock local to each test document, including after reloads.
function virtualPointerLock(){
  let target=null
  const change=element=>{
    if(target===element)return
    target=element
    setTimeout(()=>document.dispatchEvent(new Event('pointerlockchange',{bubbles:true})),0)
  }
  Object.defineProperty(Document.prototype,'pointerLockElement',{get:()=>target})
  Element.prototype.requestPointerLock=async function(){
    if(!this.isConnected)throw new DOMException('Detached element','InvalidStateError')
    change(this)
  }
  Document.prototype.exitPointerLock=function(){change(null)}
}

export async function launchTestBrowser(args=[]){
  // Omitting channel selects Playwright's Headless Shell.
  const browser=await chromium.launch({headless:true,args:['--enable-gpu',...args]})
  if(process.platform==='win32'){
    const newContext=browser.newContext.bind(browser)
    // browser.newPage() also creates a context. Install before any game code runs.
    browser.newContext=async options=>{
      const context=await newContext(options)
      await context.addInitScript(virtualPointerLock)
      return context
    }
  }
  return browser
}
