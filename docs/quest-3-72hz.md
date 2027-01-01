# La Crypta en el navegador de Quest 3 a 72 Hz

La última compilación probada en el visor entregó **24,87 FPS** en 119,836 segundos útiles. Los 2.980 intervalos entre cuadros superaron los 20,83 ms. Para sostener 72 FPS el presupuesto es de 13,89 ms. El promedio observado fue de 40,21 ms, por lo que habría que recortar un 65,5 % del tiempo medio y controlar los picos.

## Cambios posteriores a la prueba física

La siguiente compilación amplía a la calle y el jardín el cálculo previo de los muros que pueden tapar objetos. Para geometría fija, al mover la cabeza hasta 20 cm se puede repetir la decisión de dibujar durante un máximo de 16 cuadros. Las comprobaciones se reparten entre cuadros. Si un objeto estaba oculto, se comprueba si sigue cubierto al cambiar la posición o se usa la prueba geométrica válida para toda la celda. Se conservan los dos campos de visión. El costo posible es dibujar de más durante algunos cuadros.

En WebXR de día, la composición final omite el cálculo nocturno. El filtro temporal conserva la profundidad y de noche siguen activos los meteoros. En multiview se evita evaluar por vértice la sustitución de la reja que solo usa la vista plana. No se cambiaron la escala, las texturas, los reflejos ni los niveles de detalle.

### Cómo medir la selección en PC

Con Chromium y WebXR simulado, la opción `--selection` de `tools/xr-shimmer.mjs` mueve la cámara 9 cm hacia cada lado y gira hasta 0,34 radianes. Cronometra desde el final de los reflejos hasta terminar la preparación de los lotes. Durante ese intervalo de prueba interrumpe el dibujo antes de enviarlo a la GPU. Después dibuja la pose final para verificar ambos ojos. El resultado mide una parte del trabajo de CPU. Para conocer los FPS de la aplicación hay que repetir la prueba en el visor.

Desde la raíz de CryptaWeb se puede repetir el ensayo con una etiqueta nueva. Para comparar dos compilaciones guardadas usá `--site=etiqueta` con cada una y agregá `--compare=referencia` en la segunda ejecución. El archivo `work/xr-shimmer/<etiqueta>/report.json` conserva las series en milisegundos. Las cuatro primeras vistas calientan el navegador y las cuatro últimas repiten el recorrido.

```powershell
$env:XR_WIDTH='1680'
$env:XR_SCALE='0.72'
node tools/xr-shimmer.mjs seleccion72 --fixed --selection
```

### Resultados en navegador simulado del 31 de diciembre de 2026

Se compararon `index-vahgoO0N.js` y `index-Baf5qK-I.js` en esta PC con Chromium 160.0.8195.19, multiview, luz de día, sin otros jugadores ni espejos activos, 1680 × 1760 a escala 0,72 (1209 × 1267 internos por ojo). Se agruparon tres pasadas por versión, con 180 muestras de la segunda vuelta por vista y pasada. Son 2160 mediciones por versión. El orden fue control, control, nueva, nueva, nueva y control, con ensayos intermedios y carga variable del equipo. En particular, los picos pueden variar entre ejecuciones.

| Selección en CPU | Mediana previa (ms) | Mediana nueva (ms) | p95 previo (ms) | p95 nuevo (ms) |
| --- | ---: | ---: | ---: | ---: |
| Fachada | 4,8 | 2,7 | 7,8 | 3,0 |
| Sillones | 6,6 | 3,3 | 15,9 | 3,9 |
| Contrafrente | 6,2 | 3,2 | 7,7 | 4,7 |
| Acceso del jardín | 4,2 | 2,6 | 5,9 | 3,5 |
| Conjunto | 5,9 | 2,9 | 8,7 | 4,0 |

El máximo de selección pasó de 21,8 a 14,3 ms. Incluso en PC, el peor caso de esta etapa superó el presupuesto de un cuadro completo a 72 Hz. En las cuatro poses finales de la segunda vuelta, las llamadas del mundo sumaron 3496 en ambas compilaciones y los triángulos pasaron de 6.667.821 a 6.668.954. Las 16 capturas de ambos ojos al final de cada giro coincidieron píxel por píxel. También coincidieron 106 imágenes de 53 vistas multiview, 20 en atlas y 10 alternando día, transición y noche. Queda pendiente medir el costo de GPU y los FPS en las Quest con estos cambios.

### Segunda ronda sin visor, 31 de diciembre de 2026

Se amplió la agrupación de piezas opacas fijas de la casa que no tienen animación ni rangos propios. Se conserva el orden de los triángulos y su transformación. El cambio también alcanza la vista plana. En `house.json` hay 280 piezas adicionales candidatas, con 228.931 vértices y 546.150 índices. Si se agruparan todas, sus datos ocuparían unos 11,7 MiB en nuevos arreglos de JavaScript, además de los búferes de GPU que se usen. Es una estimación de los datos de las piezas, sin medir la memoria del visor.

En estéreo se reutilizan los planos de recorte resueltos por la caja que contiene cada grupo de celdas. La visibilidad de cada celda se sigue evaluando por separado. Para objetos a más de tres metros en el eje longitudinal se comprueba si varias paredes opacas cubren toda su proyección. Se dejan márgenes para ambos ojos y se conserva el dibujo si queda una abertura.

El filtro temporal evita leer el cuadro anterior cuando su peso es cero por el desplazamiento. Conserva el realce en reposo y el valor de profundidad. WebGL puede descartar el color anterior del destino auxiliar antes de sobrescribirlo. Se mantienen los dos historiales y la superficie de presentación del navegador.

Para separar esta ronda de otros cambios simultáneos en la escena se congelaron los mismos módulos de origen para generar el control y la variante. La referencia anterior a esa copia ya tenía una cantidad distinta de geometría en el jardín. Los conteos suman el último dibujo del mundo de cada vista, sin espejos ni composición.

En Chromium con WebXR simulado, el control fue `index-NTZqqkhA.js` y la versión elegida `index-0ld7i9mg.js`. El ensayo usó cuatro cuadros por posición con `--fixed` y comparó los dos ojos del último cuadro.

| Prueba | Salida por ojo | Escala | Llamadas antes → después | Triángulos antes → después |
| --- | --- | ---: | ---: | ---: |
| 53 vistas multiview | 672 × 704 | 0,72 | 17.705 → 16.474 | 31.290.314 → 30.863.859 |
| 10 vistas en atlas | 672 × 704 | 1 | 11.806 → 10.870 | 21.932.040 → 21.190.546 |
| 5 en reposo con capa base | 840 × 880 | 1 | 3.213 → 2.942 | 5.842.656 → 5.547.554 |
| 4 posiciones al final de los giros, segunda vuelta | 1680 × 1760 | 0,72 | 3.616 → 3.360 | 7.045.056 → 6.694.706 |

Las 162 capturas XR coincidieron píxel por píxel, incluidas las dos vueltas de giros y cinco vistas con distintas fases de iluminación. En la vista plana, `tools/world-compare.mjs` con calidad alta a 960 × 540 y las vistas 1, 3, 8, 13, 32, 46, 47 y 48 no encontró diferencias en las 16 imágenes de día y de noche.

Se hicieron dos pasadas por versión, tomando 1.440 mediciones de selección en CPU por versión en las segundas vueltas. Se alternaron otras pruebas en esta PC, con carga variable y algunas ejecuciones simultáneas. Los tiempos tienen más ruido que los conteos. La variante que también verificaba la cobertura de rangos menores ahorraba nueve llamadas adicionales al sumar las cuatro poses y se descartó por su costo.

| Tiempo de selección en PC | Mediana (ms) | p95 (ms) | Máximo (ms) |
| --- | ---: | ---: | ---: |
| Control de esta ronda | 3,3 | 5,4 | 17,3 |
| Objetos, sectores y grupos de celdas, elegida | 3,5 | 6,0 | 21,4 |
| Con rangos menores, descartada | 3,8 | 6,5 | 28,9 |

La versión elegida reduce el trabajo enviado y cuesta más CPU en esta medición. En el contrafrente la mediana pasó de 3,4 a 3,8 ms y el p95 de 4,7 a 7,1 ms. En los sillones la mediana se mantuvo en 3,7 ms y el p95 bajó de 7,1 a 6,3 ms. Falta comprobar si el ahorro de envío y GPU compensa en el visor. Estas cifras no miden el tiempo del cuadro completo ni permiten confirmar los 72 FPS.

## Comparación física del 31 de diciembre de 2026

La versión previa al cambio, `index-BKul0plH.js`, entregó 25,32 FPS en 119,816 s con 3.034 intervalos. La actual, `index-vahgoO0N.js`, quedó un 1,8 % por debajo. En ambas se confirmó multiview, 72 Hz y 1209 × 1267 por ojo como resolución interna mínima y final en las seis posiciones. La sesión se mantuvo visible y no se registraron errores de WebGL. Se activó el espejo en la última posición.

Las columnas de tiempo están en milisegundos y corresponden a la versión actual. La GPU muestra la mediana de 19 lecturas por vista.

| Vista | FPS previos | FPS actuales | Cambio | p95 | p99 | CPU | Selección | Envío del mundo | GPU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Sala | 28,10 | 28,88 | +2,8 % | 39,0 | 48,2 | 25,1 | 10,1 | 11,9 | 97 % |
| Jardín | 26,34 | 26,79 | +1,7 % | 42,7 | 44,9 | 19,2 | 6,2 | 9,0 | 98 % |
| Sillones del jardín | 17,89 | 16,98 | −5,1 % | 63,7 | 69,8 | 47,2 | 21,9 | 22,5 | 88 % |
| Contrafrente | 19,54 | 18,44 | −5,6 % | 58,7 | 61,4 | 43,7 | 19,7 | 21,2 | 86 % |
| Fachada | 25,18 | 23,42 | −7,0 % | 46,7 | 49,3 | 33,7 | 14,9 | 16,3 | 86 % |
| Espejo | 34,87 | 34,68 | −0,5 % | 32,8 | 35,4 | 20,5 | 2,5 | 2,9 | 83 % |

Con el mismo peso para las seis escenas, los triángulos del mundo bajaron de 1.495.033 a 1.327.354 por cuadro y las llamadas de 708 a 678. La utilización mediana de GPU pasó del 95 % al 87 % en 114 lecturas por versión. El promedio de las medianas de selección en CPU pasó de 10,87 a 12,55 ms. En la fachada subió de 10,2 a 14,9 ms aunque los triángulos bajaron de 1.886.356 a 1.474.110.

En la próxima prueba física conviene comparar el tiempo total y separar la selección de objetos del envío del mundo. En sala y jardín la GPU estuvo cerca de saturarse. Desde los sillones, tanto la selección como el envío del mundo superaron por separado el presupuesto completo de 13,89 ms.

## Método

Se usaron unas Meta Quest 3 físicas por USB, Oculus Browser 158.0.0.61.14 y Chromium 158.0.8127.107 con WebXR. Se sirvieron las dos compilaciones estáticas locales, en solitario, sin capturas ni grabación durante los intervalos medidos. El visor estaba apoyado y se mantuvo activo temporalmente con el sensor de presencia simulado. El seguimiento, la GPU y la entrega de cuadros corresponden al visor real. La cámara siguió un vaivén programado. Queda pendiente evaluar la comodidad y la calidad percibida al caminar.

Se midieron 20 segundos por vista después de la carga y la estabilización inicial de cada posición. Se descartó la primera pasada incompleta porque faltaba el dato que identifica la toma sentada. El recorrido corregido ubica al jugador sobre el sendero y conserva la posición de cámara de la toma original. Para repetirlo en una pestaña de medición preparada según la [guía del visor](quest-3-90hz.md), usá una etiqueta nueva.

```powershell
node tools/quest-measure.mjs prueba72 sala,jardin,sillones,contrafrente,fachada,espejo 20 none xrHz=72
```

En la compilación anterior, que solicita 90 Hz e ignora el parámetro, la herramienta de prueba solicitó 72 Hz en la sesión mediante WebXR antes del tramo útil. Se verificó la frecuencia negociada. Se midió primero la versión actual y después la anterior, una pasada completa de cada una. El estado térmico de Android fue 0 al terminar ambas. El orden y la temperatura pueden influir en diferencias chicas. Para cuantificarlas con más precisión se necesitan repeticiones alternando el orden.

El promedio divide los intervalos totales por la suma de sus duraciones. Los percentiles miden los intervalos entre finales de dibujo de la aplicación. Las medianas de CPU provienen de la ventana móvil de hasta 360 cuadros del juego e incluyen posibles esperas del controlador. La selección abarca el descarte y la preparación de lotes. El envío del mundo excluye reflejos y composición. Las lecturas de GPU provienen de VrApi para el proceso del navegador y se seleccionaron por hora del visor, solo dentro de cada intervalo. Los tiempos de CPU y GPU se pueden superponer.
