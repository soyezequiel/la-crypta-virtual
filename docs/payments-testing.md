# Ensayos de pagos

## Reproducción

Se usaron Windows, Node 24.15.0, npm 11.12.1, el lockfile del proyecto y Chromium Headless Shell de Playwright. Desde la raíz de CryptaWeb con las dependencias y el navegador instalados se ejecutan los siguientes comandos.

```sh
npm run build
npm run build:multiplayer
npm run test:payments
npm run test:payments:integration
npm run test:payments:providers
npm run test:payments:recovery
npm run test:payments:distribution
node tools/payments/load.mjs
```

Los grupos providers, recovery y distribution son subconjuntos del primero. Los casos de Node usan almacenamiento transaccional de prueba, claves efímeras, reloj inyectable y facturas mainnet sintéticas firmadas sin ruta de pago. Playwright abre bases IndexedDB aisladas. La integración levanta dos relés locales, intercepta descubrimiento y simula la billetera. No usar claves personales ni enviar las facturas de prueba a una billetera real.

Para el postnet se inició `npm run preview -- --host 127.0.0.1 --port 5189 --strictPort` en otro proceso local y se cerró después de los ensayos. Las demás suites preparan sus propios servidores. El muro permite dirigir las capturas a una carpeta de trabajo con WALL_REVIEW_DIR. Los flags de loopback corresponden al laboratorio de WebRTC en Windows.

```sh
npm run test:postnet
node tools/mp-coins.mjs
node tools/asados.mjs
node tools/asados.mjs --patio
npm run test:wall
npm run test:interactions
npm run test:interaction-scene
npm run test:controls
npm run test:rules
npm run test:lifecycle
npm run test:lifecycle:stress
npm run test:stage
npm run test:actions -- --loopback
npm run test:cross -- --loopback
npm run test:scale -- --loopback
npm run test:continuity -- --loopback
npm run test:multiplayer
```

## Línea base

En `desarrollo` sobre `f22d4d5` pasaron los dos builds, postnet en escritorio y móvil, monedas, asados web y patio. La primera invocación del postnet sin preview recibió ERR_CONNECTION_REFUSED. Pasó con el servidor en 5189. Se caracterizó el compromiso del alias de Primal y el pago directo de LaWallet antes de mover la implementación.

El clic fijo (486, 180) en `wall-live.mjs` abrió «Dejá tu huella» en vez de «Nati». Se reprodujo en una compilación independiente de `git archive HEAD` del commit inicial. Se cambió la prueba para proyectar la celda real de la firma, comprobar el objetivo y luego verificar el panel tras el clic. Las cuatro herramientas de navegador que usaban una firma BOLT11 de ceros pasaron a generar firmas con claves de prueba. Se mantuvieron las aserciones de los flujos. Durante la migración se corrigió una regresión de codificación de «Último lugar disponible» que había interrumpido ambos ensayos de asados.

## Cobertura

Los códigos de la solicitud se agrupan por comportamiento y entorno. Un caso automatizado puede contener varias comprobaciones. Los números de casos no equivalen a la cantidad de códigos.

| Archivos bajo tools | Escenarios principales |
| --- | --- |
| payments/providers.test.mjs, postnet, mp-coins | P01–10, C01–25. Dirección y clave, algoritmo de firma, factura, red, importe, hash, proveedor, identidad, alteración y duplicación de etiquetas, QR, excepción de alias y orden de comprobantes contradictorios. |
| payments/recovery.test.mjs, payments/integration.mjs | I01–15, R01–08 y R12–20. Cien recepciones de una prueba, dos pestañas, envío concurrente, interrupciones, cartera sin prueba, eventos fuera de orden, agotamiento simulado, migración real de IndexedDB, pérdida de relés, recuperación de monedas y cancelación. |
| payments/distribution.test.mjs | D01–25. Simulador de reenvío independiente, un QR decodificado, una autorización, comisiones, redondeos, costes residuales, instantánea de política, informes duplicados y manipulados, recuperación de parciales. |
| payments/security.test.mjs, payments/recovery.test.mjs | S01–12, E01–10. Roles y revocación, desafío firmado, alteración de precio, almacenamiento manipulado, titularidad, rechazo y corrección simulados, derecho temporal y renovación idempotente. |
| payments/asados.test.mjs, payments/integration.mjs, asados | A01–10, R09–11 y R15. Cupos, reservas, excedentes, relectura de relés, pago posterior al cierre, admisión consolidada, duplicados, ingreso y recuperación por cuenta y enlace privado. |

Los ensayos de sobreventa y de dos ingresos simultáneos prueban la proyección de eventos firmados o ya decodificados. No garantizan exclusión distribuida. Los casos futuros usan consumidores de prueba. El agotamiento de cuota se inyecta como fallo de escritura. Las pruebas de integración de la billetera y de reparto usan simuladores.

## Rendimiento observado

Se midió la suma de archivos JS emitidos y el tiempo de navegación hasta que Playwright encontró visible `#enter`, en tres páginas nuevas con HTTPS y WebSockets externos interceptados. `node tools/payments/load.mjs` reproduce la medición con un preview local.

| Medida | Base | Con motor |
| --- | ---: | ---: |
| JS en dist/assets | 2.288.485 B | 2.311.506 B |
| JS multijugador | 2.294.657 B | 2.317.760 B |
| JS principal comprimido según Vite | 582,12 kB | 582,17 kB |
| Carga 1 / 2 / 3 en ms | 15.929 / 6.931 / 5.980 | 13.400 / 6.378 / 6.224 |
| Mediana en ms | 6.931 | 6.378 |

El crecimiento total ronda el 1 %. Vite conserva la advertencia previa de chunks grandes. La carga varía con GPU, caché y actividad del equipo. La primera muestra inicial coincidió con otros ensayos. Tres observaciones no permiten establecer una ganancia de velocidad.

La prueba de estrés llegó a 50 ciclos con dos sockets, sin manejadores ni mallas antiguas retenidas y con 230 listeners en los controles de los ciclos 5 y 50. El laboratorio de escala llegó a 16 sesiones y 120 enlaces. Continuidad recuperó el estado al restablecer los relés tras dos minutos de corte.

## Validación externa pendiente

Los resultados locales no certifican que los proveedores actuales devuelvan los mismos datos en todos los casos. Quedan pendientes las comprobaciones de interoperabilidad con Primal y LaWallet, especialmente la conservación exacta de la solicitud de asados y las capacidades detalladas en [proveedores](payments-providers.md). Ningún ensayo requiere autenticar una billetera comercial, pagar, publicar en relés públicos ni desplegar.

## Resultados de la ejecución del 30 de diciembre de 2026

| Grupo | Pasaron | Fallaron |
| --- | ---: | ---: |
| Proveedores y facturas | 7 | 0 |
| Recuperación e idempotencia | 18 | 0 |
| Proyección de entradas | 3 | 0 |
| Reparto simulado | 4 | 0 |
| Permisos y consumidores simulados | 4 | 0 |
| Integración Playwright | 3 | 0 |
| **Casos nuevos únicos** | **39** | **0** |

Se ejecutaron las dos compilaciones y los 17 comandos de regresión de la lista anterior. Pasaron ambos builds y los 17 comandos después de las correcciones. Son grupos de distinto tamaño, por ejemplo interacciones incluye 17 pruebas de Node y ciclo de vida incluye 9 más los recorridos de navegador. Los reintentos y subconjuntos no se suman al total de 39 casos nuevos.

La prueba de visitas con una moneda pendiente comprobó dos suscripciones, una en cada relé, y cero tras cada cierre en tres visitas consecutivas. Otra cuenta no abrió suscripciones y el titular recuperó un recibo almacenado solo en el segundo relé. La prueba de dos pestañas comprobó una factura, una invocación WebLN, recuperación tras navegar y una entrega local.
