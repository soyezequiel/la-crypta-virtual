# Interacciones de La Crypta Virtual

## 0. Auditoría previa sobre 87eba30

Árbol inicialmente limpio. Últimos cambios en fotos del top, asignaciones de avatares y ciclo de vida multijugador (bffeaaa). La última modificación de controls fue 3672e9b. El gestor de sesión desinstala hooks y restaura el mundo, pero conserva controles, escena y audio.

```text
Antes
main → controls → interact / point / prompt → pc, monument, sound, pay,
                 │                           wall, play, cafe, bottles, walker.doors
                 └→ movimiento, visita, HUD, captura y gestos
main → draw → cafe.update + bottles.update + state.prompt → DOM
visit → shared / fixtures / environment / inventory / admin → hooks de propietarios
```

### Matriz de caracterización

C indica E, clic primario capturado sin carga o botón #use. P indica coordenadas del menú (también mouse) o tap en exploración. V es el orden **anterior** del aviso genérico activo. El primer acierto consumía la entrada salvo rechazo explícito con retorno falso. Los botones de HUD tienen ruta propia. Las medidas son unidades del mundo. Una celda con varios textos indica variantes por estado.

|Objeto|Acción|Entrada|Condición y selección|Orden C/P/V|Texto|Efectos|Restricción|Dependencias|Multijugador|
|---|---|---|---|---|---|---|---|---|---|
|Mano|apoyar, llenar, dejar o soltar|C / P|carrying para C, held para P|1/1/oculta|Apoyar o soltar, Soltar|release('interact'), P consume sin soltar|P permite taza, colocación en curso consume C|bottles, grip, cafe|released, vuelo o gesto|
|Botellas, termo, frasco, velas, figuras y otros props|tomar|C/P/pickup|esferas rotadas, distancia .08–2.25, extra .032/.016, minimiza distancia corregida por radio y desvío|2/2/HUD|Agarrar + nombre|take, mano, luz, sonido|mano libre, no roto, primer opaco, reserva denegada consume|bottles, pieces, grip, firstHit|reserve, aviso Objeto ocupado o sincronizando|
|Sillas y pilas|sacar superior, levantar y arrastrar|C/P/pickup|chairAim .025/.018, centro hasta 2.65, impacto <2.25 compite con props|2/2/HUD|Sacar silla de arriba, Agarrar …, Retrocedé para sacar la silla|topChair, wrist, sonido|no stored, sin opaco, hueco de pila|chairs, doors, collisions|misma reserva y lease|
|Bidón|reponer o cambiar|C/P/pickup|caja del grifo <1.9 cuando falta tanque o ración|2 tras props/igual/HUD|Cambiar bidón, Reponer bidón|refill, reset|reservar tanque, excluye llenado|taps, liquid|reserve|
|Muro|firmar o abrir ficha|C/P|zona, plano ≤3.9, UV 2048×1200 y ranura|3/3/3|Dejar mi firma, Ver firma|pausa, cierra menús, focus y diálogo|archivo, QR, ocultar y moderar son propios|wall, wall-event, red y firma|canal de muro independiente, permisos propios|
|Cafetera|consultar|C/P|delante, y<13.34, bandeja cerca, caja panel|4/4/1|Consultar cafetera|sonido y aviso según brew|tiene precedencia interna|coffee|sin cobro, recibo separado|
|Taza|levantar|C/P/grab|empty/rest, punto elevado .043, radio .094 P o .108/.21 C, o grifo actual|4/4/HUD|Agarrar taza|lift, audio|alcance 1.9 (vidrio 2.45), altura <1.8, reserva|coffee, grip|cup.reserve y schedule|
|Dispenser|llenar|C/P/fill|sin sorbos, caja de grifo cercano por delante, tanque en casa con ración|1 o 4/4/HUD|Llenar con agua, Sirviendo agua…|fill, busca taza si lejos|held/empty/rest, si suelta debe estar lejos del grifo y jugador según canFill|coffee, taps|reserva taza y comprueba tanque|
|Postnet / TV|abrir|C/P|zona, distancia del rayo a pantalla <.215/.146 antes de intersectObject(panel)|5/5/5|Usar postnet, Ver top de zaps|pausa, cierra, audio, pay.open|diálogo gestiona pago y contactos|postnet, pagos, meteors, cafe|recibo gestionado aparte|
|Selector solar|día/noche|C/P|placa ≤2.5, rayo <.225|6a/6a/2a|Hacer de día/noche · 15 min|sky.use|solo sesión con selector|play, environment|solicitud firmada|
|Brasero|avivar|C/P|evento, d²<5.3, rayo²<.19|6b/6b/2b|Avivar las brasas|stoke, audio, resetView, wake|layout activo|patio, play|onFire|
|Neón|alternar|C/P|d²<8.6, rayo² a ficha <.042 o cartel <.46|6c/6c/2c|Apagar el neón, Encender el neón|uniform, audio, resetView, wake|zona|play, home|onLight revierte si falla|
|Billar|tirar o rearmar|C/P|zona, plano z=3.885 dentro del paño, C admite mirada transversal y bola no caída más alineada|6d/6d/2d|Tirar con la blanca, Rearmar la mesa|table.shoot, audio, wake|quieta, taza empty/rest, P exige paño|playthings, billiards, CSS pool y aiming|hook de mesa, historia|
|Obelisco|alternar torre|C/P|y>7.99, x>.3, d<2.55, caja o dot>.987 solo en C|7/7/6|Encender Obelisco, Ocultar Obelisco|discover, resetView, tip|alcance|monument, sound|fixtures envuelve toggle|
|Escenario|reproducir/detener|C/P|evento, y 27.8–35.9, z≤4.1, d²≤42, caja|8/8/4|Escuchar escenario, Detener música|toggleStage, aviso en menú|muted muestra Subí Música… y consume|sound, music|environment reemplaza método|
|Laptop|video|C/P|zona estudio, d²<6.1, dot>.93 C o caja P|9/9/7|Ver Intro de la CC, Continuar video, Pausar video, Reintentar video|toggle, audio, zoom en update|reachable|laptop, video|pc.intent si instalado|
|Puerta|alternar|C/P|piso ±.9, alcance 1.92 o 2.48, visible en sight, C minimiza distancia −1.24 orientación − bloqueo, P primera hoja/herraje visible más próximo|10/10/8|Abrir/Cerrar + nombre, Dejá espacio para girar|invierte open, borra blocked|solo activo, blocked permite invertir|Doors, Walker, sillas|onIntent revierte commit fallido|
|Objeto en mano|lanzar|F si held, mouse izq., botón Tirar|carga por fuente hasta 950 ms, soltar la misma|propia|Tirar, Mantené clic|throw, velocidad, giro|no placing, misma referencia, anular en cancelación|grip, bottle-collisions|released, flights|
|Mano|inspección y distancia|derecho, Girar, drag, rueda, rango|carrying, rotación sustituye mirar|propia|Girar, Listo, Cerca/Lejos|wrist, wake|Ctrl+rueda solo agachado, sin modal|bottles, grip|movimiento compartido|
|Mano|apoyar, soltar|place, G/drop|G primero drop, taza cae a put|propia|Apoyar, Soltar, Apuntá a una superficie plana y libre|soporte, impulso o vuelve si unstacking|place explícito consume fallo, silla no usa apoyo|grip, firstHit|lease / finish|
|Taza|beber o dejar|F/sip, G/put|held con sorbos para beber, grifo/mesa/bandeja o soporte|tras mano|Tomar, Dejar taza, Taza vacía, sorbos|sip o put|no durante sip, soporte plano y cinco puntos|coffee|gestos compartidos|
|Objetos y rotos|devolver/reparar|R/return|mano o roto más cercano (HUD limita impacto <3 o casa <2.25, R busca global)|propia|Devolver, Reponer + nombre|reset, reassemble o return|canRepair y repair del admin|bottles, coffee|admin valida, historial|
|Participante|ofrecer/aceptar/rechazar|H/J, botones|canal abierto, visible <2.5, manos y oferta vigentes|independiente|Esperando…, J · Rechazar|offer/answer/take|nonce, dueño y head, diálogo y edición|inventory, shared|finish, begin, accept/take|
|Comunicación|chat y voz|T/V, botones, mantener|activo, captura antes del teclado del juego|independiente|barra social|mensaje o micrófono|visibilidad, foco, permisos|social|mesh|
|Visita|mover, saltar, mirar, pausar|WASD, Shift, Ctrl/C (también X en el cambio concurrente), espacio, pad, drag, Enter, Esc, flechas, menú|captura o táctil, arranque WASD escritorio|independiente|Explorar, Continuar, tips|walker, audio, cámara|blur, ocultar, resize, pointerlockchange|controls, walk, photo-view|pose|
|Entorno|noche, cielo de zaps, evento, ajustes y vistas|N, Z, aviso, botones y rangos|N habilitada, Z con alerta, menú|independiente|tips por parada|viewer, go, layout|noche deshabilitada en sesión, fiesta sujeta a intent|controls, garden-layout, meteors|admin valida fiesta|

### Hallazgos y riesgos comprobables

- Intencional por código y pruebas. La pausa de visita permite E y clic en la escena salvo puertas. No equivale a un modal. Los paneles abiertos absorben clic y filtran teclas. Pointer lock usa centro, el tap exige desplazamiento menor a 6 px, sin segundo dedo ni cancelación. F con taza bebe, clic puede lanzarla. HUD de café y de objetos funciona también en visita.
- Órdenes divergentes comprobados por lectura. Si coincidieran muro y panel, E abriría muro aunque V anunciara café. También play antes de postnet o muro en V y escenario antes de postnet u obelisco. Falta demostrar coincidencia en el mapa. Una reserva fallida de prop consume, mientras act de taza podía devolver false y dejar seguir. No generalizar esos retornos.
- Cada draw actualiza simulación, gestos y HUD de taza y props, aun en menú. Luego prompt activo consulta ocho grupos siempre, más aimed si no hay mano/foco. atPanel y canFill se repiten. play.target reutiliza shot y point. pc.click y doors.tap mezclan prueba y mutación. No ejecutar use/tap/click para comparar decisiones.
- firstHit filtra por cajas y bloques de 64 triángulos, restaura drawRange y far. La visibilidad de props se reutiliza con revisión de puertas y desplazamientos menores a .06. grip.place y coffee.support comprueban superficies al actuar. No hay oclusión global para objetivos con zona/caja. Walker y Doors resuelven colisión, el resolver debe respetar esas fronteras.
- shared.begin valida carga, desconexión, vuelos y dueño. Los movimientos comprueban generación, secuencia y cabeza. releasePeer transfiere o recupera. inventory, fixtures, environment, admin y mesa instalan hooks después de controls y los retiran al desconectar. Capturar métodos reemplazables durante el montaje rompería esa ruta. El render duerme al converger y se despierta por input/medios o cambios del mundo.

## 1. Línea base

Node 24.15, Chrome local, Playwright, Windows, RTX 3080 Ti. Se guardaron las compilaciones iniciales antes de modificar producción. npm test y test:rules pasan. Los catorce scripts solicitados pasan, con una repetición del muro. El primer intento usó 127.0.0.1 en el enlace compartido y falló la aserción del QR. Se conservó el bind privado y se anunció http://localhost:5204/ con CRYPTA_PUBLIC_URL. Archivo temporal, credenciales efímeras, relés de memoria, WebSockets públicos interceptados, servicios de pago simulados. Browser y los dos ensayos mobile se aislaron con rutas de Playwright y bloqueo de DNS externo. Ningún fallo funcional confirmado en la base.

La caracterización adicional de teclado, mouse, tacto, agacharse, modal, blur durante carga, pausa, oclusión y cambio brusco pasó en ambos perfiles. El laboratorio probó además recepción remota, pérdida y recuperación de lease, reinicio y desconexión. Un barrido sintético de los diez grupos (1.024 combinaciones) registró las decisiones originales en C y P y el texto. En 124 combinaciones artificiales el orden de V difiere del de C. No es una tasa de fallos en visitas reales.

Durante las mediciones aparecieron cambios concurrentes en controles, ayuda, Walker y perfiles de zaps. La copia de trabajo para la migración incorporó X, Ctrl, el bloqueo opcional de teclado y el manejo de beforeunload. Se aislaron las compilaciones y capturas posteriores en work. Los perfiles del navegador contabilizan rayos de cámara por separado de las llamadas a raycast de mallas.

## 2–5. Contrato, registro, contexto y resolución

Se probó el núcleo antes del piloto. Un grupo con ID repetido llegó a instalar y limpiar su primer miembro. Se agregó comprobación previa para que un duplicado no toque recursos. Los ensayos cubren empates, baja idempotente, uso posterior del mismo ID, bloqueo, consumo, rechazo, nueva detección y lámpara temporal. El registro se arma fuera del render, ordenado por intención. Los adaptadores capturan sus dependencias, sin pasar la escena completa a detectores.

## 6. Piloto

Laptop fue la única acción registrada en el primer corte. Se separó hit de click y se mantuvo el método público. Se guardaron resultados de la implementación antigua en un archivo de trabajo, con espía en pc.intent. Dos perfiles × 30 posiciones/orientaciones × 15 puntos comparados sin reproducir video. Coinciden 900 decisiones directas, 60 consultas centrales, etiquetas y posiciones. El alcance se ejercitó variando x entre 0 y 3 de desplazamiento, sin inventar una distancia que el detector no devuelve. nearby en 20.000 consultas promedió 0,43/0,44 µs antes y 0,245/0,39 µs en el piloto (escritorio/táctil, muestra única). Pasaron recorrido, modal, prioridades y las 1.024 combinaciones sin diferencias visuales.

## 7–8. Cortes y aviso común

Cada incorporación repitió el barrido de prioridades. Se migraron escenario, obelisco, puertas, play (incluye billar), postnet, panel, taza, muro, selección física y mano. Se mantuvo la competición geométrica compartida de sillas, bidones y props dentro de aim, porque partirla en varios candidatos alteraría el puntaje y duplicaría la búsqueda. Misma razón para el plano y la asistencia del billar dentro de play. Pasaron cruces y rayos, música y navegador del corte de jardín, billar y mp-pool, fluidos, wall-unit, física y leases. El barrido confirmó que las acciones C/P permanecen iguales en los casos disponibles.

Se eligió que el aviso siga el orden de la ejecución anterior. Cuando dos detectores coinciden, el texto, las clases de billar y la conservación del aviso auxiliar dependen del ganador. Un rechazo explícito termina el despacho, incluso el de reserva de taza que antes podía abrir otra función. Los avisos de mano y café conservan sus barras. La decisión no se guarda para un próximo evento.

## 9–13. Entradas, coste, sesiones, extensión y pruebas adversariales

- controls conserva movimiento, captura y umbral de tap, preferencias, teclas del recorrido y UI de visita. input.js traduce E/R/F/G, carga, rotación, rueda y botones de las barras. El rango absoluto sigue junto a wrist. El gesto táctil termina solo al soltar el mismo puntero. La carga mantiene su fuente. F con taza va a beber y el ratón conserva el lanzamiento.
- Los HUD calculan dos resultados locales que main comparte con la presentación dentro de un draw. La ejecución siempre vuelve a detectar. Se mantienen los rayos finitos, la caché geométrica de bloques y los filtros de cada propietario. No se añadió reloj, RAF, ordenamiento por frame ni índice espacial.
- inventory registra entrega y rechazo con life.add(group(...)). Se mantienen sus filtros de teclado, botones, checks de canal, head, dueño, nonce y distancia. El chat y la voz capturan texto y audio en social, fuera de la selección del mundo. El selector del cielo sigue entrando por play.sky y se retira al desconectar. No se reemplaza ninguna función de red.
- La lámpara solo existe en pruebas. Se instaló en la escena real por state.interactions.register, se probó con teclado, mouse, tap fuera y dentro y botón táctil. Un MutationObserver comprobó cero cambios en #use durante 30 presentaciones idénticas. Se quitó dos veces y dispose corrió una.
- El ensayo original de navegador encontró una llamada residual a point en pointerup después de separar entradas. Se corrigió a input.point y se repitió la suite. Se agregó un tap real sobre la laptop durante exploración. La revisión también encontró que la barra de taza podía omitir panel durante sip. Se unificó su consulta con target. Se impide ejecutar muestras de presentación incluso al reutilizar el contexto. El laboratorio usa entregas sintéticas sobre receptores reales además de los participantes locales de test:stage.

## Arquitectura final y guía de extensión

```text
main → interactions/index → registry (rutas por intención) ← registro de inventory por visita
  │            │
  │            ├→ input → context → resolver → regla elegida → execute → propietario → hooks vigentes
  │            │                       ↑           └→ describe → prompt → #use
  ├→ controls ─┘                       │
  └→ draw → HUD de cafe y bottles → state.prompt(muestra del mismo draw)
                 │
                 └→ barras contextuales, luz, retícula y física propias
```

**Prioridades.** El registro separa por intención. Dentro de interact se busca en el orden de la antigua ejecución. Menor valor primero, misma prioridad por orden de alta. Los huecos permiten insertar una regla. Los números codifican la precedencia, cada sistema conserva sus propias pruebas de alcance, orientación, oclusión y puntaje. No se reúnen ni ordenan candidatos por frame.

|Orden|ID|Selección|
|---|---|---|
|10|held|Centro usa carrying. Punto con held consume. La taza en mano admite apuntar.|
|20|pickup|Un único aim arbitra props, sillas y reposición de bidón.|
|30|wall|Al explorar, alcance de 2 m. E sostenida 600 ms o botón táctil. Un clic o toque directo se consume. En la vista del menú se pueden seleccionar firmas hasta 3,9 m.|
|40|coffee|Panel antes que llenado y toma. Los últimos usan la barra de taza.|
|50|postnet|Terminal antes que TV.|
|60|play|Selector remoto, brasero, neón y mesa con sus reglas internas.|
|70|obelisk|Cercanía asistida o impacto directo.|
|80|stage|Volumen cero consume con aviso.|
|90|laptop|Cercanía asistida o caja precisa.|
|100|doors|Solo exploración. Se puede invertir una hoja bloqueada.|

**Contrato.** registry.js define Interaction en JSDoc. Son obligatorios id único y execute síncrono. Por defecto intent es interact, prioridad 0. detect devuelve el objetivo o un valor falso para continuar. Si falta, la regla es un comando sin objetivo. available falso detiene la búsqueda. resolve devuelve none, blocked o available. dispatch detecta de nuevo y devuelve none, blocked, consumed, rejected o executed. El retorno false de execute significa rechazo y 'consumed' indica que la entrada fue absorbida sin ejecutar la acción. Un comando que inicia un trámite o llama a un propietario con retorno vacío cuenta como despachado. Su eventual confirmación remota pertenece al propietario. No se infiere autorización de una selección. Para un bloqueo informativo, describe puede consultar el estado y devolver su aviso. El campo blocked de una puerta indica un impedimento físico que permite la inversión, por lo que no equivale al bloqueo del resolver.

El contexto distingue intent, inputType, active, modal, pointer, source, x/y y la muestra visual efímera. El diálogo multijugador conserva el bloqueo de eventos en visit y el filtro de inventory. Los modales de firmas y pagos se consultan desde la composición. pointer nulo indica mira. source conserva el identificador de carga o el estado de inspección, x/y son deltas de rotación o zoom. El contexto de presentación se reutiliza. No retenerlo. La entrada crea uno nuevo. Los comandos no esperan promesas del mundo. Los controles directos de HUD siguen validándose en el propietario. F y G consultan la mano antes de resolver la acción de taza. R conserva su ruta de reparación. Los eventos sobre el menú solo inician exploración si el punto quedó sin interacción.

**Incorporación.** El siguiente ejemplo pertenece a un ensayo con una escena montada. El [caso ejecutable](../tools/interaction-lamp.mjs) cubre el alta con la cámara quieta, actualización, entrada fuera del blanco, baja y limpieza.

```js
let encendida = false
const retirar = state.interactions.register({
  id: 'lamp', priority: 45,
  detect: ctx => ctx.active && (!ctx.pointer || Math.abs(ctx.pointer.clientX - innerWidth / 2) < 40),
  describe: () => encendida ? 'Apagar lámpara' : 'Encender lámpara',
  execute() { encendida = !encendida }
})
// Al desmontar la prueba
retirar()
```

Para una entidad de producción, delegar el hit real y la orden al propietario. Añadir su regla en scene, coffee o hand según corresponda, o conectar un grupo desde index. Para acciones contextuales, describir el estado del objetivo con texto o {label,pool,precise,keepTip}. El retorno vacío reserva el espacio para una barra independiente. Las altas, bajas y cambios con enable(id, boolean) invalidan el aviso activo por el wake existente. Si la acción cambia el mundo mientras la escena está en reposo, su propietario debe despertarla como hace con cualquier cambio visible. cancel abandona gestos al pausar o desactivar. dispose libera recursos al retirar. group libera en orden inverso incluso ante un error de limpieza. Para una visita, usar lab.lifecycle.add(state.interactions.group(reglas)). El registro base dura tanto como la escena. No se creó otro gestor.

**Otro dispositivo.** Agregar la captura en input.js, normalizar la intención y pasar el origen a send. Para apuntado explícito usar point con clientX, clientY y pointerType. Mantener una fuente estable en pulsación y liberación, cancelar al perder la captura y evitar un clic posterior a una carga. Reusar las reglas existentes. No se incluyó soporte para otro dispositivo.

### Alcance y complejidad

|Medida textual de controls.js|87eba30|Con cambios concurrentes de teclado|Final|
|---|---:|---:|---:|
|Líneas|423|440|353|
|Condicionales if|106|110|71|
|Operadores lógicos dobles AND y OR|94|98|63|
|Llamadas addEventListener en el archivo|12|14|9|
|Accesos directos a pc, bottles, monument, pay, wall, cafe, play o doors|57|57|0|
|Parámetros de controls|12|12|6|

Son recuentos de texto, no complejidad ciclomática ni total de listeners del juego. controls aún conoce Walker, ajustes de audio, vistas y mensajes de navegación. El recorrido estático de imports locales literales de 138 módulos JS en src no encontró ciclos.

- Modificados por esta tarea en src — controls.js, main.js, bottles.js, coffee.js, doors.js, laptop.js, playthings.js y multiplayer/inventory.js. package.json agrega tres comandos.
- Nuevos en src/interactions — registry.js, context.js, resolver.js, scene.js, hand.js, coffee.js, input.js, prompt.js, index.js y AGENTS.md.
- Nuevos en tools — interaction-core.mjs, interaction-priorities.mjs, interaction-scene.mjs, interaction-tour.mjs, interaction-shared.mjs, interaction-lamp.mjs, interaction-pilot.mjs, interaction-profile.mjs e interaction-scale.mjs. Este documento es docs/interaction-refactor.md.
- En el seguimiento de memoria se actualizaron tools/mp-lifecycle.mjs, tools/mp-lifecycle-stress.mjs y docs/multiplayer-lifecycle.md.
- Sin eliminaciones de archivos. Se retiraron las rutas y adaptaciones transitorias del piloto. Se conservan click, tap, toggle, target, use, act, take, release y state.prompt para sus consumidores. La única llamada del proyecto a controls se actualizó en main.
- Cambios simultáneos ajenos conservados — README, index, walk, teclado de controls y tools/controls, además del cambio de perfiles a9ce417. El documento distingue la línea base inicial de la copia que ya incluía esos cambios. No se tocó el protocolo, los permisos, las físicas, los estilos ni el procesamiento de pagos.

## 14. Comparación de rendimiento

La comparación usa las compilaciones guardadas de 87eba30 y las integradas con los cambios concurrentes. Se reprodujeron las dos con el mismo ejecutor de Playwright, Headless Shell en Windows, captura de puntero simulada, perfil performance, ventana 800 × 450 y red local. El modo compartido simula una cuenta en el laboratorio. La actividad de otra tarea y el cambio de navegador durante la batería general impiden atribuir sus diferencias de duración al refactor.

- Cada perfil repite tres veces por versión y modo. Se informa la mediana de tres resultados por columna. En movimiento alterna ±0,025 en X y despierta al Walker. Para giro usa look(115, 0). Se descartan ocho intervalos y se miden 120. FPS cuenta renders efectivos y los tiempos son intervalos de requestAnimationFrame. La pausa en reposo cuenta frames del motor durante 600 ms tras estabilizar y esperar otros 350 ms.
- Cada aviso usa 200 consultas de calentamiento y 4.000 llamadas a state.prompt. El coste con barras incluye 300 repeticiones de cafe.update, bottles.update y prompt con tiempo de simulación cero. Es un ensayo síncrono instrumentado. Las consultas contadas son métodos públicos de selección, excluyen funciones privadas y escenario. setFromCamera cuenta rayos preparados y raycast cuenta llamadas sobre geometría, separadas de las intersecciones analíticas.
- La latencia de despacho incluye construir y despachar 500 eventos de E hasta un espía en pc.intent. Se comprueban las 500 llamadas. Excluye hardware, presentación del frame y red. El heap usado se obtuvo por CDP después de forzar GC. No se midieron las asignaciones individuales.
- En el banco sintético se usó un calentamiento y cinco series de 50.000 resoluciones por caso. Los detectores solo comparan un índice. El sistema anterior carecía de un registro variable equivalente.

|Reglas|Primera en µs|Última en µs|Ninguna en µs|
|---:|---:|---:|---:|
|10|0,0381|0,1492|0,0965|
|50|0,1328|1,1194|0,6696|
|100|0,0649|1,4903|1,3023|
|500|0,0842|6,7654|5,7549|

La salida temprana limita el coste de un primer acierto. El recorrido completo crece con el número de reglas de la intención. No se justifica un índice espacial adicional para los diez grupos actuales.

### Resultados por modo

Cada celda compara base → integrada. Se repitió escritorio completo en orden inverso porque en la primera serie la base osciló entre 40,68 y 54,55 FPS en movimiento, con mediana 46,76, frente a 60 en la nueva. En giro la primera mediana fue 54,96 frente a 60. La repetición eliminó esa diferencia y es la usada para escritorio en las tablas. No se atribuye una mejora de FPS al cambio.

|Modo y acción|FPS|Intervalo medio ms|p95 ms|p99 ms|
|---|---:|---:|---:|---:|
|Escritorio, movimiento|60 → 60|16,67 → 16,67|16,8 → 16,8|16,8 → 16,8|
|Escritorio, giro|60 → 60,01|16,67 → 16,66|16,7 → 16,7|16,8 → 16,8|
|Táctil, movimiento|60 → 60|16,67 → 16,67|16,7 → 16,8|16,8 → 16,8|
|Táctil, giro|60 → 60|16,67 → 16,67|16,8 → 16,7|16,8 → 16,8|
|Compartido, movimiento|60 → 60|16,67 → 16,67|16,7 → 16,7|16,8 → 16,8|
|Compartido, giro|60 → 60|16,67 → 16,67|16,8 → 16,8|16,8 → 16,8|

|Modo|Despacho E en µs|Heap JS en MB decimales|Frames en reposo|Aviso vacío en µs|Aviso panel en µs|
|---|---:|---:|---:|---:|---:|
|Escritorio|5 → 6|28,22 → 28,25|0 → 0|2,45 → 2,02|4,35 → 0,35|
|Táctil|8,4 → 7,4|28,22 → 28,31|0 → 0|2,65 → 1,88|5,45 → 0,50|
|Compartido|9,8 → 7,4|29,46 → 29,49|0 → 0|2,25 → 2,17|5,22 → 0,30|

### Coste por situación en escritorio

El aviso incluye resolución y presentación. Las columnas de rayos y raycast corresponden al ciclo completo con barras. Las consultas públicas del aviso son un subconjunto de las pruebas geométricas. La superposición fuerza la detección del obelisco en la vista de laptop, sin añadir una entidad a producción.

|Vista|Aviso µs|Con barras µs|Consultas aviso|Rayos cámara con barras|raycast con barras|
|---|---:|---:|---:|---:|---:|
|49, sin blanco|2,45 → 2,02|5 → 10,67|8 → 6|0 → 0|0 → 0|
|57, laptop|2,10 → 1,48|5,67 → 6,67|8 → 5|0 → 0|0 → 0|
|82, varios cercanos|3,85 → 0,75|22,67 → 21,33|8 → 2|7 → 4|0 → 0|
|74, panel|4,35 → 0,35|24 → 22,67|8 → 1|7 → 3|1 → 0|
|83, TV|4,25 → 2,25|20,33 → 18,67|8 → 2|7 → 4|1 → 1|
|Superposición|1,60 → 0,95|5,33 → 5,33|7 → 3|0 → 0|0 → 0|
|Frasco en mano|1,30 → 0,23|12 → 8,33|7 → 0|0 → 0|0 → 0|

En test:interaction-bench el p95 de la segunda vuelta de render fue 3,3 → 10,8 ms durante la ejecución general con carga variable. Al repetir secuencialmente con el mismo lanzador, las 168 muestras de la segunda vuelta dieron mediana 1,5 → 1,5 ms, p95 2,8 → 3,3 ms, máximo 5,1 → 5,5 ms y cero cargas de textura repetidas en las dos versiones. Es un ensayo de render directo. No mide solo la selección.

El aumento de 5 a 10,67 µs sin blanco motivó otra comprobación en orden base, integrada, integrada, base. Se usó el mismo entorno de escena con las sondas de Three, sin envolver los métodos públicos, en series de 3.000 llamadas y descartando las dos primeras de nueve. Las medianas de cada sesión en µs fueron las siguientes.

|Operación|Base 1|Integrada 1|Integrada 2|Base 2|
|---|---:|---:|---:|---:|
|Vista 49 con barras|6,600|6,667|7,200|6,767|
|Vista 57 con barras|4,600|4,433|4,267|5,167|
|E hasta el espía|4,067|4,433|4,133|4,167|

No se reprodujo la duplicación del tiempo sin blanco en el ensayo sostenido. Hay variaciones pequeñas en ambos sentidos. En estos perfiles no se detectó una regresión significativa de tiempo de frame ni actividad nueva en reposo. Los resultados no permiten generalizar a otro hardware.

## 15. Comprobación y limpieza

|Prueba o grupo|Base|Después|
|---|---|---|
|build, build:multiplayer|OK|OK, Vite advierte sobre tamaño de chunks|
|npm test, test:rules|OK|OK|
|test:controls, test:browser|OK|OK|
|test:bottles, test:chairs, test:candles, test:figurines, test:cup|OK|OK|
|test:wall|OK tras corregir la URL del QR|OK|
|test:postnet|OK con servicios simulados|OK con servicios simulados|
|test:actions, test:multiplayer|OK|OK|
|test:interaction-bench|OK|OK|
|test:mobile, test:mobile-motion|OK|OK, ocho hashes de mobile coincidentes, mismos triángulos y llamadas|
|test:stage, test:lifecycle|Sin comparación inicial de ambas suites completas|OK|
|test:lifecycle:stress|OK, 50 ciclos|OK, 50 ciclos en la repetición final|
|test:interactions|Nuevo|14/14|
|test:interaction-scene|Recorrido original y ampliado en la base|Recorrido, lámpara y visita compartida|

La batería de catorce scripts se completó en una copia aislada del corte integrado. En cada corte se ejecutaron cruces y comprobaciones específicas. No se ejecutó la batería gráfica completa por cada propietario. Tras los ajustes de registro, consulta de taza, mapa de teclas y cancelación se repitieron compilaciones, controles, taza, núcleo, pruebas generales, reglas, escena y ciclo de vida según el cambio. Se preservó el trabajo concurrente en los lanzadores de navegador, que incluye tools/test-browser.mjs. El ejecutor final de escena también lo usa. No se redujeron las aserciones existentes.

**Ciclo de vida.** En dos pruebas intermedias falló el contador de listeners por una unidad, una vez en botones y otra en el total de CDP. Se inspeccionaron las suscripciones por tipo y los botones. No se reprodujo crecimiento acumulativo en la prueba diagnóstica ni en la última ejecución sin instrumentación adicional. En los ciclos 5 y 50 del ensayo final hubo 948 nodos, contadores de listeners [30, 6, 2], 176 y 175 listeners de CDP respectivamente y cero referencias de sesión retenidas. El heap reportado por stress pasó de 28,42 a 29,23 MB frente a 28,32 a 29,11 MB en la base. El seguimiento posterior identificó dos fallos de muestreo. La [investigación del ciclo de vida](multiplayer-lifecycle.md#variación-de-listeners-en-la-prueba-de-estrés) registra la reproducción controlada, la corrección y las nuevas series.

**Regresión y extensión.** Para una nueva regla agregá una prueba en tools/interaction-priorities.mjs con dos objetivos simultáneos, verificá primero describe sin ejecutar y luego dispatch con un cambio de estado. Usá tools/interaction-core.mjs para las reglas de registro y tools/interaction-lamp.mjs para el DOM. El recorrido verifica los eventos de captura efectiva antes de provocar pointercancel o liberar la captura durante una carga. En ambos casos la carga termina y el frasco queda en la mano.

**Reproducción local.** Desde CryptaWeb, con las dependencias instaladas y Headless Shell de Playwright disponible, los siguientes comandos ejecutan los casos nuevos. Para el diferencial guardá los dos artefactos previos en las rutas que se pasan al perfilador. Usá un directorio de trabajo existente para los datos. El piloto compara posiciones, detecciones y etiquetas y sustituye la ejecución del video por un espía.

```sh
npm run build
npm run build:multiplayer
npm run test:interactions
npm run test:interaction-scene
node tools/interaction-pilot.mjs work/interaction-run/base work/laptop.json record
node tools/interaction-pilot.mjs dist work/laptop.json
node tools/interaction-profile.mjs work/interaction-run/base work/interaction-run/mp-base 3
npm run bench:interactions
```

Para repetir la batería histórica usá un preview privado de Vite con URL local en URL, CRYPTA_PRIVATE=1 y CRYPTA_PUBLIC_URL=http://localhost:5204/ para el muro. Aislá la red del navegador antes de ejecutar browser, mobile y mobile-motion. En esta ejecución se permitieron únicamente los recursos del servidor local, se sustituyeron las llamadas externas por respuestas vacías y se interceptó WSS. Usá el simulador local y los dobles del postnet. Las pruebas nuevas no necesitan credenciales reales.

### Límites y deuda

- Tacto y pantalla móvil emulados. El ayudante de Windows simula la captura de mouse para no interferir con el escritorio. Faltan pruebas en teléfonos físicos, pérdida real de captura del sistema operativo y latencia de extremo a extremo.
- Las pruebas de red usan participantes del laboratorio y mensajes inyectados sobre adaptadores reales. No prueban latencia ni pérdida de paquetes de una red pública. No hubo pagos reales, publicaciones externas, despliegues ni cambios al protocolo.
- El sistema conserva la visibilidad específica de cada detector y la tolerancia geométrica original. No se agregó oclusión universal. Las coincidencias forzadas de objetivos demuestran precedencia, no su frecuencia en el mapa.
- Los HUD independientes de objetos y café, las acciones de chat y voz y los atajos de navegación mantienen su propietario. Si cambia el orden de actualización en draw, revisar la muestra de HUD. Las reglas que entregan un comando asíncrono siguen dependiendo del propietario para saber si se confirmó o se revirtió.
- Repetir el perfil en equipos de menor potencia antes de extrapolar el rendimiento. Conservar las verificaciones de listeners por tipo y destino, de recuento global y de liberación de funciones de sesión.
