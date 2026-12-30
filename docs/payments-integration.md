# Integrar un consumidor

El punto de entrada es `src/payments/index.js`. Cada consumidor declara condiciones verificables y conserva el identificador devuelto. Los importes internos son enteros en msat. Un mismo pedido conserva una clave de idempotencia estable, aun entre pestañas. Dos pedidos distintos tienen claves distintas aunque cuesten lo mismo.

## Ejemplo de contrato

Este ejemplo supone que la aplicación ya verificó la cuenta y recibió una oferta firmada. `verificarOferta` y el transporte son dependencias del consumidor. Un precio leído de un campo de la página no autoriza una entrega.

```js
import {createPayments, crypta, fromSats, shares} from './payments/index.js'

const engine = createPayments({
  scope: cuenta,
  signer: firmanteDeCuenta,
  wallet: billeteraElegida,
  transport: transporteCompartido,
  authorize: intent => verificarOferta(ofertaFirmada, intent),
  fulfillers: {
    ejemplo: i => ({derecho: i.resourceId, titular: i.payer.pubkey})
  }
})
const intentId = await engine.createIntent({
  type: 'ejemplo', resourceId: ofertaFirmada.recurso,
  resourceVersion: ofertaFirmada.version, reference: pedido.id,
  idempotencyKey: pedido.id, amountMsat: fromSats(ofertaFirmada.sats),
  payer: {mode: 'nostr', pubkey: cuenta},
  recipient: crypta, mode: 'direct', benefit: 'ejemplo'
})
const dejarDeObservar = engine.observe(intentId, actualizarVista)
const factura = await engine.issueInvoice(intentId, {resume: true})
// Mostrar factura.pr o usar la siguiente llamada solo tras un clic del usuario.
await engine.payWithWebLN(factura)
dejarDeObservar()
```

`verificarOferta` debe comprobar emisor autorizado, versión y plazo, cuenta, recurso, importe exacto, referencia, destinatario, clave del proveedor y condiciones de distribución. El modo estricto rechaza una oferta sin autorización o una factura vinculada solo al alias. La identidad invitada es `{mode: 'guest'}` y requiere una política de recuperación específica.

Para simular reparto, inyectar `settlements: {ensayo: adaptador}` en la creación del motor y declarar `mode: 'automatic', settlementProvider: 'ensayo', shares: shares('physical')` en la intención. El destino del cobro debe corresponder a la configuración de ese proveedor. El ejemplo de simulación está en [distribution.test.mjs](../tools/payments/distribution.test.mjs). No existe un adaptador de envío en producción.

La página comercial construye los cobros con `commercialOrder` y autoriza cada intención con las condiciones de la oferta firmada. El modo `forwarded` reserva las [rutas de Rizful](payments-providers.md#cobros-comerciales-con-rizful) para ventas y patrocinios. Al verificar el recibo original, el motor guarda su hash y deja el reparto en `EXTERNAL_UNVERIFIED`. LaWallet ejecuta las transferencias desde la billetera que recibe el pago.

## API

| Método | Responsabilidad |
| --- | --- |
| createIntent(options, {info, signal}) | Resuelve y guarda la instantánea antes de facturar. Un adaptador que ya consultó LNURL puede entregar info. |
| issueInvoice(id, {signer, signal, retry, resume}) | Firma, solicita, verifica y guarda. resume reutiliza una factura pendiente válida. retry explícito admite otra factura si no hay incertidumbre, cobro ni conflicto. |
| payWithWebLN(bill, wallet, active, {retry}) | Recibe intentId y attemptId en bill. Lee la factura del diario. Un reintento explícito tras UNKNOWN usa la misma factura. |
| accept(event) | Recibe un 9735 sin confiar en el emisor del mensaje de transporte. Comprueba hash, proveedor e identidad. |
| observe(id, callback) | Devuelve una función de baja. Es posible inyectar un BroadcastChannel común entre pestañas del mismo origen. |
| getStatus(id), getHistory({type, state, resourceId}) | Instantáneas filtradas por coincidencia exacta. Usar scope con la clave de cuenta, o null para invitados. El coordinador interno sin scope puede conciliar todas. |
| restorePending(filters), reconcile(id) | Recupera desde disco, procesa vencimientos y entregas seguras, consulta repartos y sigue la evidencia. restorePending devuelve resultados individuales de Promise.allSettled. |
| calculateDistribution(id), getSettlement(id) | Obtiene el cálculo puro o la última conciliación persistida. |
| fulfill(id) | Revalida el recibo y la autorización. Materializa un beneficio local una sola vez por fulfillmentId. |
| reviewRefund(id, hash, amountMsat, reason) | Abre una revisión manual sin devolver fondos. |
| dispose() | Cancela el transporte del motor, observadores y canal y cierra el almacenamiento. |

```js
await engine.restorePending()
const pendientes = await engine.getHistory({state: 'UNKNOWN'})
const actual = await engine.reconcile(intentId)
if (actual.delivery === 'READY') await engine.fulfill(intentId)
await engine.dispose()
```

El contrato `transport.follow(intent, accept, signal)` debe consultar historial, mantener suscripciones a varios relés, reconectar y dar de baja al abortar. Debe multiplexar conexiones y verificar la vigencia de la cuenta. El motor con transporte llama a reconcile tras aceptar evidencia. Al inyectar eventos manualmente se llama a reconcile explícitamente. No se vuelve a enviar el pago en ninguna de esas rutas.

El productor de un beneficio debe ser síncrono y puro. Su valor y la marca FULFILLED se escriben juntos. Para aprobaciones posteriores, dejar sin productor hasta contar con la decisión autorizada. Si luego se incorpora un servicio de entrega, este debe implementar idempotencia por fulfillmentId. No ejecutar efectos externos dentro de una transacción IndexedDB.

## Migración de los consumidores existentes

- El postnet sigue usando `zaps.js` como fachada. El mapa de terminal relaciona el comprobante con una vista y la cafetera. Un historial cargado sin esa vista no prepara un café. El ranking valida comprobantes públicos aparte.
- Las monedas mantienen el firmante de cuenta de `ideas/sign` y `signAsAccount`. Se recuperan comprobantes pendientes al volver con la misma identidad. La sesión es dueña del pool y de las bajas. El lanzamiento requiere una acción explícita.
- La web y el patio comparten `asados/feed`. Se conserva la publicación y relectura de reservas en ambos relés antes de mostrar un QR. En igualdad de cupos se priorizan ingresos firmados, luego decisiones guardadas localmente y finalmente fecha del proveedor y hash. Un recibo repetido no crea otra entrada. Otra referencia de la misma cuenta, un exceso, fecha posterior al cierre o importe distinto quedan en revisión. Una reserva ausente o vencida se señala en review, conservando la admisión histórica si las demás condiciones son válidas. Los relés pueden eliminar reservas vencidas. Las contradicciones bloquean ambos reclamos y conservan los ingresos registrados.
- La recuperación por clave Nostr y QR privado de invitado continúa en `tickets.js`. El mensaje privado conserva NIP-44 y el envoltorio existente. El motor solo recibe la referencia derivada del secreto.
