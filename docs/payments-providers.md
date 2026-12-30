# Proveedores Lightning

| Flujo actual | Destino | Resolución |
| --- | --- | --- |
| Postnet y muro para La Crypta, entradas | jollygecko9@primal.net | contacts[1], Primal |
| Postnet y muro para Naranja | naranja@lawallet.io | contacts[0], LaWallet directo |
| Moneda | lud16 de la cuenta del receptor | Perfil Nostr kind 0 firmado, verificado de manera independiente |
| Ventas | lacryptavirtual@rizful.com | LNURL de Rizful, reenvío externo de LaWallet |
| Patrocinios de banderas | lacryptabanderas@rizful.com | LNURL de Rizful, reenvío externo de LaWallet |

La configuración directa usa `providerId: 'lnurl'` y `mode: 'direct'`. Ningún flujo requiere NWC. El receptor determina el proveedor mediante su Lightning Address. Se consulta la ruta HTTPS de LNURL-pay y se fija el callback, el rango y la clave de recibos. El adaptador `discover(person, signal)` devuelve los datos LNURL y `issue(intent, signedRequest, signal)` devuelve BOLT11. Un adaptador nuevo debe normalizar la respuesta a ese contrato. La billetera usa `enable` y `sendPayment`. El terminal mantiene WebLN, Alby, QR, enlace Lightning y copia.

La [especificación de zaps](https://github.com/nostr-protocol/nips/blob/master/57.md) vincula el hash de descripción con la solicitud. El código anterior admitía también el hash de `[["text/plain","sats for jollygecko9"]]`. Se conserva únicamente para el perfil y dirección exactos de La Crypta en flujos existentes. Esa excepción identifica el alias, pero por sí sola no identifica una venta. Las operaciones estrictas exigen el compromiso completo. Una factura incompatible falla antes del QR. Los recibos históricos se interpretan sin exigir las nuevas etiquetas comerciales.

## Cobros comerciales con Rizful

En `/cobros.html`, Naranja o Gorila firman un enlace Nostr con el concepto, el importe y el tipo de cobro. El enlace vence a los siete días. El comprador firma con Nostr y paga con el QR o con el enlace a su billetera. El código de conexión NWC queda en LaWallet.

| Tipo de enlace nuevo | Dirección de cobro | Naranja · naranja@walletofsatoshi.com | La Crypta · jollygecko9@primal.net |
| --- | --- | ---: | ---: |
| Venta | `lacryptavirtual@rizful.com` | 50 % | 50 % |
| Patrocinio de bandera | `lacryptabanderas@rizful.com` | 35 % | 65 % |

Cada plan se ejecuta en LaWallet. La comisión de entrada y el costo efectivo de enrutamiento se consultan allí. El recibo NIP-57 de Rizful acredita el cobro original. El estado `EXTERNAL_UNVERIFIED` deja la verificación del reenvío en el panel de LaWallet, donde se pueden consultar las dos transferencias a partir del hash del cobro.

El motor guarda la política y el destinatario con el pedido. Los enlaces de patrocinio firmados con la ruta anterior conservan el cobro a `lacryptavirtual@rizful.com`. LaWallet aplica un plan por billetera y sus cambios pueden alcanzar los saldos todavía pendientes. [Comisiones y revisiones del plan](https://docs.lawallet.io/docs/architecture/remote-wallet-forwarding)

Para cada cuenta, el navegador reutiliza la factura activa del enlace. Los recibos visibles en los relés ayudan a reconocer un cobro realizado desde otro navegador. El enlace admite distintos compradores. El estado del cobro y la entrega de la venta o el patrocinio se gestionan con el recibo.

## Conciliación automática futura

1. Conservar los flujos directos y el cobro comercial de Rizful. Las pruebas de conciliación inyectan un simulador.
2. Verificar la disponibilidad de consultas de solo lectura por hash, revisión y destino sin claves de envío en el cliente.
3. Revisar la [arquitectura oficial](https://docs.lawallet.io/docs/architecture/remote-wallet-forwarding) y la [guía de servicio](https://github.com/lawalletio/lawallet-nwc/blob/main/docs/services/REMOTE-WALLET-FORWARDING.md). Los valores documentados por defecto incluyen retención porcentual y fija. El proveedor puede trasladar sobrantes a un pago futuro y modificar partes abiertas al cambiar una configuración. Hay que conciliar esas diferencias con la política sobre bruto y preservar cada revisión. Si no se pueden garantizar estas condiciones, mantener desactivado el modo automático.
4. Un administrador configura el reenvío en el proveedor externo. El navegador nunca debe tener el secreto NWC comercial. Crear un adaptador con `capabilities`, `lookup` y `verify`. Asociar cada operación nueva con una ruta de cobro explícita que alimente la billetera configurada para esa revisión. No se puede suponer que un cobro en Primal activa un reenvío ajeno.
5. Registrar ese adaptador con un identificador versionado en `settlements`. Declarar para el consumidor autorizado `mode: 'automatic'`, `settlementProvider`, `shares` y el receptor de cobro verificado. Los contratos actuales pueden seguir en modo directo. La ausencia de capacidades necesarias produce CONFIGURATION_INCOMPLETE.
6. Verificar la prueba original y la firma u otra evidencia autenticada de cada transferencia derivada, incluyendo billetera, revisión, hash fuente, parte, dirección, hash derivado, importe, comisión y saldo. Un evento de aviso desencadena una consulta. La aceptación de un aviso no basta para cerrar una parte. Ante fallo parcial consultar el diario del proveedor, sin volver a enviar fondos. Mantener en revisión resultados inciertos, diferencias contables y cambios no previstos.
7. Antes de habilitar, repetir en un entorno autorizado los ensayos de una sola autorización, porcentajes, redondeos, desconexión, duplicados, saldos y cierre de todas las pestañas. Confirmar que el operador ejecuta el reenvío aun sin navegador. Validar también la referencia de reserva en recibos reales de Primal y el comportamiento de sus callbacks.
8. Para volver atrás cambiar la política solo de operaciones nuevas, mantener instalados los adaptadores anteriores de consulta y conservar las instantáneas pendientes. No apagar el procesamiento de operaciones abiertas sin un procedimiento del proveedor. No reemitir facturas ni cambiar destinatarios durante la migración.

La consulta autenticada y la conciliación de las transferencias derivadas siguen pendientes.
