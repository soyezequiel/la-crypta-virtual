import {coinPayments} from '../../src/multiplayer/coin-payment.js'
import {createLifecycle} from '../../src/multiplayer/core/lifecycle.js'
import {localRelays} from '../../src/local-relays.js'
import {storage} from '../../src/payments/legacy.js'

export const seed=row=>storage.write(tx=>tx.put('intent:'+row.intentId,row))
export const read=id=>storage.read(tx=>tx.get('intent:'+id))
export function visit(account){
  const lifecycle=createLifecycle()
  coinPayments({lifecycle,test:true,relays:localRelays(),ideaMode:'extension',identity:{account}})
  return lifecycle
}
