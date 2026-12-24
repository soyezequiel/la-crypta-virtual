# Rendimiento del recorrido 3D

## Segunda captura de la PC de bajos recursos (`020a5fa`)

Chrome registró 108 cuadros dibujados durante unos 10,9 segundos de exploración, cerca de 10 FPS. Entre callbacks de animación pasaron 97,3 ms de mediana y 147,3 ms en el percentil 95. Cada callback ocupó una mediana de 8,6 ms. La ventana era de 1316 × 993, frente a 890 × 993 en la captura anterior. Cambiaron el recorrido y el área de la ventana (+48 %); tampoco se ve el perfil elegido. Para la próxima medición, `?fps=1` muestra el perfil y la resolución interna del último cuadro junto al contador.

En 100 de 108 intervalos se superaron los 80 ms que admitía la simulación de caminata. Al aplicar ese límite a los tiempos registrados, se computaban 8,52 s de 10,93 s. Ahora la caminata y las puertas avanzan en pasos de hasta 1/30 s, con un máximo de 200 ms por cuadro para evitar desplazamientos bruscos tras un bloqueo. `tools/motion.mjs` reproduce los intervalos redondeados y comprueba la distancia en terreno plano, el tiempo de las puertas y la colisión con una pared.

Al mover la cámara, si se acumulan tres cuadros de al menos 40 ms y el envío del dibujo anterior ocupó a lo sumo la mitad del intervalo, el visor comprueba en grupos más pequeños qué partes de la vegetación están ocultas. Si una sola parte puede verse, se dibuja el grupo completo en el orden original. La prueba adicional se desactiva al detener la cámara, saltar a otra vista, volver a intervalos menores de 25 ms o acumular suficiente carga de CPU. Se conservan la resolución, las muestras, las sombras y los materiales de cada perfil.

Medición local en Chromium con una RTX 3080 Ti. `--wide` usa el tamaño de ventana de esta captura. `--slow-frames` le pasa al visor el intervalo de 80 ms que recibe el renderizador en un cuadro lento. El argumento sólo simula la cadencia de entrada. Los tiempos son medianas de 96 cuadros por recorrido; el tiempo total incluye una lectura sincronizada de un píxel.

| Perfil y trayecto | Triángulos antes → después | GPU (ms) | Cuadro sincronizado (ms) |
| --- | ---: | ---: | ---: |
| Alta, comedor | 2.431.195 → 2.081.192 | 4,85 → 4,51 | 8,1 → 9,3 |
| Alta, billar | 1.543.041 → 1.294.357 | 3,70 → 3,41 | 6,6 → 7,5 |
| Alta, hall | 1.619.242 → 1.443.264 | 3,42 → 3,22 | 6,5 → 7,3 |
| Alta, entrada al jardín | 1.058.123 → 1.035.593 | 3,20 → 2,84 | 5,5 → 5,5 |
| Rendimiento, comedor | 847.418 → 793.483 | 1,72 → 1,53 | 4,4 → 4,3 |
| Rendimiento, billar | 555.883 → 526.517 | 1,27 → 1,32 | 3,6 → 3,9 |
| Rendimiento, hall | 708.181 → 674.733 | 1,30 → 1,22 | 3,9 → 4,0 |
| Rendimiento, entrada al jardín | 497.807 → 486.670 | 1,00 → 1,00 | 3,2 → 3,3 |

En el comedor en Alta, la preparación en CPU pasó de 1,18 a 2,39 ms y las llamadas de dibujo de 441 a 516. Ese costo explica por qué la prueba adicional se reserva para cuadros lentos con margen de CPU. A una cadencia de entrada de 60 Hz se mantuvieron los conteos originales de triángulos y llamadas en los cuatro recorridos de Alta. Falta medir el efecto neto en la PC de la captura.

Para repetir la prueba, usá la misma versión de las herramientas con las dos compilaciones:

```sh
node tools/bench-walk.mjs dist high 1 --wide --slow-frames
node tools/bench-walk.mjs dist performance 1 --wide --slow-frames
node tools/world-compare.mjs ../CryptaWeb-base/dist dist --slow-frames
```

## Recorrido en Alta frente a `ca44a06`

En la captura de la PC de bajos recursos, el tramo de 12,8 s después de seleccionar Alta registró 177 callbacks de animación. La mediana entre callbacks fue de 72,7 ms y la del tiempo dentro de cada callback, de 7,4 ms. Son unos 14 callbacks por segundo. La traza registra esperas del proceso gráfico, pero no mide el costo de cada pasada en la GPU.

El visor ahora separa las paredes por dirección y pendiente respecto del ojo. Cuando un muro está dividido entre dos mallas, evalúa cada triángulo por separado y deja un margen en la diagonal. Sólo descarta un bloque si su caja completa queda tapada. Se mantienen el orden de los índices, las texturas, la resolución, las muestras de antialiasing y los efectos de cada perfil.

Mediciones locales en Chromium 160, Windows, RTX 3080 Ti, 1280 × 900. Cada recorrido usa 48 cuadros de preparación y 96 de medición. Los triángulos y llamadas son promedios de la pasada principal; los tiempos son medianas. La columna GPU usa `EXT_disjoint_timer_query_webgl2` sobre el cuadro completo. La última columna corresponde a una corrida aparte con CPU limitada desde DevTools y lectura sincronizada de un píxel.

| Trayecto | Triángulos antes → después | Llamadas | GPU (ms) | Cuadro con CPU 4× más lenta (ms) |
| --- | ---: | ---: | ---: | ---: |
| Salón de billar | 1.955.280 → 1.599.138 | 357 → 328 | 4,06 → 3,57 | 15,2 → 14,5 |
| Hall | 1.788.346 → 1.637.502 | 420 → 411 | 3,43 → 3,29 | 16,4 → 14,8 |
| Entrada al jardín | 1.107.022 → 1.077.151 | 594 → 505 | 3,13 → 3,06 | 10,3 → 10,3 |

Al pasar de Rendimiento a Alta se conservan los mapas compactos hasta que terminan de subir los originales y se compila en paralelo el shader del nuevo perfil. Con `--upgrade` la tarea más larga pasó de 853 a 84 ms y el cambio completo, de 1,20 a 1,32 s. Al iniciar directamente en Alta, la tarea más larga pasó de 11,42 a 0,89 s en frío. La escena se estabilizó en 15,85 s en frío (antes 17,47 s) y en 5,91 s al recargar (antes 5,01 s). Son mediciones individuales; el tiempo de compilación de shaders y la caché varían entre corridas. La limitación de CPU conserva la tarjeta gráfica del equipo de prueba y no permite predecir los FPS en una integrada.

Para repetir, usá la misma ruta de compilación y los mismos argumentos con cada versión. El modo `--upgrade` inicia en Rendimiento y cambia al perfil solicitado antes del recorrido:

```sh
node tools/bench-walk.mjs dist high 1
node tools/bench-walk.mjs dist high 4
node tools/bench-walk.mjs dist high 1 --upgrade
node tools/world-compare.mjs ../CryptaWeb-base/dist dist
```

## Perfil Rendimiento en PC

Comparación puntual a 1280 × 720, Chromium 160, Windows, RTX 3080 Ti. Se inició con Rendimiento en ambas versiones. Cada giro usa 24 cuadros de preparación y 48 de medición con lectura sincronizada de WebGL. La tabla muestra triángulos medios enviados por cuadro y la mediana del tiempo por cuadro. La prueba en esta placa no permite estimar los FPS de una Radeon integrada.

| Vista | Triángulos antes → después | Tiempo antes → después |
| --- | ---: | ---: |
| Salón de billar (4) | 949.758 → 724.063 | 4,7 → 4,2 ms |
| Cochera (40) | 560.845 → 453.128 | 3,2 → 3,0 ms |
| Jardín (47) | 1.129.319 → 890.129 | 3,5 → 3,4 ms |
| Fachada (49) | 816.646 → 643.674 | 2,6 → 2,4 ms |
| Postnet (82) | 873.600 → 687.814 | 4,1 → 3,8 ms |

En movimiento, las pasadas de escena y posprocesado bajaron de 1032 × 580 a 800 × 450. La presentación final conserva el tamaño del lienzo. Los siete hashes de vistas en reposo coincidieron. La animación de la puerta dejó de forzar el detalle completo: al medir la puerta principal con actualización de sombras se pasó de 1.791.808 a 1.091.573 triángulos por cuadro.

La preparación de los objetos fijos requiere tiempo de CPU. En esta corrida el menú apareció a los 15,8 s en frío (antes 16,1 s) y a los 5,4 s al recargar (antes 4,7 s). Los datos enviados mediante `bufferData` subieron de 339,6 a 341,3 MB. Son muestras individuales y pueden variar. Para repetir la prueba después de compilar, en PowerShell:

```powershell
$env:WORLD_QUALITY='performance'
npm run bench:world
Remove-Item Env:WORLD_QUALITY
```

`npm run test:quality` simula los nombres de adaptador y verifica el perfil inicial, la preferencia manual, la carga de geometría al cambiar de perfil y la recuperación del detalle al detener la cámara y las puertas. `npm run compact -- --motion-only` regenera únicamente los índices simplificados de la casa.

## Resultados frente a `b512876`

Medianas de tres corridas por versión, Windows, Chromium Headless Shell 160.0.8195.19, GeForce RTX 3080 Ti, ANGLE D3D11, WebGL 2, Alta, 1280 × 720. MB en base decimal. La mejora supera 10× en la búsqueda de posiciones y en algunas transferencias. **No se alcanzó una aceleración general de 10×.**

| Medida | Base | Actual | Cambio |
| --- | ---: | ---: | ---: |
| Ubicar las 88 vistas, sin dibujar | 191,4 ms | 2,9 ms | 66× más rápido |
| Sombras de la puerta principal, mediana / p95 | 14,4 / 15,1 ms | 2,4 / 2,7 ms | 6× en la mediana |
| Triángulos por actualización de sombras | 10.204.235 | 565.394 | −94,5 % |
| Llamadas de dibujo por actualización de sombras | 1.589 | 248 | −84,4 % |
| Cuadro con actualización de puerta, mediana / p95 | 17,6 / 18,1 ms | 6,7 / 7,5 ms | 2,63× en la mediana |
| Envío desde JS de ese cuadro | 4,2 ms | 2,4 ms | −42,9 % |
| Bytes transferidos en frío | 124,95 MB | 111,36 MB | −10,9 % |
| Mapas de navegación incluidos en esa descarga | 4,13 MB | 0,096 MB | −97,7 % |
| Bytes transferidos al recargar | 124,95 MB | 0,282 MB | −99,77 % |
| Menú disponible en frío / al recargar | 16.054 / 4.990 ms | 16.050 / 4.782 ms | ≈0 % / −4,2 % |
| Escena estable en frío / al recargar | 16.498 / 5.232 ms | 16.496 / 5.025 ms | ≈0 % / −4,0 % |
| `bufferData` en frío | 360,51 MB | 328,82 MB | −31,69 MB |
| V8, `backingStorageSize` en frío | 389,44 MB | 357,76 MB | −31,69 MB |
| V8, `usedSize` en frío | 27,29 MB | 28,31 MB | +1,02 MB |

La carga inicial pasa de 70 a 74 solicitudes. Dos recargas transfirieron 282.476 bytes y la tercera 2.659.363 bytes porque el navegador volvió a pedir `fleet.bin`. Los resultados de red corresponden al lanzador local. Las tres mediciones de ubicación fueron 191,4 / 190,3 / 192,4 ms frente a 2,9 / 3,0 / 2,6 ms. Las del cuadro con puerta fueron 17,6 / 17,7 / 17,5 ms frente a 6,7 / 6,8 / 6,7 ms.

### Giros con desplazamiento corto

| Vista | Mediana anterior → actual (ms) | p95 anterior → actual (ms) | Envío JS anterior → actual (ms) |
| --- | ---: | ---: | ---: |
| 4 | 5,9 → 5,9 | 9,1 → 9,1 | 1,8 → 1,8 |
| 40 | 4,2 → 4,1 | 5,5 → 5,4 | 1,4 → 1,3 |
| 47 | 4,9 → 5,3 | 10,5 → 10,1 | 1,4 → 1,5 |
| 49 | 3,7 → 3,6 | 8,3 → 8,2 | 1,0 → 0,9 |
| 82 | 5,2 → 5,3 | 7,3 → 7,2 | 1,8 → 1,8 |

Los giros comunes siguen enviando entre 0,92 y 1,86 millones de triángulos por cuadro. La mediana empeoró en las vistas 47 y 82; con tres corridas no se puede estimar con precisión cuánto varía por máquina. Las sombras se recalculan sólo cuando hace falta. Aun si su costo se eliminara por completo, esa mejora por sí sola no aceleraría un giro sin cambios de iluminación.

En la serie, 20 de las 21 capturas nuevas a 720p coincidieron byte a byte con la primera referencia. Cambió el hash de la vista 4 en la última corrida. Estos hashes incluyen texturas generadas en el navegador y se informan por separado de la prueba visual controlada.

## Cómo repetir la comparación

Requisitos: Node 24, dependencias del lockfile, Chromium de Playwright (`npx playwright install chromium`) y WebGL 2 acelerado. Desde la raíz:

```sh
npm ci
npm run build
npm run bench:world
```

Para medir antes y después, prepará una copia separada del commit `b512876`. En esa copia ejecutá `npm ci` y `npm run build`. Conservá juntos `launch.mjs`, `wall-bundle.mjs` y `dist/`. Desde la versión actual, si la copia está en `../CryptaWeb-base`:

```sh
node tools/world-series.mjs ../CryptaWeb-base/launch.mjs
node tools/world-compare.mjs ../CryptaWeb-base/dist
```

El primer comando alterna el orden de las versiones. Escribe las seis corridas y las medianas por campo en `work/world-series/`. Para una sola pasada se puede usar `node tools/world-bench.mjs work/muestra.json [ruta/al/launch.mjs]`. Cerrá otras cargas gráficas y verificá el nombre de la GPU en los resultados. Los datos de la primera corrida previa a los cambios se tomaron por separado; la serie vuelve a medir las dos versiones con el mismo instrumento.

* **Carga:** navegador nuevo por corrida, servidor de producción en loopback y recarga en la misma pestaña. `ready` marca la aparición del menú y `settled` espera la acumulación de muestras y una lectura de WebGL. Se bloquean HTTPS y WSS externos. El tiempo incluye la preparación gráfica; no hay latencia de Internet simulada.
* **Red:** suma de `transferSize` en Resource Timing para recursos locales, sin el documento principal ni `/wall/`. Incluye estimaciones de cabeceras. Depende de las políticas del servidor, el espacio de caché y el navegador.
* **Memoria:** `bufferData` suma los bytes enviados hasta estabilizar la escena. `backingStorageSize` y `usedSize` son lecturas distintas de V8 después de pedir una recolección. No se deben sumar los buffers de WebGL a la memoria JS para estimar RAM física. Tampoco se mide la VRAM total de texturas y render targets.
* **CPU y GPU:** se mide `walker.place` para las 88 posiciones en secuencia. Para los giros se calientan 24 cuadros y se miden 48 por cámara, con una oscilación de 10 cm. Para la puerta principal se miden 32 actualizaciones de sombras y otras 32 con render de la vista 4. `submit` es el tiempo hasta devolver el control a JS; la mediana y el p95 incluyen `readPixels` de un píxel por cuadro. Esa sincronización impide solapar cuadros; convertirla directamente a FPS de pantalla sería engañoso. Durante el juego se actualizan las sombras en intervalos de 175 ms o al terminar el movimiento.

## Qué cambió y qué lo limita

1. **Ubicación y estado.** Antes se revisaban las 3.249 celdas de cada búsqueda, incluidas sus colisiones con sillas, puertas y barreras. Ahora se visitan por distancia horizontal y se corta cuando ni una altura ideal podría mejorar el resultado. Los empates se resuelven por fila y columna. Se consulta el estado actual de los obstáculos en cada búsqueda. Esto afecta saltos entre posiciones y reingresos; la física de cada paso se conserva.
2. **Geometría.** Vite aplica el descarte de plantas que ya hacía el cliente. Se omiten 800.623 triángulos que el visor descartaba al cargar y se compactan sus vértices. Se preservan el orden y los atributos de las caras restantes. Un mapa de bits permite traducir el índice de movimiento de los teléfonos. Las sillas y los bloques que generan brotes conservan sus datos de origen. El modelo en gzip pasa de 50,70 a 42,59 MB. La compilación pasa de unos 0,4 s a 2–3 s en esta máquina. En desarrollo se sigue leyendo `public/house.bin`.
3. **Transporte.** El lanzador comprime texto y mapas de navegación, comparte la compresión entre clientes y responde a validaciones con ETag. Las cinco partes del modelo tienen nombres versionados. Se piden hasta dos por adelantado y se descomprimen en orden. En contextos seguros se guarda una copia adicional de esas partes en Cache Storage porque Chromium puede expulsarlas de la caché HTTP. Esto consume espacio local; se eliminan versiones anteriores. Si no hay permiso o cuota, se usa HTTP. En otros servidores hay que configurar por separado las cabeceras de caché y compresión. Publicá todo `dist/` junto; los `.bin` de geometría ya contienen gzip y el visor lo descomprime.
4. **Sombras.** En Alta y Equilibrada se proyecta la unión de los límites anteriores y actuales de los objetos cambiados en las dos cámaras de luz. Se restaura la profundidad en ese rectángulo, incluidos los objetos que vuelven a quedar descubiertos. Sólo se envían los rangos que pueden tocarlo. El primer dibujo, un cambio de perfil, la restauración del contexto y la presencia de mallas animadas sin límites rígidos requieren un dibujo completo. Si hay cambios lejanos simultáneos, el rectángulo puede abarcar casi todo el mapa. Rendimiento conserva su mapa local y sus puertas móviles.
5. **Límites.** Se mantuvieron los perfiles, la resolución, los shaders, el antialiasing, las reflexiones y la acumulación temporal. El bucle ya duerme cuando la escena converge. En frío transcurrieron entre 12,7 y 13,1 s desde «Encendiendo las luces» hasta «Preparando Villanueva»: esa etapa incluye la preparación de materiales, texturas y primeras pasadas. Adelantar la compilación de la casa y agrupar las consultas de uniformes no redujeron de forma clara el tiempo hasta el primer cuadro estable. Dividir los rangos en 512 triángulos bajó la geometría enviada pero aumentó las llamadas de dibujo durante los giros; se conservaron los rangos de 1.024. También se descartó otro filtro para objetos móviles por su costo en CPU.

Para llevar el arranque a 1,6 s en esta máquina habría que cambiar también la preparación gráfica. Cargar materiales por habitación desplazaría parte de la compilación al primer ingreso y podría causar pausas al girar o saltar entre vistas. Para el recorrido, el objetivo de 10× exige 0,37–0,59 ms por cuadro en esta prueba; sólo el envío de comandos ya lleva 0,9–1,8 ms. Una opción a evaluar es agrupar geometría por material y visibilidad conservando la identidad de las piezas para las colisiones y los reflejos. Un lote demasiado grande vuelve a dibujar partes ocultas. Habría que contrastarlo con los mismos controles de píxeles, p95 y memoria en GPU de escritorio e integrada.

## Controles

En la comparación controlada, **168 de 176 imágenes coincidieron píxel por píxel**. En las otras ocho cambió un nivel de 255 en entre uno y cuatro valores de canal por imagen. Con la rasterización automática de Canvas 2D también aparecían diferencias en la grava del jardín al comparar la versión original consigo misma. Sólo para esta comparación se fijó la rasterización de Canvas 2D por software; WebGL siguió usando la GPU.

Los cinco mapas de sombras pasaron los 13 pasos sin muestras fuera de tolerancia. Los cuatro hashes móviles de las vistas 4, 47, 49 y 82 coincidieron con la base. Pasaron también los cambios de calidad, la recuperación de resolución táctil, las interacciones compartidas y el arranque con almacenamiento bloqueado o tras reintentar con una parte de caché dañada. En el perfil móvil emulado, el primer giro de la vista 4 tuvo un p95 de 12,6 ms frente a 5,1 ms al repetirlo. No se detectaron nuevas compilaciones de shaders ni subidas de texturas en esos giros.

```sh
npm test
npm run test:assets
npm run test:shadows
npm run test:visibility
npm run test:quality
npm run test:mobile-motion
npm run test:stutter
npm run test:visit
npm run test:controls
npm run test:interactions
```

`test:assets` compara los 1.577 bloques, los paneles de oclusión, los índices de movimiento y las respuestas del servidor. `test:shadows` compara profundidad con un redibujado completo en 13 pasos por mapa (tolerancia 0,0000002), además de comprobar que quitar puertas sí cambia el resultado. `test:visibility` contrasta la escena con el descarte desactivado en las dos orientaciones. `world-compare` compara los dos builds en 88 vistas de día y de noche a 960 × 540. Fija el reloj de animación y usa la misma rasterización de Canvas 2D para las texturas generadas. Admite un nivel de diferencia por canal en menos del 0,01 % del número de píxeles. `WORLD_VIEWS=4,47` selecciona vistas y `WORLD_SHOTS` indica un prefijo para guardar las parejas con diferencias. Las pruebas táctiles emulan un teléfono en la GPU de escritorio.
