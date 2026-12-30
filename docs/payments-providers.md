# Proveedores Lightning

| Flujo actual | Destino | Resolución |
| --- | --- | --- |
| Postnet y muro para La Crypta, entradas | jollygecko9@primal.net | contacts[1], Primal |
| Postnet y muro para Naranja | naranja@lawallet.io | contacts[0], LaWallet directo |
| Moneda | lud16 de la cuenta del receptor | Perfil Nostr kind 0 firmado, verificado de manera independiente |

La configuración directa usa `providerId: 'lnurl'` y `mode: 'direct'`. Ningún flujo requiere NWC. El receptor determina el proveedor mediante su Lightning Address. Se consulta la ruta HTTPS de LNURL-pay y se fija el callback, el rango y la clave de recibos. El adaptador `discover(person, signal)` devuelve los datos LNURL y `issue(intent, signedRequest, signal)` devuelve BOLT11. Un adaptador nuevo debe normalizar la respuesta a ese contrato. La billetera usa `enable` y `sendPayment`. El terminal mantiene WebLN, Alby, QR, enlace Lightning y copia.

La [especificación de zaps](https://github.com/nostr-protocol/nips/blob/master/57.md) vincula el hash de descripción con la solicitud. El código anterior admitía también el hash de `[["text/plain","sats for jollygecko9"]]`. Se conserva únicamente para el perfil y dirección exactos de La Crypta en flujos existentes. Esa excepción identifica el alias, pero por sí sola no identifica una venta. Las operaciones estrictas exigen el compromiso completo. Una factura incompatible falla antes del QR. Los recibos históricos se interpretan sin exigir las nuevas etiquetas comerciales.

## INTEGRACIÓN FUTURA DE LAWALLET

1. Mantener Primal para las operaciones existentes. Conservar la entrada directa de Naranja y las direcciones de jugadores. Las pruebas inyectan un simulador. La compilación no configura ningún proveedor de reparto.
2. Confirmar con Gorila si la instancia alojada ofrece Forward on receive, bajo qué cuenta y permisos, en qué plan, a qué costo y con cuáles mínimos, límites, SLA, retención, destinos y reglas de redondeo. Confirmar si admite cero retención, configuración por operación o por billetera, recuperación por hash, revisiones inmutables y consultas verificables de solo lectura sin claves de envío en el cliente.
3. Revisar la [arquitectura oficial](https://docs.lawallet.io/docs/architecture/remote-wallet-forwarding) y la [guía de servicio](https://github.com/lawalletio/lawallet-nwc/blob/main/docs/services/REMOTE-WALLET-FORWARDING.md). Los valores documentados por defecto incluyen retención porcentual y fija. El proveedor puede trasladar sobrantes a un pago futuro y modificar partes abiertas al cambiar una configuración. Hay que conciliar esas diferencias con la política sobre bruto y preservar cada revisión. Si no se pueden garantizar estas condiciones, mantener desactivado el modo automático.
4. Un administrador configura el reenvío en el proveedor externo. El navegador nunca debe tener el secreto NWC comercial. Crear un adaptador con `capabilities`, `lookup` y `verify`. Asociar cada operación nueva con una ruta de cobro explícita que alimente la billetera configurada para esa revisión. No se puede suponer que un cobro en Primal activa un reenvío ajeno.
5. Registrar ese adaptador con un identificador versionado en `settlements`. Declarar para el consumidor autorizado `mode: 'automatic'`, `settlementProvider`, `shares` y el receptor de cobro verificado. Los contratos actuales pueden seguir en modo directo. La ausencia de capacidades necesarias produce CONFIGURATION_INCOMPLETE.
6. Verificar la prueba original y la firma u otra evidencia autenticada de cada transferencia derivada, incluyendo billetera, revisión, hash fuente, parte, dirección, hash derivado, importe, comisión y saldo. Un evento de aviso desencadena una consulta. La aceptación de un aviso no basta para cerrar una parte. Ante fallo parcial consultar el diario del proveedor, sin volver a enviar fondos. Mantener en revisión resultados inciertos, diferencias contables y cambios no previstos.
7. Antes de habilitar, repetir en un entorno autorizado los ensayos de una sola autorización, porcentajes, redondeos, desconexión, duplicados, saldos y cierre de todas las pestañas. Confirmar que el operador ejecuta el reenvío aun sin navegador. Validar también la referencia de reserva en recibos reales de Primal y el comportamiento de sus callbacks.
8. Para volver atrás cambiar la política solo de operaciones nuevas, mantener instalados los adaptadores anteriores de consulta y conservar las instantáneas pendientes. No apagar el procesamiento de operaciones abiertas sin un procedimiento del proveedor. No reemitir facturas ni cambiar destinatarios durante la migración.

La disponibilidad comercial, la evidencia consultable y la operación real siguen pendientes de validación externa. No se hicieron conexiones autenticadas a LaWallet.
