# Ciclo de vida multijugador

## Auditoría previa

`main.js` crea el mundo una vez y espera a `mount` antes del primer dibujo.
`session.js` indexa objetos y captura las poses originales **antes** de jugar
en solitario. El mismo objeto `lab` se reutiliza en cada visita. El dibujo
consulta `lab.frame?.()` y el espejo puede crear su propio actor aun a solas.

```text
Antes
login / resume → delegación y bloqueo de pestaña → connect
  people (mesh) → shared (journal) → admin → appearance → social
  → fixtures → inventory → falls → flights → pool → environment → restore
logout / pagehide → temporizador y aprobación → disconnect anidados
  environment (antes) → pool → flights → falls → inventory → fixtures
  → social → appearance → admin → shared (antes) → people (mesh y actores)
  → shared (después) → environment (después) → identidad, bloqueo e interfaz
```

| Duración y responsable | Recursos, dependencias y destino |
| --- | --- |
| Aplicación, main y visit.mount | Botón, diálogo, eventos pagehide/pageshow, entrada y render. Se conservan. Ocultar la pestaña guarda posición y silencia la voz. Volver anuncia presencia y pide sincronización. |
| Mundo, session y main | Escena, cámara, controles, superficies, vídeo, sonido y AudioContext, espejos, mapa, índices, poses, pilas y trazas acotadas. Permanecen al salir. |
| Intento, visit, identity y visit-state | Firma local, extensión o teléfono, autorización, Web Lock, registro y vencimiento. pagehide conserva el registro para recuperar. logout elimina solo la visita correspondiente. La firma debe seguir válida para anunciar la salida. |
| Sesión, people y mesh | Presencia, estado, frame, posición, visibilidad, temporizadores, lote básico y cápsulas. WebSockets de sala con suscripciones de historial, presencia, perfiles y relecturas, heartbeat y reintentos. Cerrar el transporte termina las suscripciones. |
| Participante, mesh y people | Conexión RTC por ronda, espera ICE, dos canales, emisor, stream, etiqueta, muestras, esqueleto y actor. Una salida normal llama left y puede ceder objetos. La salida de la sala debe impedirlo. |
| Sesión, shared y ledger | Adaptadores, reservas, reloj de movimiento, hooks de puertas y botellas, mensajes, reintentos y checkpoints. La cola persistente de eventos firmados sobrevive. Restaurar después de cerrar la red usando los adaptadores aún disponibles. |
| Sesión, admin y model-panel | Autoridad, panel, firma pendiente, consultas de perfil, montaje y reparaciones. El panel de modelos posee su propio pool. |
| Sesión, appearance y social | Formulario y vista previa temporal, teclado, foco, chat, voz y lista que amplía el roster de admin. El micrófono y medidor local pertenecen a la sesión. Cada participante tiene fuente, medidor, paneo y ganancia. |
| Sesión, fixtures e inventory | Fuego, luces, monumento, inspección de sillas ampliada con objetos, taza y recibos, reserva ampliada de botellas, ofertas y teclas. La barra la crea social. |
| Sesión, falls, flights y pool | Sustitución de walker.tick, cámara, impactos, lanzamientos y callback de billar. El mundo conserva su simulación. |
| Sesión, environment | Selector de cielo, relojes, visibilidad, controles de música y vídeo. El adaptador de cielo puede reinstalar score.request durante restore. Restituir noche y retirar request al final. |
| Temporales, avatares y espejo | El caché de modelos cuenta reservas. Cada actor libera su clon. El último usuario libera geometría, mapas y material comunes. El probador controla su renderer, observador y animación. El espejo libera al jugador y puede volver a crearlo. |

### Hallazgos por lectura

- Diez envoltorios de desconexión sobre people. Una excepción corta el resto de esa cadena. Varios instalan su limpieza recién después de crear recursos.
- Quedan referencias en el mundo reutilizado, entre ellas mesh, status, message, reconcile, event, ack y synced. El cierre de journal no restablece incomplete. Esto demuestra retención de la última visita, por sí solo no demuestra crecimiento ilimitado.
- La espera de ICE usa un límite de 3,5 s sin cancelación al salir. Cerrar un participante no invalida su referencia pc. Un fallo al anunciar la salida precede a la cancelación de temporizadores.
- La concesión tardía del micrófono ya verifica la solicitud. El rechazo tardío puede escribir en el diálogo compartido. Hay avisos de administración con el mismo riesgo. La carga de actores ya coteja solicitud y participante, y el espejo valida su token.
- El laboratorio drill usa mesh, share, flights y pool sin la interfaz. Las pruebas de reglas también crean laboratorios mínimos y journal se prueba por separado. Son consumidores del contrato.
- El orden observado y las rutas de fallo no cuantifican fugas. Las mediciones se detallan más abajo.

## Contrato actual

```text
Intento o reanudación → identidad + bloqueo → beginSession(lab)
  → lifecycle.initialize → mismos once inicializadores → restore → vencimiento
  ↘ si falla, dispose de lo adquirido y propagación del error original

logout (olvida) / pagehide (conserva) / lab.disconnect (conserva)
  → dispose → invalidar signal → limpiezas LIFO
    → vencimiento y aprobación → environment → pool → flights → falls
    → inventory → fixtures → social → appearance → admin
    → shared y journal → posición → mesh → actores, espejo, lotes y presencia
  → restauraciones FIFO
    → habilitar traspasos y restaurar mundo → retirar score.request y reponer noche
    → cerrar identidad → liberar bloqueo → vaciar referencias y actualizar interfaz
  → exploración individual → nueva sesión con otro gestor
```

- `session.js` asigna una sola vez por visita `lab.disconnect=life.dispose`. La referencia capturada de una visita sigue apuntando a su gestor aunque empiece otra. El mundo conserva el último gestor cerrado para diagnóstico hasta la siguiente conexión. No hay recorrido del gestor por cuadro.
- El intento posee la identidad y el bloqueo hasta entregarlos a la sesión. Un intento cancelado no inicia otra firma ni escribe sobre un intento posterior. Al reanudar se valida la vigencia del intento y el registro, y se espera la liberación del bloqueo anterior. La salida de página no espera promesas. `lab.logout()` sigue devolviendo la operación de borrado condicional del registro.
- `initialize(fn)` revierte ante excepción o rechazo y conserva el error original. Los inicializadores de la visita son síncronos. Si un trabajo continúa en segundo plano, su propietario cancela o descarta el resultado. Cada `add(fn)` registra una adquisición en el momento de obtenerla. La limpieza se hace una vez por registro. Un registro tardío se ejecuta de inmediato sin retenerlo.
- `dispose()` invalida primero la señal, invoca todas las limpiezas y vacía ambas listas en la misma pila de llamadas. Es idempotente y admite reentrada. `after(fn)` se reserva para restauración en orden de registro. El orden se refiere a la **invocación**. Cuando dos pasos dependen de una promesa, encadenalos en una misma función. `await life.dispose()` espera las promesas devueltas por las limpiezas y entrega los errores. Los registros posteriores se esperan por separado.
- Los errores de limpieza se guardan en `life.errors` y se informan por consola o al receptor opcional de `createLifecycle(report)`. Usá limpiezas separadas si una puede fallar. `life.run(fn)` permite liberar ya un recurso con el mismo aislamiento, por ejemplo al salir un participante. Los rechazos de tareas no devueltas por un callback deben tratarse donde se crean.
- Cada conexión RTC invalida la ronda anterior, resuelve su espera ICE, retira callbacks, cierra canales, conexión y pistas remotas. La voz local es de social. El contexto global queda en sound. Cada modelo sigue delegando en sus gestores de recursos. El cierre de una visita no destruye la escena ni los modelos usados por otros consumidores.
- Las decisiones administrativas y la identidad siguen pasando por las mismas validaciones. Las firmas, tipos de evento, sincronización y generación de protocolo no se usan como mecanismo de cancelación local.

### Incorporar un sistema

Insertá la función en la lista de `visit.js` después de sus dependencias.
Capturá el gestor antes de esperar. Conservá los recursos de la aplicación y
liberá solo las adquisiciones propias. Ejemplo de un indicador de sesión:

```js
export function indicator(lab) {
  const life=lab.lifecycle
  const label=document.createElement('span')
  life.add(()=>label.remove())
  lab.dialog.querySelector('#members').append(label)
  const refresh=()=>{label.textContent=String(lab.mesh.peers.size)}
  document.addEventListener('visibilitychange',refresh,{signal:life.signal})
  const timer=setInterval(refresh,1000)
  life.add(()=>clearInterval(timer))
  refresh()
}
```

Si una carga no admite cancelación, al volver comprobá `life.closed` y el
token de la solicitud. Si caducó, liberá el resultado sin consultar la
identidad nueva. Para participantes compará también la instancia guardada en
el mapa. Restaurá los métodos que sustituiste y retiralos de lab al salir.

## Reproducción y línea base

Desde CryptaWeb, con las dependencias instaladas, Node 24 y Chrome disponible
para Playwright. El laboratorio utiliza dos relés en memoria sobre localhost,
cuentas efímeras y dispositivos de audio simulados. Las pruebas de navegador
sirven el último build, por lo que se debe reconstruir al cambiar el código.

```sh
npm run build:multiplayer
npm test
npm run test:rules
npm run test:avatars
npm run test:multiplayer
npm run test:stage
npm run test:actions -- --loopback
npm run test:cross -- --loopback
npm run test:scale -- --loopback
npm run test:continuity -- --loopback
npm run test:lifecycle
npm run test:lifecycle:stress
npm run build
npm run build:candidate
```

En la línea base, test, rules, avatars, multiplayer y stage pasaron sin ajustes.
Actions, cross en Chrome, scale y continuity agotaron la espera inicial de los
canales. Con dos WebSockets operativos por cliente se observó RTC en estado
`new` con candidatos mDNS. Las cuatro pasaron al usar las opciones de Chrome
de mp-tiger para loopback. El parámetro opcional reproduce ese entorno en las
mismas pruebas, sin cambiar sus aserciones ni el cliente de producción.
La suite posterior pasó con esas mismas condiciones, con hasta 16 sesiones,
120 enlaces y recuperación tras dos minutos sin relés. Las tres compilaciones
pasaron con la advertencia de Vite sobre el tamaño de los paquetes.

### Caracterización y auditoría adversarial

| Medida en Chrome | Antes | Después |
| --- | ---: | ---: |
| WebSockets al fallar el segundo constructor | 1 | 0 |
| Indicadores de presencia tras ese fallo | 1 | 0 |
| Referencias de sesión presentes en lab tras salida normal, de 16 inspeccionadas | 11 | 0 |
| WebSockets de sala tras salida normal de un cliente solo | 0 | 0 |
| Intervalos al entrar con sonido / tras salir | 12 / 2 | 12 / 2 |
| Listeners en window, document y diálogo tras salir | 30, 5, 2 | 30, 5, 2 |
| Geometrías y texturas del renderer tras recargar y salir | 2126, 99 | 2126, 99 |

El indicador y el socket huérfanos se reprodujeron antes de la migración.
Las once referencias fueron mesh, avatars, status, message, ready, left,
resync, reconcile, event, ack y synced. El intervalo ambiental de 50 ms y
el de 60 s persisten en solitario. La prueba no exige destruirlos.
La variación del DOM total entre builds no se usa como indicador de fuga,
porque hubo trabajo concurrente en el panel de avatares.

Las nueve pruebas de Node incluyen reentrada, referencias débiles tras GC,
rechazos, registro tardío, aislamiento, cancelación de firma y cierre durante
ICE y reintento de relay. Las pruebas de Chrome cubren entrada, posición,
recarga, visibilidad simulada, pérdida de relés, desconexión con silla y
micrófono, reanudación y segundo ingreso. Se inyectaron fallos al abrir un
socket, crear un reloj, firmar la salida y restaurar el billar, además de
una excepción y un rechazo deliberados. Se comprobó el orden de cierre,
el diagnóstico y la posibilidad de volver a entrar. La secuencia sintética
pagehide/pageshow inmediata descubrió una carrera durante la integración.
Se corrigió la espera del bloqueo y la invalidación independiente de la
restauración. También se retrasó la descarga GLB del probador hasta la visita siguiente.
Pasaron los ensayos adicionales mp-models, mp-mirrors y mp-avatar-ui. La
inspección de imports estáticos locales no detectó ciclos internos entre los
45 módulos JS del directorio multijugador.

### Resistencia y límites

`tools/mp-lifecycle-stress.mjs` combina los escenarios A–E en una serie de
50 visitas de dos perfiles. Uno permanece conectado y publica un cambio de
neón. El otro interrumpe una firma, inicia sesión, verifica la cabeza del
registro, cambia el color del avatar, abre el micrófono, envía voz por RTC,
toma una silla y sale. Alterna salir con voz activa y con permisos pendientes
que luego se conceden o rechazan. Los demás ciclos comprueban esas respuestas
después del ingreso siguiente. Las muestras se toman tras resolver el trabajo
simulado, permitir la salida del par y forzar GC con DevTools.

| Ciclo | Heap JS usado, MB | Listeners globales de Chrome | Nodos de Chrome | Geometrías / texturas | Redes anteriores vivas por WeakRef |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 27,96 | 175 | 948 | 2132 / 99 | 0 |
| 5 | 28,80 | 175 | 948 | 2132 / 99 | 0 |
| 10 | 28,78 | 175 | 948 | 2132 / 99 | 0 |
| 25 | 28,99 | 175 | 948 | 2132 / 99 | 0 |
| 50 | 29,10 | 174 | 948 | 2132 / 99 | 0 |

En las cinco muestras hubo 353 elementos en el documento, 30/5/2 listeners
en window/document/diálogo y dos intervalos de aplicación. Los dos sockets
que contó el servidor eran del participante que seguía conectado. La visita
cerrada quedó sin sockets, participantes, fuentes de voz, elementos de sesión
ni referencias de las 16 inspeccionadas. La prueba exige cierre de RTC,
canales fuera de estado abierto y pista local terminada.

El primer muestreo retenía una red mientras la prueba mantenía pendiente un
permiso de micrófono. Al resolverlo y repetir GC no quedó ninguna. Otra serie
detectó dos callbacks `OscillatorNode.ended` transitorios. La aplicación sigue
sintetizando sonidos en solitario. Se compara la distribución por tipo y evento
y se exige que terminen los callbacks temporales de audio antes de medir, con
límite de espera. `LIFECYCLE_LISTENERS=1` imprime el detalle por tipo.
`CYCLES` permite variar la duración del ensayo.

El heap creció 0,32 MB entre los ciclos 10 y 50. No se atribuyó esa diferencia
a una causa específica. GC, cachés, compilación y actividad del mundo limitan
la interpretación de una serie finita. No se observó acumulación de los
recursos de sesión inspeccionados. Los contadores del renderer no miden bytes
de VRAM. El ensayo no mide percentiles de tiempo por cuadro ni demuestra
ausencia de fugas a largo plazo. El retorno persistido y la visibilidad se
simularon con eventos, además de una recarga real. Quedan fuera del alcance
de estas mediciones los dispositivos físicos, las redes NAT reales, otros
navegadores y los relés públicos.

### Variación de listeners en la prueba de estrés

Dos fallos intermitentes de la prueba original tuvieron mecanismos de medición distintos. En el primero, los listeners de clic sobre botones pasaron de 15 a 16 mientras el total de Chrome bajó de 176 a 175. En el segundo, la distribución por tipo coincidió mientras el total subió de 175 a 176. Se investigaron en el laboratorio local con Headless Shell de Playwright, dos páginas, cuentas de prueba y medios simulados.

**Cobertura del DOM.** Runtime.queryObjects sobre EventTarget.prototype enumera los objetos JavaScript vivos. Un elemento conectado puede seguir teniendo un listener aunque su representación en JavaScript ya se haya recolectado. En la página individual, con el mismo total de 174 listeners, la consulta encontró 19 botones con clic tras GC y 100 después de recorrer el documento. Al consultar directamente los elementos del DOM se encontraron 83 listeners ausentes del primer recuento, incluidos botones del recorrido. Los registros históricos solo contienen cantidades y no permiten identificar por nombre el botón de aquella muestra.

**Momento de lectura.** La lista de objetos y Memory.getDOMCounters corresponden a instantes distintos. El audio del mundo sigue activo entre visitas. Durante la reproducción hubo muestras de 175 listeners enumerados y 176 en el contador, incluso sin fuentes de audio visibles en la lista. Se registró una fuente de 16 segundos ya activa y aún ausente de la lista al inicio de un sonido. En otra página aislada se programó deliberadamente un solo AudioBufferSourceNode con onended entre las lecturas. Con la instrumentación de Playwright ya inicializada, el par enumerados/global pasó de 14/14 a 14/15, luego 15/15 y finalmente 14/14 al terminar y forzar GC. Eso reproduce el salto de una unidad sin crear otra visita. No se guardó la identidad del callback del fallo histórico.

**Corrección en el ensayo.** El muestreo une los objetos del heap con los elementos del documento en un Set local. Se mantienen los destinos desconectados y los que no pertenecen al DOM. La prueba exige que la suma por tipo coincida con el total de CDP y que no queden callbacks de audio antes de fijar o comparar una referencia. Si no converge, falla con los contadores y el ciclo dentro del mismo límite de espera de 22 segundos. Se conservan las comparaciones originales por tipo, nodo, intervalos, GPU y total. Además se comprueba por WeakRef la liberación de lab.interact y las funciones onclick de los botones de #talk, incluidas las de entrega y rechazo.

Como control negativo, en una copia temporal del ensayo se añadió un listener de clic persistente a #prev después del ciclo 5. La prueba falló en el ciclo 6 al pasar de 100 a 101 clics y de 175 a 176 en el total. No se incluyó esa inyección en el código normal. La corrección solo afecta las herramientas de prueba.

**Resultados tras la corrección.** Pasaron build:multiplayer, test:rules, test:lifecycle (incluidas las nueve pruebas de Node), test:stage y test:interactions (14/14). Se ejecutó test:lifecycle:stress en tres procesos distintos, con el mismo artefacto multijugador. Para la serie larga se usó CYCLES=100 y LIFECYCLE_LISTENERS=1. El conteo de funciones por referencia débil se incorporó tras iniciar la primera serie.

|Serie|Ciclos|Muestras|Listeners CDP|Nodos CDP|Redes retenidas|Funciones retenidas|Heap en ciclo 5 y al final, MB|
|---|---:|---:|---:|---:|---:|---:|---:|
|1|50|5|175|948|0|Sin sonda|28,39 → 29,20|
|2|50|5|175|948|0|0|28,46 → 29,21|
|3|100|6|175|948|0|0|28,46 → 29,38|

En las 16 muestras aceptadas se mantuvieron 353 elementos de documento, 30/6/2 listeners en window/document/diálogo, los dos intervalos del mundo y 2.132 geometrías y 99 texturas. No quedaron hooks ni nodos de sesión. Los dos sockets corresponden al otro participante. La distribución de listeners coincidió con la referencia de cada proceso en los ciclos comparados. Estos valores describen este navegador y esta compilación. La prueba compara con la visita de calentamiento y no fija cantidades específicas del navegador.

En la serie larga el heap tras GC midió 28,92 MB en el ciclo 10, 29,14 en el 25, 29,23 en el 50 y 29,38 en el 100. La diferencia de 0,15 MB en los últimos 50 ciclos incluye también los datos del instrumento, que guarda referencias débiles por visita. No se aisló la contribución exacta de cada componente. No se observó acumulación de los listeners ni de los recursos de sesión inspeccionados. Una serie finita no permite descartar cualquier fuga futura ni cuantificar memoria nativa o VRAM.
