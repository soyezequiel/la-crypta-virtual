# Rendimiento del recorrido 3D

## Visibilidad por sectores, shaders y agrupación

Se comparó esta versión con la que ya incluía el recorte de vegetación por celdas, las actualizaciones parciales de índices y el recorrido de prueba de 30 FPS.

1. **Visibilidad por sectores.** Cuando la cámara entra en una celda de 1 × 1 × 0,5 m, se calcula qué sectores pueden quedar tapados por paneles opacos. La caché guarda hasta 32 celdas. Una pared tiene que cubrir todos los rayos posibles entre la celda y el sector, incluido el borde diagonal de los paneles triangulares. Si queda una abertura, falta el panel o la cámara está demasiado cerca, se comprueba la vista actual. Las puertas y los objetos móviles quedan fuera del descarte fijo.
2. **Shaders especializados.** Las superficies opacas fijas del interior, el exterior y la vegetación usan variantes que comparten texturas, materiales e iluminación. El código general sigue disponible para piezas mixtas y móviles. La vegetación conserva la elección de la zona de reflejos por píxel.
3. **Agrupación por material y sector.** Se combinan piezas opacas fijas de menos de 1.024 índices. Cada una conserva sus vértices cuantizados y su transformación. Antes de agruparlas se comprueba qué superficies pueden tocarse, incluido el desplazamiento del pasto. Las piezas próximas, las del mismo shader y las que se pueden mover conservan su orden relativo. Cada cuadro parte del orden de profundidad anterior y lo actualiza con la cámara actual. Las listas por shader permiten agrupar dibujos consecutivos tras un solo ordenamiento. Las consultas de interacción, los espejos y los mapas de sombras usan los objetos originales.

Durante los cuadros lentos, el recorte por celdas también alcanza mallas de la construcción que atraviesan varias habitaciones. Cada celda mantiene una lista de sus tramos de índices. Al cambiar de visibilidad se actualizan sus bits y se saltan bloques de hasta 32 tramos ocultos a la vez.

Los 54 grupos de esta escena suman 40.819 vértices y 84.822 índices, unos 1,97 MB en búferes de geometría adicionales. La caché y las tablas de CPU también ocupan memoria. Se mantienen la resolución, las muestras, las texturas, los efectos, las sombras y los niveles de detalle de cada perfil.

### Carga de trabajo por etapa

Se usó Chromium con perfil Rendimiento, una ventana de 1.316 × 993 y la misma resolución interna de 690 × 521 en movimiento en ambas versiones. Cada tramo incluye 48 cuadros de calentamiento y 96 de medición, con un intervalo de entrada de 80 ms para activar el recorte adicional. Las llamadas y los triángulos son promedios por cuadro de la pasada principal. La especialización de los shaders conserva la geometría y la cantidad de llamadas de la etapa de visibilidad.

| Tramo | Llamadas anteriores | Con visibilidad | Con shaders | Con agrupación | Reducción total | Triángulos antes → después |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Billar | 293 | 262 | 262 | 212 | 27,6 % | 421.460 → 405.410 |
| Hall | 369 | 342 | 342 | 272 | 26,3 % | 533.881 → 517.119 |
| Jardín | 489 | 489 | 489 | 376 | 23,1 % | 492.627 → 492.627 |
| Comedor | 386 | 373 | 373 | 291 | 24,6 % | 708.693 → 699.098 |

La reducción de llamadas tiene un costo. El recorte de mallas grandes y la agrupación pueden aumentar las transferencias de índices cuando se mueve la cámara. El ahorro de tiempo depende del procesador, la GPU y el controlador.

### Mediciones locales

En Chromium con un Ryzen 7 5700X3D y una RTX 3080 Ti, el recorrido de `?prueba30=1` promedió 60 FPS en cada tramo. La tabla muestra una prueba adicional con la CPU del proceso del navegador limitada con un factor de 4 en DevTools. Se alternó el orden de las dos compilaciones durante tres pasadas por versión. Cada tramo tuvo un segundo de estabilización y cuatro de medición.

| Tramo | FPS anteriores, mediana (rango) | FPS nuevos, mediana (rango) | p95 nuevo en cada pasada, ms |
| --- | ---: | ---: | ---: |
| Billar | 42,8 (40,9–55,5) | 41,4 (40,8–47,1) | 33,4 / 33,4 / 49,9 |
| Hall | 30,5 (29,1–48,5) | 42,2 (34,1–45,3) | 33,4 / 33,4 / 66,7 |
| Jardín | 30,1 (28,9–55,8) | 47,4 (43,9–51,3) | 33,4 / 33,4 / 33,4 |
| Comedor | 30,6 (27,3–49,0) | 42,1 (31,1–50,5) | 33,4 / 33,4 / 50,0 |

La nueva versión superó los 30 FPS de promedio en los 12 tramos medidos con CPU limitada. Hubo cuadros por encima del presupuesto de 33,3 ms. La variación entre pasadas fue grande y la prueba mantuvo la GPU local. Para confirmar el objetivo en la PC de bajos recursos hace falta ejecutar `?prueba30=1` en ese equipo.

En una prueba distinta con lectura sincronizada de un píxel y el recorte adicional activo, las medianas de cinco pasadas en milisegundos fueron 5,9 → 7,2 en billar, 7,7 → 7,5 en el hall, 4,3 → 5,1 en el jardín y 6,8 → 7,2 en el comedor. Esta medición fuerza una espera por cuadro. En esta GPU, reducir la cantidad de dibujos no aceleró todos los tramos. En la prueba de giros y apertura de puertas no hubo compilaciones nuevas de shaders ni cargas de texturas tras la preparación inicial.

### Verificación visual y funcional

Se compararon las imágenes de la compilación anterior y la nueva a 960 × 540. Se usaron las 88 vistas y las 48 posiciones de cada uno de los cuatro recorridos, de día y de noche, con cuadros lentos en los tres perfiles.

| Perfil | Vistas fijas idénticas | Cuadros de caminata idénticos | Valores de canal distintos en total |
| --- | ---: | ---: | ---: |
| Rendimiento | 175 de 176 | 384 de 384 | 1 |
| Equilibrada | 175 de 176 | 384 de 384 | 2 |
| Alta | 165 de 176 | 382 de 384 | 28 |

Coincidieron píxel por píxel 1.665 de las 1.680 imágenes. En las otras 15, cada diferencia fue de un nivel sobre 255. La imagen con más cambios tuvo 11 valores de canal distintos. Los tres perfiles conservaron sus ajustes.

También se comparó el recorte con la escena completa en las 88 cámaras en horizontal y vertical con densidad de píxeles 3. Las pruebas cubren las sombras con puertas en movimiento, los cambios de calidad, los controles de escritorio y táctiles y la edición de muebles con dos clientes locales. Se verificaron el movimiento y el uso de sillas, además de la recogida, rotura y restauración de velas en escritorio y en pantalla táctil.

En la prueba de interacción de escritorio, Playwright envía el clic sin mover antes el cursor desde el botón de entrada. Con la captura de puntero simulada, ese desplazamiento podía girar la cámara si pasaban más de 120 ms y hacer fallar la misma comprobación en ambas versiones. Se mantienen las cuatro activaciones esperadas y el comportamiento de los controles del juego.

### Cómo reproducir la comparación

Guardá la compilación anterior en una carpeta aparte y ejecutá `npm run build`. Con `WORLD_QUALITY` en `performance`, `balanced` o `high`, ejecutá `node tools/world-compare.mjs ruta/anterior dist --slow-frames` para comprobar las 88 vistas de día y de noche. Al agregar `--walk` se comparan las 48 posiciones de cada uno de los cuatro tramos, también de día y de noche. La prueba avanza la animación manualmente y pausa los temporizadores del televisor durante las caminatas. Conserva el límite de un nivel sobre 255 en menos de 52 valores de canal por imagen.

Para medir la carga de trabajo, ejecutá `node tools/bench-walk.mjs dist performance 1 --wide --slow-frames --passes` y repetí con la carpeta anterior. El intervalo de entrada de 80 ms activa el recorte adicional. Los tiempos sincronizados incluyen una lectura de GPU y son distintos de los intervalos reales de presentación que mide `?prueba30=1`.

## Menos cálculos de visibilidad y actualizaciones parciales

La referencia de esta etapa es la versión con `?prueba30=1` y el recorte por celdas de medio metro. Se mantienen el umbral de descarte, la calidad de los tres perfiles y el orden de los triángulos.

* El índice de paredes distribuye las direcciones según `x / (profundidad + abs(x))`. Se aplica la misma transformación monótona a los bordes de cada pared y al centro de cada caja. Los rayos casi paralelos a la pared quedan repartidos entre más casillas. La decisión final sigue comprobando la caja completa contra la pared real.
* Las celdas de cada malla se consultan en orden de cantidad de triángulos. Al superar el 55 % visible se puede omitir el resto de la búsqueda y usar los rangos originales. El orden de consulta es independiente del de dibujo.
* Una celda recuerda dónde aparece por primera vez en la secuencia de índices. Si cambia el conjunto visible, se conserva el inicio de la secuencia hasta el primer cambio. Si solo se acorta la parte final, basta con cambiar el límite de dibujo. Cuando queda pendiente una transferencia se incluye también en la siguiente actualización.

En Rendimiento, los tres recorridos interiores de 48 cuadros a 1316 × 993 con intervalos de entrada de 80 ms pasaron de unas 47.700 a 33.900 comprobaciones de panel por cuadro en billar, de 52.000 a 35.900 en el hall y de 51.000 a 35.200 en el comedor. Son consultas a candidatos en CPU. Una pared todavía tiene que cubrir completamente la caja para poder ocultarla.

En los tres perfiles se compararon las 88 cámaras de día y de noche a 960 × 540 con ocho cuadros lentos por vista. Las 352 capturas en Rendimiento y Equilibrada coincidieron píxel por píxel. De las 176 en Alta, 167 coincidieron y en nueve variaron de uno a tres valores de canal por imagen en un nivel sobre 255.

### Mediciones de esta etapa

En Chromium con RTX 3080 Ti, perfil Rendimiento y ventana de 1316 × 993, se alternaron dos compilaciones sin minificar en tres repeticiones por versión. Se usaron los trayectos de `bench-walk`, con 48 cuadros de calentamiento, 96 de medición y un intervalo de entrada de 80 ms. La tabla muestra las medianas de las tres corridas. El cuadro sincronizado incluye una lectura de un píxel. La preparación de CPU se mide sin enviar los dibujos. Las transferencias se cuentan en otra serie de 48 cuadros.

| Tramo | Índices actualizados (bytes por cuadro) | Preparación CPU (ms) | Cuadro sincronizado (ms) | Triángulos en ambas versiones |
| --- | ---: | ---: | ---: | ---: |
| Billar | 331.632 → 284.802 | 1,386 → 1,269 | 5,4 → 5,0 | 421.460 |
| Hall | 594.317 → 494.531 | 1,963 → 1,761 | 5,7 → 5,7 | 533.881 |
| Jardín | 268 → 268 | 0,466 → 0,447 | 4,0 → 3,9 | 492.627 |
| Comedor | 752.278 → 549.709 | 2,021 → 1,775 | 5,9 → 5,7 | 708.693 |

El dato `indexBytes` de `node tools/bench-walk.mjs dist performance 1 --wide --slow-frames --passes` suma los bytes de `bufferSubData` para índices de elementos y excluye la reserva inicial. La diferencia depende de la cámara y del modo de visibilidad activo. Para conocer los FPS en la PC de destino hace falta usar el recorrido en ese equipo.

## Recortes durante cuadros lentos y prueba de 30 FPS

### Diagnóstico para 60 FPS

Abrí el recorrido con `?prueba30=1` en la dirección. Si ya hay parámetros, agregá `&prueba30=1`. Conservá el perfil y el tamaño de ventana al comparar versiones. Se usan el perfil guardado o el recomendado, sin modificar las preferencias ni iniciar una sesión multijugador.

La cámara recorre billar, hall, entrada al jardín y comedor, en los mismos trayectos que `tools/bench-walk.mjs`. Se descarta el primer segundo y se miden unos cuatro segundos por zona. Cambiar de pestaña reinicia la zona actual. Cambiar el tamaño de la ventana reinicia las cuatro para conservar la misma resolución. El enlace de salida abre el recorrido habitual.

El objetivo es 16,7 ms por cuadro. El panel admite pequeñas variaciones del reloj y marca en verde las zonas con promedio de al menos 59 FPS y p95 de hasta 18 ms. El p95 es el tiempo que no supera el 95 % de los intervalos entre cuadros dibujados. Se muestran también el peor intervalo y el tamaño interno de la imagen. El promedio general divide la cantidad total de intervalos por los segundos medidos en las cuatro zonas.

Si alguna queda fuera del objetivo, la prueba elige entre ellas la de menor promedio y hace comparaciones adicionales. Ninguna modifica el promedio general ni el perfil guardado.

1. Pausa el dibujo medio segundo y cuenta los callbacks de animación del navegador durante 1,5 segundos. Si sigue por debajo de 56 por segundo, revisá la configuración de energía, la carga del equipo y el navegador. El dato por sí solo no identifica la causa.
2. Si faltan tiempos de GPU, repite el tramo sin el shader de efectos finales. La imagen puede verse más clara o con otros colores durante cinco segundos.
3. Repite con los efectos originales a la mitad del ancho y alto internos. En Equilibrada se conserva el mínimo de 720p. Por ejemplo, la prueba pasa de 1470 × 776 a 1364 × 720. Si esto ahorra menos del 5 % de los píxeles, se omite la repetición. Una mejora orienta hacia el costo por píxel. Se destaca una suba de al menos 15 % y 3 FPS o una caída del p95 de al menos 25 % si superaba 20 ms y el promedio se mantiene dentro del 2 % o mejora. Repetí la prueba para confirmar la tendencia.

**Informe técnico** muestra la mediana y el p95 por etapa de la zona seleccionada. Los tiempos del hilo principal incluyen las esperas del controlador durante el envío a WebGL. Si está disponible `EXT_disjoint_timer_query_webgl2`, se mide por separado la GPU en la escena principal y en exposición, efectos y presentación. Se consulta un cuadro de cada cinco sin bloquear el dibujo, se descartan consultas pendientes ante una discontinuidad y se requieren tres pares válidos por tramo. Las mediciones de GPU excluyen pasadas auxiliares como espejos. CPU y GPU trabajan en paralelo. Un valor de 0,0 ms puede estar por debajo de la precisión del reloj. Esta prueba individual no aísla red, avatares, voz, temperatura ni presión de memoria. Para medir mientras caminás o en multijugador, usá `?fps=1`.

**Copiar informe** y **WhatsApp** usan el mismo texto con datos de navegador, sistema, gráfica informada por WebGL, hilos lógicos, tamaño de ventana, perfil y resultados. Si falla el portapapeles se selecciona el texto para copiarlo manualmente. Al abrir WhatsApp se le pasa el texto y el visitante elige a quién enviarlo. El informe no incluye la URL de la visita ni datos de sesión.

Los cuatro tramos siguen disponibles en `window.crypta.frameTest`. El objeto `window.crypta.frameReport` agrega el diagnóstico, las comparaciones y el texto compartido. Ejecutá `npm run build` y `npm run test:fps` para verificar los cálculos y la interfaz en Chromium, incluida una simulación con ritmo reducido, sin temporizador de GPU ni portapapeles.

### Cambios en la carga de dibujo

* En el nivel de descarte más exigente del interior, las mallas grandes de vegetación y algunos objetos fijos se comprueban en celdas de medio metro. La caja de cada celda abarca los tres vértices de cada triángulo y los desplazamientos previstos del pasto, el sendero y la bandera. Se conservan las superficies que podrían verse por aberturas.
* Cuando queda visible hasta el 55 % de los índices de una malla, se copian sus tramos visibles en el orden original. Se reutiliza el resultado mientras se vean las mismas celdas. Si se supera el umbral se vuelve a los grupos originales. Los índices y rangos de dibujo se restauran antes de las consultas de interacción, espejos y sombras. Una vez activado el nivel superior, se conserva al mejorar de 60 a 45 ms para evitar alternar entre los dos niveles. Siguen vigentes los límites de CPU, movimiento y recuperación por debajo de 25 ms. Esta estrategia requiere memoria para las celdas y los índices temporales, además de tiempo de CPU para seleccionarlos.
* Se consideran más fragmentos de pared y antepechos hacia el jardín. Se excluyen los materiales del camino que cambian de altura. La iluminación de los objetos decorativos omite el cálculo nocturno durante el día. El material de la casa evita otra lectura del mapa de iluminación cuando ya tiene la muestra del vértice.
* Los tres perfiles conservan sus presupuestos de píxeles, muestras, texturas, efectos y sombras. En 528 comparaciones a 960 × 540 contra la versión ya refactorizada, 520 imágenes coincidieron exactamente. En las otras ocho, todas de Alta, cambiaron entre uno y siete valores de canal por imagen en un nivel sobre 255. En Alta y Rendimiento se usaron ocho cuadros lentos por vista y en Equilibrada el primer cuadro.

### Comparación contra la refactorización anterior

En Chromium con la RTX 3080 Ti y una ventana de 1316 × 993 se comparó la compilación guardada en `work/fps30/base` con la optimización. Se usó `node tools/bench-walk.mjs dist performance 1 --wide --slow-frames --passes` cambiando la carpeta y el perfil en cada pasada. El intervalo de entrada de 80 ms activa el cálculo adicional. La GPU sigue siendo la local. La preparación de CPU se mide sin enviar los dibujos, la GPU mediante consultas de WebGL y el cuadro completo con una lectura sincronizada de un píxel.

| Perfil | Tramo | Triángulos | Llamadas | Preparación CPU (ms) | GPU (ms) | Cuadro sincronizado (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Rendimiento | Billar | 499.018 → 421.460 | 312 → 293 | 1,01 → 1,62 | 1,17 → 1,05 | 4,40 → 5,20 |
| Rendimiento | Hall | 654.040 → 533.881 | 398 → 369 | 1,16 → 2,87 | 1,19 → 2,84 | 4,40 → 8,10 |
| Rendimiento | Jardín | 492.627 → 492.627 | 489 → 489 | 0,68 → 0,59 | 1,27 → 2,83 | 5,50 → 5,80 |
| Rendimiento | Comedor | 788.970 → 708.693 | 420 → 386 | 1,35 → 2,73 | 1,76 → 1,49 | 6,90 → 6,70 |
| Alta | Billar | 1.210.463 → 930.771 | 485 → 335 | 1,53 → 2,61 | 3,27 → 2,89 | 6,90 → 7,70 |
| Alta | Hall | 1.389.296 → 1.004.894 | 510 → 420 | 1,63 → 3,83 | 2,92 → 3,89 | 7,30 → 10,50 |
| Alta | Jardín | 1.039.362 → 1.039.362 | 498 → 498 | 0,62 → 0,66 | 2,85 → 2,85 | 5,50 → 5,60 |
| Alta | Comedor | 2.018.142 → 1.737.724 | 638 → 423 | 1,92 → 3,81 | 3,98 → 3,85 | 8,40 → 10,10 |

La reducción de geometría en los tres interiores fue del 10 al 18 % en Rendimiento y del 14 al 28 % en Alta. La preparación de CPU aumentó y el cuadro sincronizado tardó más en varias vistas. Los tiempos variaron incluso en el jardín, donde se enviaron los mismos triángulos y llamadas. Por eso el recorte adicional se reserva para cuadros lentos con margen de CPU.

Se repitió Rendimiento tres veces por versión, alternando el orden y con los mismos 48 cuadros de preparación y 96 de medición. Las medianas de las tres corridas muestran el costo del cálculo adicional cuando se fuerza la ruta lenta sobre esta GPU.

| Tramo | GPU (ms) | Envío CPU (ms) | Cuadro sincronizado (ms) |
| --- | ---: | ---: | ---: |
| Billar | 1,268 → 1,082 | 1,5 → 2,2 | 4,1 → 4,7 |
| Hall | 1,352 → 1,237 | 1,9 → 3,0 | 4,5 → 5,6 |
| Jardín | 1,219 → 1,243 | 1,5 → 1,6 | 4,0 → 3,8 |
| Comedor | 1,639 → 1,489 | 1,9 → 3,0 | 4,8 → 5,9 |

La prueba con `?prueba30=1` en Rendimiento en este equipo dio 60 FPS de promedio y p95 de 17 ms en cada tramo a 690 × 521 internos. A esa cadencia no se activa el nivel más costoso. Queda pendiente medir la PC de bajos recursos con la nueva versión.

## Visibilidad por sectores y ajuste durante el recorrido

La referencia para este cambio es `c199919`. La cámara principal usa `scene-visibility.js` para seleccionar las mallas antes del dibujo. El renderizador restaura los rangos de índices y la proyección de la cámara al terminar la pasada, incluso ante errores de dibujo. Las sombras y los espejos conservan sus propias cámaras.

### Cómo se decide qué dibujar

1. `visibility-sectors.js` agrupa las piezas estáticas por ambiente y posición. Cada sector abarca las cajas completas de sus piezas. Las paredes que tapan otras superficies, las puertas y los muebles del constructor se evalúan aparte. Al confirmar un cambio de posición se invalida el resultado anterior de visibilidad del mueble, incluso con la cámara inmóvil.
2. Las aberturas se determinan por la proyección de las superficies opacas del modelo. En cuadros lentos se pueden comprobar por separado dos mitades de un sector. Para descartarlo, ambas tienen que quedar cubiertas. Si hay dudas se comprueban sus piezas individualmente. La clasificación de ambientes del audio solo ayuda a formar grupos. El sonido puede atravesar una puerta y una ventana puede dejar ver el exterior.
3. `visibility.js` calcula los límites de cada 512 triángulos y une pares para obtener grupos de 1.024. La vegetación que ocupa la misma celda comparte una primera comprobación por cuadro. Si la celda puede verse, se examinan sus partes. Se conservan el orden de los índices, los materiales, la geometría para interacciones y los modelos de movimiento del perfil seleccionado.
4. `visibility-budget.js` regula el trabajo según los intervalos de animación y el tiempo de envío anterior. Al acumular tres cuadros lentos (40 ms o más) prioriza la vegetación. Con lentitud sostenida (55 ms o más para alcanzar el nivel superior) en el interior usa bloques de 512 también para otras mallas grandes y separa más tramos ocultos. En exteriores conserva el nivel de vegetación porque hay menos paredes que tapen la escena. Si el envío supera la mitad del intervalo, reduce el trabajo. Al detenerse, saltar de vista o volver a menos de 25 ms recupera la ruta normal.
5. El shader de las sombras de contacto recorre las sillas cercanas hasta la primera posición vacía y salta los puntos fuera del radio de influencia. La luz de ventana mantiene las 16 muestras. Ningún nivel cambia la resolución, las texturas, el suavizado ni los efectos del perfil.

Se descartó una variante de bloques de 256 triángulos. En el comedor en Alta, con las partes de vegetación activas, la preparación de CPU pasó de 2,34 a 4,47 ms. La división más fina puede aumentar las llamadas de dibujo y cuesta memoria adicional para los límites. Hay que medir CPU y GPU junto con los triángulos.

### Resultados locales con intervalos de 80 ms

En Chromium con una RTX 3080 Ti y una ventana de 1316 × 993, se usaron los cuatro trayectos de `bench-walk`. La tabla compara la repetición de referencia más próxima a la compilación final con la última corrida de esa compilación. Se muestran promedios de triángulos y llamadas para la pasada principal, y medianas en ms para el cuadro entero. La última columna incluye la espera de lectura de un píxel.

| Perfil | Trayecto | Triángulos antes → después | Llamadas | GPU (ms) | Cuadro sincronizado (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| Rendimiento | Billar | 540.086 → 499.018 | 278 → 312 | 1,24 → 1,18 | 4,40 → 4,20 |
| Rendimiento | Hall | 693.670 → 654.040 | 364 → 398 | 1,40 → 1,20 | 5,30 → 4,30 |
| Rendimiento | Entrada al jardín | 492.755 → 492.627 | 490 → 489 | 1,15 → 1,25 | 4,30 → 4,30 |
| Rendimiento | Comedor | 813.476 → 788.970 | 399 → 420 | 1,71 → 1,82 | 5,70 → 6,10 |
| Alta | Billar | 1.294.269 → 1.210.463 | 383 → 485 | 3,40 → 3,34 | 8,50 → 7,50 |
| Alta | Hall | 1.453.881 → 1.389.296 | 441 → 510 | 3,38 → 3,12 | 8,30 → 7,40 |
| Alta | Entrada al jardín | 1.039.489 → 1.039.362 | 498 → 498 | 2,90 → 2,86 | 5,90 → 5,80 |
| Alta | Comedor | 2.091.979 → 2.018.142 | 527 → 638 | 4,10 → 4,00 | 9,40 → 8,80 |

En los interiores se enviaron entre 3,0 % y 7,6 % menos triángulos. El descarte más preciso aumenta las llamadas. En el comedor en Rendimiento la última medición del cuadro pasó de 5,7 a 6,1 ms. En una corrida anterior de ese mismo interior dio 5,1 ms con los mismos 788.970 triángulos y 420 llamadas. También varió la referencia, de 5,0 a 5,7 ms. En la entrada al jardín, dividir todas las mallas en bloques pequeños apenas reducía la geometría y el cuadro pasó de 4,3 a 4,7 ms en Rendimiento. Al reservar ese nivel para interiores volvió a 4,3 ms.

Estas diferencias dependen del equipo y la carga de cada corrida. Para comprobar el efecto en la PC de bajos recursos, abrí la misma vista con `?fps=1`, conservá el perfil y el tamaño de ventana y repetí el mismo recorrido en ambas versiones. Conviene registrar también una traza de Chrome con los tiempos entre cuadros y los picos al girar.

### Cómo reproducir la comparación

Compilá la referencia en otra carpeta y usá la misma versión de las herramientas para ambos directorios. Desde PowerShell en CryptaWeb se puede ejecutar la siguiente serie.

```powershell
npm run build
node tools/bench-walk.mjs dist performance 1 --wide --slow-frames --passes
node tools/bench-walk.mjs dist high 1 --wide --slow-frames --passes
$env:WORLD_QUALITY='performance'
node tools/world-compare.mjs ../CryptaWeb-base/dist dist --slow-frames
$env:WORLD_QUALITY='high'
node tools/world-compare.mjs ../CryptaWeb-base/dist dist --slow-frames
$env:WORLD_QUALITY='balanced'
node tools/world-compare.mjs ../CryptaWeb-base/dist dist
Remove-Item Env:WORLD_QUALITY
npm test
npm run test:visibility
npm run test:shadows
npm run test:quality
npm run build:multiplayer
npm run test:builder
```

Con `--passes` se usa un arranque en frío y se agrega una serie independiente de 48 cuadros. El resultado JSON distingue el envío de CPU y, si hay temporizadores válidos de WebGL, los tiempos de GPU para la escena, la exposición, los efectos y la presentación. Los valores de CPU pueden redondearse a cero por la resolución del reloj. La medición del cuadro completo sigue usando 96 cuadros por trayecto. El argumento `--slow-frames` simula intervalos de 80 ms y conserva la placa real del equipo de prueba.

En Chromium, a 960 × 540, se compararon las 88 vistas de día y de noche por perfil. En Rendimiento y Alta se giró la cámara durante ocho cuadros lentos. En Equilibrada se comparó el primer cuadro de cada vista. De las 528 imágenes, 520 coincidieron píxel por píxel. En las 8 restantes, todas de Alta, cambiaron entre 1 y 8 valores de canal por imagen en un nivel sobre 255. Además se compararon las 88 vistas contra el dibujo sin oclusión en las dos orientaciones de una pantalla táctil emulada. Los cinco mapas de sombras coincidieron con el redibujado completo en los 13 estados comprobados.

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
