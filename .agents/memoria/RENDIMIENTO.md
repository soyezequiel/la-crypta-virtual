# Evidencia de rendimiento

## Segunda ronda de WebXR sin visor, 31/12/2026

Se agruparon más piezas estáticas compatibles, se heredaron planos de recorte de cada ojo y se combinó la cobertura de paredes para objetos completos, sectores y grupos de celdas. En el filtro temporal se evita leer el historial con peso cero por movimiento y se invalida solo el color del destino auxiliar. El límite de agrupación afecta también al modo plano. La estimación de arreglos para las piezas adicionales es de hasta 11,7 MiB si se agrupan todas.

Se aisló una misma copia del código sobre 27532d6 para comparar `index-NTZqqkhA.js` con `index-0ld7i9mg.js` porque había cambios concurrentes en la escena. En 53 vistas de Chromium con WebXR simulado, 672 × 704 por ojo y escala 0,72, los totales del mundo bajaron de 17.705 a 16.474 llamadas y de 31.290.314 a 30.863.859 triángulos. En cuatro poses finales tras giros a 1209 × 1267 internos bajaron de 3.616 a 3.360 llamadas y de 7.045.056 a 6.694.706 triángulos. Coincidieron las 162 capturas XR y 16 planas.

En dos pasadas por versión y 1.440 muestras por versión, la mediana de selección en PC pasó de 3,3 a 3,5 ms y p95 de 5,4 a 6,0 ms. El máximo de la elegida fue 21,4 ms. La carga de la PC varió entre pruebas. Se descartó aplicar la cobertura combinada también a rangos menores por su costo. Pendiente medir si compensa en el visor, especialmente en el contrafrente. Ver [método y resultados](../../docs/quest-3-72hz.md).

## Recorrido automático en WebXR

En solitario, **Rendimiento → Recorrido** usa los destinos disponibles en el montaje actual. El visor controla la mirada. Tras un salto se esperan 1,3 s y se miden 4 s. El informe local ordena los destinos por p95 del intervalo entre cuadros. Incluye tiempo de CPU por etapa, escala, dibujos, triángulos y contadores de memoria disponibles. Los percentiles resumen las últimas 360 muestras de CPU y 120 de GPU como máximo. CPU y GPU trabajan en paralelo. En multiview se omite la consulta de GPU porque WebGL impide usar TIME_ELAPSED durante ese dibujo. Los intervalos tardíos no permiten atribuir por sí solos un problema al compositor.

La cancelación y la suspensión interrumpen el muestreo y recuperan la posición. Si hubo etapas completas, el informe parcial se guarda en `crypta.xr.benchmark.1`. La prueba de navegador del Director recorre dos destinos con WebXR simulado y `tools/feedback-xr.mjs` comprueba el orden, los saltos omitidos y la cancelación. Para contrastar #133 en Quest, medí además un giro rápido manual en el mismo lugar. Con presión alta, intervalos superiores a 22 ms y giro mayor a 1,1 rad/s se limita la escala al 64 % durante 240 ms desde el último giro exigente. La prueba simulada verifica la decisión de escala, sin medir la latencia del visor.

## Selección de objetos en WebXR tras la prueba física

El 31/12/2026 se amplió el cálculo de candidatos de oclusión a la calle y el jardín en estéreo. La caché de objetos fijos permite repetir la decisión de dibujar durante 9 a 16 cuadros dentro de 20 cm. La decisión de ocultar requiere comprobar la proyección al moverse o contar con una cobertura válida para toda la celda. Se especializó la composición de día y se quitó de multiview la rama de vértices exclusiva de la reja plana.

En Chromium 160 con XR simulado y 1209 × 1267 internos por ojo, la selección pasó de 5,9 a 2,9 ms de mediana y de 8,7 a 4,0 ms en p95. Se agruparon tres pasadas por versión y 2160 muestras por compilación. El pico de la nueva fue 14,3 ms. Las 16 capturas tras los giros coincidieron.

Sin vencimiento escalonado, en la pose final del giro frente a la fachada se enviaban 1.424.301 triángulos frente a 1.387.803 del control. Con vencimiento se recuperaron los 1.387.803. Sumando las cuatro poses finales de movimiento quedaron 6.668.954 frente a 6.667.821, con 3.496 llamadas en ambas versiones. Son muestras al final del giro, no promedios del trayecto.

Para repetir la medición usá [el ensayo de selección en navegador](../../docs/quest-3-72hz.md). Conservá la segunda vuelta de cada sesión y repetí los mismos tamaños en ambas versiones. Las 106 imágenes de multiview a escala 0,72, 20 del atlas a escala 1 y 10 alternando iluminación diurna, intermedia y nocturna a escala 1 coincidieron píxel por píxel con las referencias locales. La prueba física de esta ronda quedó pendiente por el diálogo de límites de Meta. Compará el tiempo total, la selección, el envío, VrApi y la calidad en movimiento. No extrapoles FPS de la CPU de escritorio.

## Objetivo de 72 FPS en WebXR

La sesión solicita 72 Hz si el navegador lo admite. El presupuesto es de 13,89 ms por cuadro a esa frecuencia. Se puede solicitar la frecuencia anterior con `?xrHz=90`. Se conserva la foveación de 0,28 en la capa de proyección cuando se admite y el valor del sistema en la capa base. El valor leído no mide un ahorro de GPU en las superficies intermedias.

Se terminan los dos historiales antes de presentar los ojos y se leen los texeles centrales sin interpolación. El descarte estéreo incluye muros lejanos, ramas y grupos de instancias de la calle. Los rangos compatibles de un mismo material se envían juntos con WEBGL_multi_draw cuando existe multiview. Para aislar este cambio usá `?xrMultiDraw=0`. Se mantiene la alternativa `?xrMV=0`.

Ensayo local de navegador con WebXR simulado, a partir del árbol de trabajo existente sobre 27532d6. Las cifras suman el último dibujo del mundo de cada vista y excluyen espejos y composición. Se comparó la misma escala antes y después con cuatro cuadros por vista, desplazamientos de un píxel, reloj XR y brisa controlados. Las capturas corresponden al mundo antes de las manos.

| Prueba | Triángulos antes y después | Llamadas antes y después | Imágenes idénticas |
| --- | --- | --- | --- |
| 53 vistas multiview a 672 × 704 por ojo, escala 0,72 | 35 784 437 → 30 768 680 | 18 248 → 17 542 | 106 de 106 |
| 10 vistas en atlas a 672 × 704, escala 1 | 24 024 122 → 21 158 040 | 11 896 → 11 548 | 20 de 20 |
| Acceso al jardín, balcón, fachada y espejo a 1680 × 1760, escala 1 | 4 473 032 → 3 734 020 | 2 210 → 2 051 | 8 de 8 |

En las cuatro vistas grandes también coincidieron las ocho imágenes usando la capa base y dibujos individuales. El contraste y los dos indicadores temporales dieron valores idénticos en cada par de ensayos. Con viento libre había diferencias en cinco vistas porque la brisa usa el reloj de audio. Para comparar versiones usá `--fixed` en ambas con `tools/xr-shimmer.mjs`. Admite `--site=etiqueta` para reutilizar la compilación guardada, `--legacy` para la capa base y `--atlas` para dos dibujos por separado. Comprobá aparte las animaciones en vivo.

La [comparación en el visor físico](../../docs/quest-3-72hz.md) del 31/12/2026 dio 24,87 FPS frente a 25,32 en el control a 72 Hz. La reducción de geometría coincidió con un aumento del costo de selección, sobre todo en la fachada. Desde los sillones hubo 2.272.431 triángulos de media, 21,9 ms de selección y 22,5 ms de envío del mundo. Para comparar con el control anterior hay que equiparar la solicitud de frecuencia y confirmar la frecuencia real. La herramienta de prueba conserva la referencia temporal de la toma sentada y los horarios de las muestras para contrastar con VrApi.

## Ensayos anteriores

Datos históricos para elegir un ensayo comparable. Volvé a medir la versión de trabajo antes de atribuir mejoras.

| Ensayo | Resultado | Límite |
| --- | --- | --- |
| [Seis vistas en Quest 3](../../docs/quest-3-90hz.md) | 18,20 a 22,70 FPS. Repetición sin capturas de 22,82 FPS. | Frecuencia negociada de 90 Hz. Visor apoyado y recorrido automatizado. |
| [Recorrido sostenido en visor](../../docs/quest-3-ronda-2-visor.md) | 16,49 FPS de aplicación en 116,38 s. GPU mediana de 98 %. Resolución de 1411 × 1478 por ojo. | Otra trayectoria y versión. El tramo breve de arranque y el menú del sistema se evalúan aparte. |
| #138, confirmación del Director | Con clip de 11,6 s y CPU ralentizada seis veces en navegador, 18,82 s a 3,15 s hasta Guardado. | Simulación en PC. Los 1,27 a 1,52 s de una muestra corta tampoco describen la espera en Quest. Falta medir desde soltar A en Wi-Fi. |
| #139, calle, 31/12/2026, base 27532d6 con cambios locales | En la pose 174 con multiview a escala 0,72 se pasó de 157 llamadas y 374 655 triángulos a 160 y 369 909. Se verificaron los dos ojos a escalas 0,72 y 0,99, con multiview y atlas, sin errores WebGL. | WebXR simulado en PC. Son contadores del mundo en una pose. Para evaluar bordes hay que capturar cada ojo después del filtro. La reproducción plana usa otra composición del cielo. Falta medir en Quest. |
| #144, estar del frente, 31/12/2026, base 27532d6 con cambios locales | WebXR simulado en PC, pose 312, multiview, 1209 × 1267 por ojo. Al desplazar la proyección un píxel por eje y cuadro, la diferencia absoluta media RGB en la ventana alineada de ambos ojos bajó de 4,52 a 3,07 sobre 255 en cuatro pasos tras el inicial. Se mantuvieron 246 llamadas y 616 637 triángulos. | Mide variación local en movimiento controlado. El historial añade una textura de color de dos capas, unos 22,6 MiB para 1680 × 1760 por ojo con cuatro bytes por píxel. Queda medir GPU, FPS y percepción en el visor. |
| #142, pasto del jardín, 31/12/2026, base 27532d6 con cambios locales | WebXR simulado en PC, pose 194, multiview, 1209 × 1267 por ojo. Sin viento y con un desplazamiento de un píxel por eje y cuadro, la diferencia absoluta media RGB en el pasto alineado bajó de 5,95 a 1,17 sobre 255. Se mantuvieron 523 llamadas y 855 446 triángulos en la pose original. | Cuatro pasos tras el inicial. Regiones de 200 × 133 píxeles desde (900, 657) y (470, 657) sobre la salida de 1680 × 1760 de cada ojo. El valor mide variación local. Falta comprobar la transición y el rendimiento en el visor. |
| VR general, 31/12/2026, base 27532d6 con los tres cambios anteriores | Multiview simulado a escala 0,72 y salida 672 × 704 por ojo. En 53 vistas bajó la diferencia absoluta media por canal alineado de 1,758 a 1,058 sobre 255. Las diferencias mayores de 18 bajaron del 1,83 % al 0,54 %. El gradiente espacial medio bajó un 6,7 %. Con las proyecciones grabadas a 1680 × 1760 de salida, la variación de la vista completa bajó un 37 % en #139 y un 43 % en #142 y #144. | El filtro usa tres superficies RGBA8 para dos ojos, unos 33,8 MiB a 1680 × 1760 frente a 22,6 MiB del historial multiview anterior. Añade una pasada por ojo a resolución interna. Falta medir GPU, FPS, rastros y nitidez en Quest. |
| Nitidez VR, 31/12/2026, frente al suavizado general anterior | En 53 vistas a 672 × 704 por ojo y escala 0,72 la variación alineada bajó de 1,065 a 0,994 y los saltos mayores de 18 de 0,540 % a 0,420 %. El contraste entre vecinos subió 0,7 % en movimiento y 9,2 % en las 19 vistas quietas. Se actualizó el espejo al cambiar de cámara en ambas versiones. En las poses de #139, #142 y #144 a 1680 × 1760 los saltos medios por píxel mayores de 18 bajaron 19 %, 26 % y 29 %. La variación fina de #142 pasó de 1,919 a 1,922. | Sin pasadas ni superficies nuevas. Los triángulos del mundo bajaron 1,1 % en total y las llamadas de dibujo pasaron de 18 250 a 18 248. El contraste es un indicador indirecto. En 17 vistas en movimiento bajó hasta 1,2 %. Falta medir FPS y GPU en Quest. |

Para repetir el ensayo en dos versiones usá `node tools/xr-shimmer.mjs antes` y luego `node tools/xr-shimmer.mjs despues --compare=antes`. Se comparan dos pasos de un píxel por eje después del inicial en ambos ojos, con la simulación congelada durante cada vista. Con `--atlas` se usa la ruta sin multiview. Con `--still` se mide el contraste en reposo y `XR_FRAMES` permite alargar la secuencia. Mantené el mismo modo, cantidad de cuadros y dimensiones al comparar.

A 90 Hz hay unos 11,11 ms por cuadro. Informá también resolución, detalle, latencia y carga sostenida. No extrapoles de un contador de triángulos a los FPS físicos. Para carga inicial separá descarga, caché, CPU, GPU y primer control útil. Consultá [rendimiento general](../../docs/rendimiento.md) y [segunda ronda](../../docs/quest-3-ronda-2-implementacion.md).

Para nuevas mediciones anotá fecha, versión, equipo, modo, escena, duración, calidad y método junto al resultado. Conservá las series históricas cuando las condiciones cambien.
