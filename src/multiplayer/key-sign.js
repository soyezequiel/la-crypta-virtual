import {decode} from 'nostr-tools/nip19'
import {finalizeEvent,getPublicKey} from 'nostr-tools/pure'
import {kinds} from './identity.js'

// Request the key for one explicit signature. Neither the visit nor its
// saved record retains the account key, including after a page reload.
export function keySigner(signal,account,permission=account?kinds.admin:kinds.grant) {
  return {signEvent(request) {
    if (!window.isSecureContext) throw Error('Para usar nsec, abrí La Crypta por HTTPS o en localhost.')
    signal.throwIfAborted()
    const admin=!!account
    const label=permission===9734?'Firmar zap':'Firmar decisión'
    if (request.kind!==permission) throw Error('Sin permiso')
    const prompt=document.createElement('dialog')
    prompt.id='key-sign'
    prompt.innerHTML=`<form autocomplete="off">
      <h2 id="key-title">${admin?label:'Entrar con nsec'}</h2>
      <label>Clave privada de Nostr
        <input type="password" placeholder="nsec1…" autocomplete="off" spellcheck="false"
          autocapitalize="none" required autofocus>
      </label>
      <p>Usala solo si confiás en este sitio. La clave se usa para esta firma y no se guarda.</p>
      <output role="alert"></output>
      <button class="primary">${admin?label:'Iniciar sesión'}</button>
      <button type="button">Cancelar</button>
    </form>`
    prompt.setAttribute('aria-labelledby','key-title')
    const form=prompt.querySelector('form'),field=form.querySelector('input')
    return new Promise((resolve,reject)=>{
      function finish(event) {
        signal.removeEventListener('abort',cancel)
        field.value=''
        prompt.close()
        prompt.remove()
        if (event) resolve(event)
        else reject(new DOMException('Firma cancelada','AbortError'))
      }
      function cancel() { finish() }
      prompt.oncancel=e=>{e.preventDefault();cancel()}
      prompt.onkeydown=e=>e.stopPropagation()
      form.querySelector('[type=button]').onclick=cancel
      form.onsubmit=e=>{
        e.preventDefault()
        let key
        try {
          const decoded=decode(field.value.trim().replace(/^nostr:/i,''))
          if (decoded.type!=='nsec') throw Error()
          key=decoded.data
          if (admin && getPublicKey(key)!==account) throw Error()
          finish(finalizeEvent(request,key))
        } catch {
          form.querySelector('output').textContent=admin?'Revisá la nsec de la cuenta activa.':'Ingresá una nsec válida.'
          field.focus()
        } finally {
          key?.fill(0)
          field.value=''
        }
      }
      document.body.append(prompt)
      signal.addEventListener('abort',cancel,{once:true})
      prompt.showModal()
    })
  }}
}
