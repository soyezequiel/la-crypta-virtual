# La Crypta · Plan de implementación del multijugador

**Plan de trabajo · 20 de diciembre de 2026**

Alcance definido en [La Crypta compartida](MULTIJUGADOR.md). Las etapas 0 a 8 tienen una implementación de ensayo. Las pruebas físicas se reservan para la revisión previa a la publicación. La compilación habitual conserva la visita individual.

## Cómo probar la versión privada

En `CryptaWeb`, ejecutar `npm run lab`. Abrir `http://127.0.0.1:5211/?multijugador=local` en dos perfiles. Elegir **Entrar con Nostr**, escribir un alias y seleccionar **Usar cuenta de ensayo**. Cada cuenta de ensayo dura una sesión. Para probar el regreso con la misma identidad, usar una extensión con una cuenta de prueba. Los relés del lanzador guardan las asignaciones firmadas de modelos 3D y sus retiros en `work/multiplayer/avatar-assignments/`. El resto de los eventos del laboratorio se guarda en memoria durante la ejecución. `node tools/mp-model-storage.mjs` prueba la recuperación de asignaciones al reiniciar.

| Acción | Control |
| --- | --- |
| Escribir cerca | T o **Escribir**, luego Enter o **Enviar** |
| Hablar | Después de entrar con Nostr, abrir **Micrófono** en el recorrido o pulsar **V** para elegir un modo. También está en **En la casa** desde la pausa. El micrófono empieza apagado. |
| Pasar un objeto | H para ofrecer a la persona cercana que indica el botón. H para aceptar y J para rechazar. En pantalla táctil, tocar las mismas acciones. |
| Devolver o reponer | R devuelve lo sostenido. Con las manos libres, solo un animal puede reponer un objeto roto. |
| Cambiar el cielo | Apuntar al disco de sol y luna junto al neón del patio y usar E o tocarlo. Dura 15 minutos. |
| Administrar | En **En la casa**, los animales pueden restaurar, expulsar y cambiar el montaje. Naranja gestiona el registro por clave pública hexadecimal. |

### Pruebas de suspensión y recuperación

Volver a compilar con `npm run build:multiplayer` antes de los ensayos de navegador. Para actualizar la partida local, reiniciar el lanzador y recargar las pestañas de los participantes.

| Prueba | Qué verifica |
| --- | --- |
| `npm test` y `npm run test:rules` | Física, impactos, derribos, entrega de eventos en orden inverso, duplicados, permisos y restauración. |
| `npm run test:actions` | Dos sesiones en Chrome con física y WebRTC. Suspender la simulación manteniendo la red, recuperar la reserva, lanzar una silla, encadenar una rotura y volver a una sala vacía desde un perfil limpio. |
| `npm run test:cross` | Dos lanzadores y un observador. Comparar trayectorias y reposo antes de la confirmación, invertir el orden de llegada, retrasar un impulso y cerrar el navegador que iba a guardar el rebote. Verificar ambos objetos desde un perfil nuevo. |
| `npm run test:stage` | Escenas completas de la casa con controles táctiles emulados. Pausar la animación del café, del dispenser y del billar y comparar los resultados al volver. |
| `npm run test:continuity` | Quince sesiones con ritmos diferentes. Cortar los relés dos minutos, desconectar al jugador del billar y suspender al que lanzó la silla. Comparar las catorce sesiones restantes y un perfil limpio. |

La simulación de vuelos usa la geometría disponible en cada navegador. Una puerta en movimiento o dos acciones simultáneas pueden producir diferencias. La confirmación firmada fija el resultado. Los fragmentos de vidrio son visuales y quedan fuera del historial. Antes de publicar, repetir en equipos físicos con pestañas minimizadas, pantalla bloqueada y redes distintas.

### Separación entre compilaciones

- `npm run build` genera el sitio individual en `dist`. No incluye el acceso multijugador.
- `npm run lab` y **Abrir La Crypta.cmd** usan `work/multiplayer/local`. El postnet consulta los proveedores Lightning y los relés públicos. El muro lee firmas públicas de Primal y nos.lol. Las firmas nuevas de esa partida y los eventos multijugador se envían a los relés locales.
- `npm run build:multiplayer` genera las pruebas sin acceso a Internet en `work/multiplayer/site`. Las cuentas de ensayo y los relés locales usan un identificador de mundo separado. La política de red bloquea las imágenes de perfil externas.
- `npm run build:candidate` genera archivos estáticos para pruebas privadas en `work/multiplayer/candidate`. Lee `VITE_CRYPTA_RELAYS` con las direcciones WSS separadas por comas y, opcionalmente, `VITE_CRYPTA_STUN` con direcciones STUN. Con menos de dos relés queda disponible solo la exploración individual. Las direcciones se incorporan al cliente. Nunca incluir secretos. El modo privado prescinde de las cuentas simuladas y de un servidor de juego. No se seleccionaron relés públicos ni se publicó el sitio.

### Pruebas reproducibles

Después de compilar el laboratorio, ejecutar en serie `npm run test:rules`, `npm run test:multiplayer`, `npm run test:stage`, `npm run test:scale` y `npm run test:continuity`. Las pruebas de escala comparten un proceso de navegador, usan conexiones WebRTC y audio sintético y emulan el movimiento. El ensayo de continuidad corta los dos relés durante dos minutos reales. Para medir la escena completa con otros catorce visitantes sintéticos, ejecutar `node tools/mp-performance.mjs` y repetir con `--touch`. Reservar la GPU para una medición a la vez.

### Lanzamientos simultáneos

En la compilación de laboratorio `index-B4f8IMp7.js` dos instancias de Chrome con tres perfiles coincidieron en el rebote frontal y el cruce sin contacto. El choque oblicuo se completó después de cerrar el navegador elegido para confirmar ambos resultados. En dos escenas 3D, las dos velas se rompieron al chocar en el aire sobre el jardín.

La prueba de física con eventos firmados comparó posiciones, velocidades y rotaciones antes de entregar los resultados finales. Hubo coincidencia incluso con 25 ms entre lanzamientos, 265 ms de demora y cuatro segundos de diferencia entre relojes. Con el historial inicial de medio segundo, el observador perdía el rebote si el segundo impulso llegaba 800 ms tarde.

### Historial de dos segundos

La versión local `index-B-SHQ4xI.js` conserva hasta 41 muestras de 17 números de doble precisión por objeto activo, una cada 50 ms. Son 5.576 bytes de datos numéricos como máximo, frente a 8.160 bytes antes, sin contar la gestión de memoria de JavaScript. La física sigue calculándose a 120 Hz. Los pasos entre muestras se vuelven a calcular localmente. El historial no se envía por la red.

Con 800 ms de demora, el observador vio el acercamiento y la separación en Chrome. La prueba automática también comparó las dos trayectorias antes de recibir la posición final, con demoras de 800 y 2.000 ms. Para el límite de dos segundos se usó una caída desde 24 m que mantuvo los objetos en vuelo. El historial permite revisar rebotes contra el piso y las paredes. Una trayectoria ya mostrada puede corregirse al llegar el segundo lanzamiento. La recuperación acelerada se reparte entre cuadros y no agrega una espera fija a las jugadas normales.

Ejecutar `npm run bench:rewind` con la compilación anterior en `work/multiplayer/half-second` y la actual en `work/multiplayer/site`. Se puede pasar otro directorio de referencia con `npm run bench:rewind -- ruta`. Los datos quedan en `work/multiplayer/rewind-bench.json`. El ensayo alternó las versiones en Chrome 159 y midió CPU en 90 repeticiones por versión, con dos botellas en la geometría del jardín y un reloj simulado a 60 Hz. No mide los FPS del juego completo.

| Mediana de cada serie | 0,5 s | 2 s |
| --- | ---: | ---: |
| Promedio por cuadro durante 48 cuadros sin retraso | 0,344 ms | 0,356 ms |
| Cuadro más costoso al llegar el segundo lanzamiento y durante los 24 cuadros siguientes | 9,7 ms | 5,6 ms |
| Tiempo total de cálculo en esa misma ventana | 19,7 ms | 24,9 ms |
| Rebotes observados con 800 ms de demora | 0 de 90 | 90 de 90 |

El percentil 95 del cuadro más costoso pasó de 10,8 a 6,8 ms. El trabajo total aumentó al reconstruir ambos cuerpos. El límite de trabajo por cuadro se revisa entre pasos completos, por lo que una consulta de geometría puede superar el objetivo de 2 ms.

### Resultados de la revisión de acciones en segundo plano

Se ensayó la compilación local `index-DBPbmgRz.js` con los dos relés simulados. Los 15 participantes son sesiones emuladas en una misma PC. Las pruebas con dos escenas completas se ejecutaron aparte.

| Caso | Resultado |
| --- | --- |
| Reserva con la simulación detenida | Se transmitió una sola muestra y otra sesión recuperó la silla. |
| Lanzamiento | La posición y orientación finales coincidieron en el escenario de prueba de 5 a 240 Hz. |
| Cadena de impactos | La silla empujó una botella, la botella rompió una vela y el resultado coincidió de 5 a 144 Hz. |
| Taza | El segundo navegador terminó la preparación de café y el llenado de agua mientras la animación del primero estaba detenida. Al lanzar la taza con la simulación del autor en pausa, se conservó el resultado de la caída con su contenido. Un perfil nuevo recuperó la taza y el volumen del dispenser. |
| Recuperación | Con los dos navegadores cerrados durante el vuelo, un perfil nuevo recuperó el impulso guardado y completó la caída. También pasó la entrega en orden inverso. |
| Corte de dos minutos | Con 105 conexiones se suspendió la simulación de quien lanzó la silla y se desconectó a quien jugaba al billar. Las 14 sesiones restantes coincidieron. El guardado se confirmó 6,03 segundos después de la reconexión. Un perfil nuevo recuperó la silla y las siete bolas. |

## Resultados anteriores del ensayo privado · 20 de diciembre

**Apto para pruebas privadas. Publicación pendiente.** Se usó la revisión `7c9d680` con cambios locales. La entrada de la compilación del laboratorio fue `index-Chvb4bbl.js`. La compilación privada `index-DMTzWSBX.js` se verificó con dos direcciones ficticias del dominio reservado `.invalid`, sin abrir conexiones a relés públicos.

| Cobertura | Resultado observado |
| --- | --- |
| Visita individual | Pasaron las 20 suites del repositorio. Se corrigió el atajo N en Ajustes y se preparó el nivel de detalle de cada cámara para comparar visibilidad sin cambiar los umbrales. Antes de esa preparación, las vistas 7, 50, 54 y 68 diferían también en la revisión original. |
| Sesiones, reglas y permisos | Pasaron la extensión y el teléfono simulados, el vencimiento de sesión, 24 órdenes de entrega, la reserva simultánea, la recuperación de cambios pendientes, las revocaciones y las cuatro duraciones de expulsión. |
| Dos escenas 3D y un perfil nuevo | Se verificaron voz sintética, silencio al soltar y perder foco, permiso denegado, texto efímero, dos ofertas consecutivas, contenido de la taza, café único por recibo simulado, vela rota y reposición, silla, puerta, neón, brasero, Obelisco, selector, música y video. Con relojes separados cuatro segundos, la diferencia medida fue de 49 ms en la música y 108 ms en el video. |
| Billar | Se suspendió la animación del tirador en Chrome con los temporizadores de red activos y ambos relés desconectados. El espectador terminó la tacada. Al reanudar la animación, las siete bolas coincidieron. Un perfil limpio recuperó la misma mesa a partir de un único evento firmado. |
| Recuperación | Con 15 sesiones y 105 conexiones, se cortaron ambos relés durante dos minutos reales. Salió quien empezó la tacada. Los 14 restantes coincidieron. La confirmación tardó 10,4 s, 6,3 s y 9,1 s en tres pasadas. El perfil limpio recuperó la silla y las siete bolas. Una prueba independiente recuperó una instantánea con el reloj adelantado un día y rechazó una firma alterada y un mapa incompatible. |
| Escala | A 8 y 15 participantes se adelantó el reloj en pasos de 30 s hasta completar media hora simulada por grupo. La sesión 16 entró desde otro perfil con 120 enlaces totales. En una sola pestaña, la sesión 16 llegó a conectarse desde cero pero se atascó al incorporarse tras la simulación acelerada. |

### Tiempo por cuadro con calidad Rendimiento

Chrome en Windows con RTX 3080 Ti. El circuito incluye una tacada. Las mediciones táctiles usan emulación en la misma PC. Cada recorrido aportó 616 o 617 muestras. Los tiempos de la última columna son mediciones individuales de respuesta local.

| Escena | Enlaces simulados en la PC | Percentil 95 | Tacada al cuadro siguiente |
| --- | ---: | ---: | ---: |
| Escritorio individual | 0 | 5,6 ms | 7,3 ms |
| Táctil individual | 0 | 5,6 ms | 7,5 ms |
| Escritorio con 14 visitantes | 14 | 5,7 ms | 8,3 ms |
| Táctil con 14 visitantes | 14 | 5,7 ms | 7,3 ms |
| Escritorio con toda la malla | 105 | 11,2 ms | 11,4 ms |
| Táctil con toda la malla | 105 | 11,3 ms | 14,9 ms |

El modo `--listener` de `tools/mp-performance.mjs` conserva los 14 enlaces del jugador con los visitantes y omite las 91 conexiones entre visitantes sintéticos. Se cumple la meta de aumento inferior al 20 % en ese escenario. Ejecutar toda la malla en la misma máquina superó la meta. Se redujo el dibujo de los avatares a una llamada gráfica, con un efecto pequeño sobre el tiempo total.

### Pendientes antes de publicar

Repetir en equipos físicos y redes separadas, con micrófonos y auriculares reales, incluyendo el Galaxy S21, otra plataforma móvil y sesiones de 30 minutos reales. Evaluar latencia remota, memoria, batería y recuperación tras bloquear la pantalla. Seleccionar y validar en privado los relés y los servidores STUN, las fotos de perfil, el acceso NIP-46 real y la recuperación al día siguiente. Dos lecturas del mismo evento en relés distintos confirman redundancia en ese momento. La conservación futura depende de la política de cada relé. La última posición se recuerda por cuenta en el navegador local.

## Primer hito jugable

En una computadora y un teléfono, dos personas entran con Nostr, se reconocen y se encuentran en el hall. Una lleva una silla del comedor al jardín y se desconecta. Una tercera entra y encuentra la silla junto a la persona que quedó. Después cierran todos. Al día siguiente, un navegador limpio recupera la silla en el jardín.

Este recorrido prueba pronto las tres condiciones más difíciles de la experiencia. La interacción responde de inmediato, el mundo sobrevive a la salida de cualquiera y el guardado se puede recuperar sin depender de una pestaña abierta. **Completarlo antes de extender la sincronización al resto de los objetos.**

| Etapa | Entrega para probar | Depende de |
| --- | --- | --- |
| 0 | Recorrido individual de referencia y entorno aislado | Recorrido actual |
| 1 | Entrada con Nostr, identidad temporal y permisos verificables | 0 |
| 2 | Presencia, avatares y conexiones directas en la misma casa | 1 |
| 3 | Primera silla y puerta compartidas, guardado y recuperación | 2 |
| 4 | Administración de los animales y restauración manual | 3 |
| 5 | Voz y texto por proximidad | 2 y la puerta de 3 |
| 6 | Objetos, líquidos, derribos y billar | 3 y permisos de 4 |
| 7 | Hora de Buenos Aires, música y montaje de eventos | 3, 4 y audio de 5 |
| 8 | Ensayo completo con 15 personas y decisión de publicación | 0 a 7 |

Cada etapa termina con una demostración y un resultado reproducible. Ante un fallo, conservar el caso como prueba de regresión, corregirlo y repetirlo antes de avanzar con las funciones que dependen de él. El primer lanzamiento previsto abarca todas las etapas. Los modelos personalizados de los animales quedan para una entrega posterior.

## 0 · Establecer una referencia y aislar las pruebas

- Medir el recorrido actual en escritorio y Galaxy S21 físico. Repetir el mismo trayecto con igual calidad gráfica, desde el hall hasta el jardín pasando por el billar y el comedor. Registrar carga, tiempo por cuadro, pausas al interactuar y reposo del visor.
- Inventariar los objetos interactivos y sus controles de teclado, mouse y pantalla táctil. Asignar identificadores estables, independientes del orden de carga de Three.js. Distinguir la versión del mapa, la versión del protocolo y la generación de la casa después de cada restauración.
- Preparar una compilación de prueba con activación opcional del multijugador. Separar claves, identificador del mundo, almacenamiento y relés de ensayo. Aprovechar los navegadores de Playwright y los relés simulados de `tools/wall-live.mjs` y `tools/wall-phone.mjs`. Mantener los pagos y las firmas del muro simulados.
- Definir un registro de prueba por acción que permita comparar autor, objeto, versión anterior, instante de envío, aplicación y guardado. Excluir voz, contenido del chat y claves privadas.

**Para avanzar**, comprobar que el recorrido individual funciona con el multijugador desactivado y que dos perfiles de prueba pueden ejecutarse aislados. Guardar los resultados de referencia y los fallos preexistentes.

### Registro de la etapa 0 · 20 de diciembre

La referencia usa el recorrido de `7c9d680` en Chrome, perfil **Rendimiento**, desde el hall hasta la entrada del jardín pasando por el billar y el comedor. El controlador avanza en pasos de hasta 4 cm. El visor dibuja a la velocidad del equipo. La medición de la tacada abarca desde el clic hasta la siguiente solicitud de cuadro del navegador.

| Equipo | Carga hasta el menú | Muestras | Cuadro p95 | Pico | Tacada | Cuadros en 500 ms de reposo |
| --- | --- | --- | --- | --- | --- | --- |
| Escritorio 1280 × 720 | 15,52 s | 616 | 5,6 ms | 44,4 ms | 7,3 ms | 0 |
| Táctil emulado 844 × 390 en la PC | 15,38 s | 617 | 5,6 ms | 100 ms | 7,5 ms | 0 |
| Galaxy S21 físico | Pendiente de conexión | — | — | — | — | — |

La primera ruta de ensayo chocó con un obstáculo al cruzar el jardín. El recorrido medido termina en el jardín a 3,88 m en X y 19,08 m en Y. La grilla estática por sí sola permitía seguir, pero la escena completa bloqueaba el paso. Se ajustó el trayecto de medición. El pico de 100 ms se registró en la versión individual y queda como referencia para comparar tirones.

| Inventario inicial | Teclado y mouse | Pantalla táctil |
| --- | --- | --- |
| 29 grupos de puertas | Apuntar y pulsar E o clic | Aviso de acción o toque en la hoja |
| 40 sillas, 27 recipientes y objetos frágiles, 9 figuras de animales | E para tomar o apoyar, F o clic sostenido para lanzar, clic derecho y rueda para orientar y acercar, R para devolver o reponer | Agarrar, apoyar o soltar, tirar, girar, deslizador de distancia, devolver o reponer |
| 2 dispensadores, taza y cafetera | E para interactuar, F para beber, G para dejar, R para devolver la taza | Acciones contextuales de la taza y el dispensador |
| Billar, laptop, Obelisco, neón, brasero y escenario | E o clic al apuntar | Aviso contextual o toque sobre el objeto |
| Montaje y cielo | Ajustes y tecla N para cambiar la hora | Ajustes |

Los 117 identificadores se generan al cargar el mapa. Las puertas usan los nombres de las hojas y los objetos móviles usan su posición de origen en milímetros. El billar se trata como una unidad. El muro, el postnet y las preferencias personales tienen circuitos propios. Las reglas de reposición y el selector del patio corresponden a las etapas 4 y 7.

**Repetición local.** Desde `CryptaWeb`, ejecutar `npm run build:multiplayer` y luego `npm run test:multiplayer`. El ensayo abre dos contextos aislados con `?multijugador=prueba`, claves temporales y dos relés simulados. La compilación de ensayo queda en `work/multiplayer/site`. La compilación habitual excluye el módulo de pruebas. El archivo principal de la compilación individual coincidió byte por byte con el de referencia.

Para repetir la medición sobre la compilación individual en `dist`, usar `node tools/multiplayer-baseline.mjs desktop` y luego `node tools/multiplayer-baseline.mjs touch`. Los informes y el inventario quedan en `work/multiplayer`. Para `s21` se requiere Chrome abierto en el teléfono autorizado por USB, con `adb reverse tcp:5210 tcp:5210` y `adb forward tcp:9223 localabstract:chrome_devtools_remote`. La medición comprueba el modelo del dispositivo.

Pasaron `npm test`, `test:visit`, `test:controls`, `test:multiplayer`, las pruebas del muro en bucle local con firma remota simulada y los dos escenarios de `tools/postnet.mjs` con pagos simulados. La medición física queda para antes de publicar.

## 1 · Entrar con Nostr y reconocer a cada persona

Reutilizar los flujos de extensión y firma desde el teléfono del muro en `src/wall-network.js`. Ofrecer **Entrar con Nostr** y **Explorar a solas**. Al entrar, la cuenta autoriza una clave temporal limitada al mundo, la sesión y su vencimiento. Verificar ese vínculo en cada receptor. Resolver nombre y foto por clave pública y prever un perfil sin foto.

Usar la identidad de Naranja de `src/contacts.js` como referencia para el registro firmado de animales. Separar desde esta etapa la firma de juego, la firma administrativa de la cuenta y las operaciones existentes del muro y del postnet.

**Para avanzar**, probar extensión, teléfono, rechazo, cambio de cuenta, dos pestañas de la misma cuenta, firma inválida, vencimiento y cierre de sesión. Dos personas con el mismo nombre conservan identidades distintas. Una clave de juego puede mover una silla y carece de facultades para asignar animales o confirmar pagos.

## 2 · Encontrarse sin crear salas

Usar eventos efímeros de Nostr para descubrir participantes y negociar los enlaces WebRTC. Enviar los datos de negociación al destinatario en mensajes cifrados. Comprobar desde esta etapa si se establece una ruta directa entre redes distintas, incluida la posibilidad de usar un servicio STUN existente para descubrir direcciones externas. La propuesta inicial prescinde de un retransmisor TURN dedicado. Ante un enlace fallido, mostrar **Conexión limitada** e intentar actualizaciones espaciadas por relés para ese par. Si tampoco llegan, permitir seguir a solas. El sitio se sirve como archivos estáticos. El mundo se ejecuta en los navegadores. [Conexiones WebRTC](https://webrtc.org/getting-started/peer-connections) · [Retransmisión TURN](https://webrtc.org/getting-started/turn-server)

Integrar avatares simples de colores, orientación, nombre y foto en `src/main.js`, `src/walk.js` y `src/controls.js`. Los personajes se atraviesan. Interpolar el movimiento, descartar muestras atrasadas y despertar el dibujo con `wake()` cuando llega actividad. Separar la posición del personaje de las vistas del menú. Recordar por cuenta la última ubicación estable en este navegador y reubicar a la persona en un punto seguro del mismo piso si el lugar quedó ocupado.

**Para avanzar**, entrar con 2 y luego 4 participantes desde distintas redes. Cerrar al primero, volver desde segundo plano, pasar de Wi-Fi a datos móviles y perder un único enlace. Comprobar que el resto sigue conectado y que desaparecen los avatares desconectados. Hacer una prueba temprana con 15 sesiones y pistas de audio de ensayo para detectar límites de subida y CPU antes de diseñar toda la voz.

Queda abierta la sincronización privada del punto de regreso entre dispositivos. La recuperación de la casa compartida se prueba siempre desde un dispositivo limpio.

## 3 · Compartir una silla y recuperar el mundo

Conectar una silla del comedor y la puerta de la cocina a `src/grip.js`, `src/chairs.js` y `src/doors.js`. Cubrir el ciclo completo con los controles habituales.

1. **Agarrar o abrir.** Mostrar una respuesta local inmediata. Para la silla, comunicar una reserva breve y renovable. Para la puerta, enviar el destino «abierta» o «cerrada» y respetar los obstáculos durante el giro.
2. **Mover.** Transmitir por WebRTC la trayectoria y el estado en curso. Al entrar tarde, recibir una copia del mundo y las operaciones activas, aplicar los cambios recibidos durante la carga y recién entonces habilitar la interacción.
3. **Guardar.** Al detenerse la silla, distribuir el mismo resultado firmado por WebRTC y Nostr. Identificar generación, objeto, versión previa, reserva y resultado. Cada navegador aplica el evento una sola vez, independientemente del orden de llegada. Distinguir «Sincronización pendiente» de «Guardado». Probar como criterio de guardado la lectura del resultado desde dos relés distintos. Si responde uno solo, conservar la copia local y reintentar con intervalos crecientes.
4. **Recuperar.** Guardar cambios pendientes en el navegador y crear instantáneas verificables cuando haya novedades. Elegir un único emisor por turno con relevo si se desconecta. Reconstruir desde la última instantánea compatible y los cambios posteriores. Incluir las pruebas de autorización necesarias para recuperar resultados válidos aunque su sesión ya haya vencido.
5. **Resolver diferencias.** Ante dos cambios válidos sobre la misma versión, aplicar en todos los clientes el desempate por identificador firmado acordado. Descartar las acciones que dependan exclusivamente de la rama perdedora. Al recuperar la red, reconciliar solo los objetos afectados. Si faltan datos para reconstruir el mundo, ofrecer la visita individual mientras se reintenta.

Un relé puede aceptar un evento que contradiga otro. Cada navegador debe llegar al mismo estado cuando dispone del mismo conjunto de eventos válidos. Una partición de red puede exigir una corrección visible. La lectura desde dos relés comprueba redundancia en ese momento y la recuperación posterior debe medirse por separado. [Tipos de eventos y confirmaciones de Nostr](https://github.com/nostr-protocol/nips/blob/master/01.md)

**Para avanzar**, completar el primer hito jugable y repetirlo con mensajes duplicados, atrasados y fuera de orden. Repetir también con cierre abrupto cuando el resultado ya está guardado y cuando todavía está pendiente. Verificar en este último caso que la copia local pueda reintentarse al volver a abrir el mismo navegador. Hacer que dos personas tomen la misma silla, cortar Nostr durante el traslado y separar al grupo en dos durante cambios contradictorios. Comparar por objeto el estado final de todos los navegadores. Debe quedar una sola silla, sin reserva huérfana, movimientos repetidos ni saltos al llegar una confirmación tardía de la misma acción.

## 4 · Administrar la casa

Implementar las acciones desde el menú y verificar los permisos también al recibirlas y al reconstruir el mundo.

| Quién | Acciones y prueba decisiva |
| --- | --- |
| Cualquier visitante del mundo | Devolver con **R** o **Devolver** lo que sostiene. Verificar que una persona común no puede reponer una vela rota. |
| Cualquier animal | Reponer objetos rotos, restaurar la casa, cambiar el montaje y expulsar por 15 minutos, una hora, un día o permanentemente. Comprobar cada duración con reloj controlado, recarga y otro dispositivo. |
| Solo Naranja | Asignar, cambiar o retirar el animal asociado a una cuenta. Probar un nombre idéntico con otra clave y la revocación con la persona conectada. |

La restauración manual abre una nueva generación y cancela reservas previas. Una expulsión vigente cierra los enlaces con esa cuenta y los clientes descartan sus nuevas acciones. Al reconectar, actualizar permisos, expulsiones y generación antes de publicar cambios pendientes.

**Para avanzar**, restaurar mientras un visitante tiene una silla en la mano y otro grupo está desconectado. Al reunirlos, la casa conserva la restauración, las firmas del muro, los recibos y el registro de animales. Repetir con Naranja ausente y otro animal a cargo.

## 5 · Conversar dentro de la casa

- Conectar cada voz WebRTC a una fuente móvil en `src/sound.js`. Usar la transmisión entre ambientes de `src/acoustics.js` y las reflexiones de `src/room-audio.js`. Medir el costo de enviar audio solo dentro del alcance acústico. La voz queda indisponible entre los pares que dependen exclusivamente de Nostr.
- Dar a cada persona micrófono abierto o pulsar para hablar, indicador de transmisión y silencio propio o de otra persona. Contemplar tecla, toque, cancelación del gesto, cambio de pestaña y desconexión. Probar en un origen HTTPS privado desde teléfonos físicos. [Permiso del navegador para usar el micrófono](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- Entregar texto de proximidad con burbujas breves sobre el personaje. Atenuar por distancia, ocultar tras paredes y bloquear los controles de juego al escribir. Excluir voz y chat de las instantáneas y del registro permanente de acciones.

**Para avanzar**, probar una conversación entre cocina, hall, salón y escalera con la puerta abierta, entornada y cerrada. Comprobar dirección y distancia con auriculares. Rechazar el micrófono en un teléfono y seguir escuchando y escribiendo. Verificar que al soltar el botón o perder el foco en modo pulsado deja de salir audio y que un recién llegado recibe solo mensajes nuevos.

## 6 · Extender las interacciones físicas

Usar el mecanismo de la silla en los grupos siguientes, en este orden. Probar cada grupo antes de incorporar el siguiente.

| Grupo | Comportamiento que debe sobrevivir a un corte |
| --- | --- |
| Puertas, luces, neón, brasero y mobiliario | Resolver una puerta obstruida, sacar la silla superior de una pila, soltarla al perder la conexión y conservar los cambios que afectan al siguiente visitante. |
| Taza, botellas, líquidos y velas | Ofrecer, aceptar o rechazar con la mano libre. Transferir en una sola operación el objeto y su contenido. Al verter, actualizar ambos recipientes juntos. Desconectarse a mitad de la entrega, romper una vela y comprobar su reposición por un animal. |
| Derribos | Un impacto fuerte suelta el objeto que lleva la víctima, provoca la caída, permite levantarse automáticamente a los dos segundos y da protección breve. Un impacto repetido por la red se procesa una vez. Un roce permite seguir caminando. |
| Billar | Firmar una vez al iniciar la tacada. El evento incluye la versión de la física, el instante, la velocidad inicial de la blanca y el identificador de la jugada previa. Cada navegador ejecuta los mismos pasos de 1/240 de segundo hasta que la mesa queda disponible. Probar la suspensión de la animación del tirador, su desconexión y la llegada del historial en orden inverso. |

Revisar especialmente `src/bottles.js`, `src/coffee.js`, `src/candles.js`, `src/billiards.js` y `src/playthings.js`. Una acción de juego nunca debe producir un pago o una firma del muro. Un recibo simulado válido que activa la cafetera debe generar una sola preparación compartida aunque lo observen varios navegadores.

**Para avanzar**, ejecutar cada caso con un observador que entra a mitad de la acción y otro que vuelve al finalizar. Comparar objetos, contenido, roturas, bolas embocadas y disponibilidad de la mano o la mesa. Confirmar que las gotas, chispas y rebotes intermedios quedan fuera del registro persistente.

## 7 · Compartir el cielo, la música y el montaje

- Calcular el ciclo de luz según la fecha y hora de Buenos Aires. Sustituir **N** en el modo compartido por el selector discreto de sol y luna del patio, al alcance de cualquiera. Compartir la hora de vencimiento a los **15 minutos**. Revisar en `src/controls.js` los cambios indirectos al abrir «Cielo de zaps» y restablecer ajustes.
- En `src/music.js`, sincronizar pieza, inicio y pausas de la fuente común. Estimar el desfase de los relojes entre navegadores y corregirlo gradualmente. Mantener local el volumen. Comprobar la interacción con la laptop, el Obelisco y el escenario.
- Aplicar el montaje autorizado mediante `src/garden-layout.js`. Reubicar a personas y objetos que quedarían dentro del escenario. Comprobar ambos sentidos del cambio.

**Para avanzar**, entrar a los diez minutos de una noche temporal y comprobar que quedan cinco para todos. Volver a una casa vacía después del vencimiento. Entrar en plena canción, bloquear el celular, reanudar y comprobar que todos oyen el mismo segundo. Repetir con relojes de dispositivo desfasados y un visitante que cambia sus ajustes personales.

## 8 · Ensayar la versión candidata

### Pruebas existentes que conviene repetir

Desde `CryptaWeb`, preparar la compilación con `npm run build`. Ejecutar las suites en serie porque varias usan los mismos puertos. Ejecutar `npm test` directamente y los demás scripts con `npm run`, por ejemplo `npm run test:visit`.

| Cobertura | Pruebas del repositorio |
| --- | --- |
| Recorrido, física y controles | `npm test`, `test:visit`, `test:browser`, `test:controls` |
| Objetos y líquidos | `test:chairs`, `test:bottles`, `test:candles`, `test:figurines`, `test:cup` |
| Audio, música y video | `test:audio`, `test:music`, `test:video` |
| Identidad, firmas y pagos simulados | `test:wall`, `test:postnet` |
| Calidad, visibilidad y rendimiento | `test:quality`, `test:visibility`, `test:mobile`, `test:mobile-motion`, `test:benchmark`, `test:stutter`, `test:interaction-bench` |

Preparar la URL local que esperan las pruebas de navegador. Por defecto, `test:browser` apunta al puerto 5188 y `test:postnet` y `test:video` al 5189. Las tres admiten la variable `URL`. Para `test:wall`, reservar el puerto 5204 y disponer de una interfaz de red con IPv4 privada. Las pruebas actuales de móvil emulan los controles sobre la PC. Registrar aparte los resultados del teléfono físico.

### Pruebas nuevas, de menor a mayor escala

| Ensayo | Procedimiento | Evidencia para decidir |
| --- | --- | --- |
| Reglas del mundo | Reproducir los mismos eventos en distinto orden, con duplicados, firmas inválidas, versiones incompatibles, reservas vencidas y restauraciones. Verificar cambios que afectan a dos objetos. | Todos los clientes terminan con el mismo estado persistente por objeto. Las entradas descartadas tienen un motivo comprobable. |
| 2 y 4 navegadores | Automatizar el primer hito en Playwright con identidades, almacenamiento y relés aislados. Interrumpir un relé, ambos relés, un enlace y después el navegador que simula la acción. | Registro de acciones y comparación de estados. Ningún objeto duplicado, permiso indebido ni efecto repetido. |
| Redes y dispositivos físicos | Probar escritorio, Galaxy S21 y otro teléfono de distinta plataforma, en Wi-Fi común, dos redes domésticas y datos móviles. Ensayar pérdida de paquetes, reconexión y una red que impida WebRTC. | Matriz por pareja con conexión directa, limitada o fallida, voz disponible y recuperación. Verificar qué muestran ambos extremos. |
| Relés previstos para producción | Primero simular rechazo, límites de frecuencia y datos incompletos. En el ensayo privado posterior, comprobar con eventos mínimos de prueba en un espacio separado que los relés elegidos admiten encuentro, escritura y lectura posterior. | Tasa de aceptación, latencia, bytes por minuto y recuperación con un relé ausente. Reservar las pruebas de carga para el entorno aislado. |
| 8 y 15 personas | Ensayar una visita de 30 minutos con todos en el jardín y luego distribuidos por pisos. Hablar a la vez, jugar al billar, mover sillas, pasar café, cambiar el cielo, expulsar una cuenta de prueba y cerrar la pestaña de quien entró primero. | Medir fluidez, consumo de red, memoria, voz, pérdidas y correcciones por dispositivo. Una malla completa de 15 implica hasta 14 enlaces por navegador y 105 pares. Repetir con más de 15 para conocer el margen. |
| Casa vacía y vuelta atrás | Cerrar todas las pestañas. Al día siguiente recuperar la casa desde un perfil limpio. Simular un cambio de versión con pestañas antiguas abiertas y ensayar la vuelta a la versión individual. | Estado recuperado frente al inventario previo. La versión anterior puede servir el recorrido individual sin sobrescribir datos del mundo. |

### Criterios de publicación

**Metas de fluidez propuestas para calibrar en la etapa 0.** En la misma escena y perfil gráfico, medir durante movimiento. El percentil 95 es el valor que cumple el 95 % de las muestras. Registrar por separado el modo de conexión limitada.

- En conexiones directas con hasta 100 ms de ida y vuelta, apuntar a una respuesta local visible en 100 ms y a que el otro jugador vea comenzar la acción en 250 ms, ambas en el percentil 95. Corregir el desfase de relojes para medir entre equipos.
- Con 15 participantes, apuntar a un aumento máximo del 20 % del tiempo por cuadro en el percentil 95 frente al mismo recorrido individual. Revisar también los tiempos absolutos y los tirones en el S21. Si el costo es excesivo, reducir primero el envío a personas lejanas y el detalle de avatares, y repetir el ensayo.
- Tras reanudar la música, recuperar una diferencia inferior a un segundo entre oyentes. Al arrastrar una silla con conexión directa, exigir cero publicaciones de su trayectoria en Nostr y un único resultado lógico cuando se detenga.

**Prueba decisiva de continuidad.** Durante una visita con 15 personas, desconectar los relés de ensayo durante dos minutos, mover una silla y terminar una tacada. Al recuperar los relés, esperar la confirmación del guardado, cerrar todos los navegadores y verificar desde un perfil limpio la posición de la silla y de cada bola. Registrar el tiempo hasta la recuperación y cualquier corrección visible. Si la versión de ensayo solo funciona con el servidor local del muro o con la pestaña inicial abierta, todavía falta resolver la continuidad.

**Frenar la publicación** ante pérdida de un cambio que se mostró como guardado en los ensayos, divergencia persistente al recibir los mismos eventos, duplicación de objetos, permisos incorrectos, micrófono que continúa transmitiendo tras silenciarlo o soltar el botón, efectos sobre pagos o firmas, o una regresión que impida explorar a solas. Revisar cualquier meta de fluidez incumplida y repetir la prueba afectada antes de dar por lista la versión.

**Cierre del ensayo.** Entregar el identificador de la compilación, la matriz de resultados con dispositivos y redes, los fallos reproducibles y la decisión de aptitud. Verificar en privado que se puede desactivar el multijugador para visitas nuevas, conservar el estado firmado y aislar clientes incompatibles. La ejecución de este plan termina antes del despliegue público.
