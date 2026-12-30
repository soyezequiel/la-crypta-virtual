# Arquitectura de pagos

El recorrido, el teléfono, las monedas y las entradas se distribuyen con Vite. El motor funciona en el navegador. Los únicos sistemas externos del circuito de cobro son el proveedor LNURL del destinatario, la billetera elegida y los relés. No se incorporaron servicios de custodia ni credenciales de envío.

## Auditoría sobre f22d4d5

| Área revisada | Situación encontrada | Cambio |
| --- | --- | --- |
| zaps, terminal, postnet, phone, main, coffee, meteors y muro | Una misma unidad hacía HTTP, firma, lectura BOLT11, WebLN, clasificación y presentación. El diálogo retenía las facturas en memoria. | El mapa del diálogo solo decide si todavía corresponde un efecto. El diario conserva la operación y zaps conserva ranking, perfiles y conexiones. |
| coin-payment, coin-dialog, coins, inventory, identity, session y visit | El receptor ya verificaba por su cuenta. Al terminar la visita desaparecía el seguimiento financiero del emisor. | Se conserva el protocolo y se recuperan pendientes de la cuenta en la próxima sesión. La verificación del receptor sigue siendo independiente. |
| asados/app, events, feed, tickets y patio | Las reservas y entradas estaban firmadas. Un pago atrasado podía cambiar el ganador y borrar un ingreso al recalcular. El cursor podía saltar eventos del mismo segundo. | Se distingue comprobante, decisión, ingreso y revisión. Se conserva la recuperación privada y se repite el segundo de corte. |
| ideas/sign, ideas/network, local-relays y contacts | Firmantes de cuenta, perfiles firmados y relés configurables existentes. | Se reutilizan las identidades y direcciones actuales. Los secretos de sesiones quedan fuera del diario. |

## Flujo y límites de los módulos

```mermaid
flowchart TD
  A[Consumidor] --> B[Resolver destinatario y consultar LNURL]
  B --> C[Guardar intención y condiciones]
  C --> D[Guardar intento y firmar 9734]
  D --> E[Validar BOLT11 y guardar factura]
  E --> F[QR o enlace]
  E --> G[Registrar envío y llamar a WebLN]
  G --> H[Verificar preimagen local]
  F --> I[Recibo 9735 del proveedor]
  G --> I
  I --> J[Verificar solicitud, factura y referencia]
  J --> K[Diario por hash y detección de conflictos]
  H --> K
  K --> L[Política de entrega]
  K --> M[Conciliación del reparto si corresponde]
```

Dentro de `src/payments`, `index.js` es la entrada para consumidores nuevos. `engine.js` coordina el ciclo, `intents.js` valida y proyecta estados y `amounts.js` limita magnitudes. `invoices.js` decodifica la factura, `receipts.js` firma y comprueba eventos, `providers` contiene LNURL y WebLN. `storage.js` encapsula IndexedDB. `history.js` implementa la paginación. `configuration.js` centraliza contactos, roles iniciales y políticas. `distribution.js` calcula importes y `settlement.js` consulta y valida transferencias derivadas. `permissions.js` comprueba capacidades y `fulfillment.js` verifica decisiones firmadas. `legacy.js` conserva las firmas de los consumidores actuales.

El núcleo no importa Three.js, la escena ni el DOM. Los adaptadores reutilizan las conexiones existentes. El postnet carga el módulo bajo demanda, las monedas pertenecen a la visita y la parrilla inicia su feed al acercarse. No hay lecturas del diario por cuadro.

## Modelo y transiciones

Cada fila `intent:<intentId>` almacena versión, tipo, recurso, versión del recurso, referencia, pagador, dirección, clave, proveedor y descubrimiento LNURL, precio en msat, fechas Unix en segundos, política, metadatos públicos o locales mínimos y sus intentos. `termsId` resume la instantánea. La política estricta lo incluye en la solicitud firmada. Cada intento guarda `attemptId`, `requestId`, factura, `payment` (paymentHash), `receiptId`, recibo, comprobación local y estado. `fulfillmentId` identifica la entrega. `settlementId` enlaza la intención con el hash original y cada parte tiene un `legId`.

| Eje | Transiciones |
| --- | --- |
| Facturación | CREATED → INVOICE_PENDING → AWAITING_PAYMENT o FAILED. La persistencia de la factura y la espera son un único cambio atómico. |
| Envío | AWAITING_PAYMENT → PAYMENT_IN_PROGRESS → UNKNOWN o CONFIRMED_LOCAL. Una acción explícita puede volver a usar la misma factura vigente. |
| Proveedor | Un recibo verificado puede confirmar una factura pendiente, EXPIRED, UNKNOWN o ya confirmada localmente. CONFIRMED_PROVIDER conserva la evidencia local. CONFLICT bloquea nuevas entregas. |
| Entrega | NOT_APPLICABLE para usos actuales, o PENDING → READY → FULFILLED. Evidencia tardía fuera del plazo comercial y conflictos pasan a REVIEW_REQUIRED. Una entrega hecha no se borra. |
| Reparto | DISABLED en modo directo. PLANNED → PENDING → PARTIAL o COMPLETED con informes verificados. Una inconsistencia requiere REVIEW_REQUIRED. |

La expiración de la factura impide nuevos envíos. El vencimiento comercial es independiente. Al recibir dos pagos para la misma intención se guardan ambos y se registra EXCESS. Si ya existía un beneficio, se conserva. Si la adjudicación es ambigua antes de entregar, se requiere revisión.

## Persistencia y recuperación

`crypta.payments` versión 2 usa el almacén `ledger` y un índice único multivalor `hashes`. Al abrir la versión 1 se crea el índice sobre los registros existentes. No había un diario financiero anterior en producción. Las reservas existentes `asado.v1.*` se siguen leyendo. Las nuevas vinculadas a una cuenta agregan su clave pública al nombre. Un secreto de invitado permanece en el mecanismo privado de entradas.

Solo se esperan solicitudes IndexedDB dentro de cada transacción. La firma, la red y la billetera se ejecutan fuera. Un error de cuota o de apertura impide iniciar un envío sin registro. Las filas dañadas se omiten en la enumeración y fallan al consultarlas individualmente. Si el disco falla después de enviar, queda el último estado durable. Se debe consultar billetera y recibos antes de reintentar.

El índice impide reclamar dos veces el mismo hash en este origen. Web Locks, si existe, protege el proceso entre pestañas. Una recuperación que obtiene el bloqueo libre marca envíos interrumpidos como UNKNOWN e intentos sin factura como FAILED. Sin Web Locks se conserva el estado en curso y se esperan pruebas. BroadcastChannel es inyectable para avisos entre pestañas. Las decisiones locales y las escrituras quedan en IndexedDB, con o sin canal.

Los relés pueden entregar duplicados, no responder, truncar o retener parte del historial. Se vuelven a consultar las operaciones pendientes sin abrir la billetera ni emitir facturas. Los eventos históricos actualizan datos y rankings. Los sonidos y animaciones pertenecen a la vista en curso. El receptor de una moneda nunca acepta el mensaje de juego como comprobante. Cerrar y abrir otra visita no reproduce lanzamientos antiguos.

Ver [integración](payments-integration.md), [proveedores](payments-providers.md), [reparto](payments-distribution.md), [seguridad](payments-security.md) y [ensayos](payments-testing.md).
