# La Crypta en Quest 3 a 90 Hz

**Se alcanzaron 22,70 FPS frente a los 18,20 FPS iniciales, una mejora del 24,7 %.** Al duplicar la duración de cada escena y omitir las capturas, el resultado fue de 22,82 FPS. Las tres sesiones negociaron 90 Hz. El juego sigue lejos de producir 90 imágenes estéreo nuevas por segundo.

## Prueba en el visor físico

Las mismas seis posiciones se recorrieron en el navegador de las Quest 3 por WebXR, en solitario, con el visor apoyado y la detección de uso simulada temporalmente. Se mantuvo el seguimiento del visor y se automatizó el recorrido de la cámara. No hubo una persona evaluando la comodidad o la nitidez durante estas mediciones.

| Escena | FPS iniciales | FPS finales | Mejora | FPS sin capturas | p95 en ms, antes → después | Llamadas, antes → después |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sala | 14,91 | 19,59 | +31,4 % | 20,27 | 73,2 → 65,4 | 1287 → 525 |
| Cocina | 15,71 | 20,96 | +33,4 % | 20,94 | 70,1 → 53,2 | 999 → 438 |
| Jardín | 17,84 | 20,77 | +16,4 % | 20,43 | 62,8 → 52,6 | 1058 → 516 |
| Posnet | 16,43 | 21,70 | +32,1 % | 21,47 | 66,7 → 52,1 | 1320 → 575 |
| Pool | 14,36 | 17,73 | +23,5 % | 17,84 | 75,0 → 62,2 | 1110 → 457 |
| Espejo | 29,87 | 35,30 | +18,2 % | 35,88 | 41,3 → 32,0 | 280 → 108 |

- La base `index-ClGbxd_R.js` registró 550 intervalos en 30,213 s. La versión `index-BTEl3sFB.js` registró 683 intervalos en 30,087 s y, en la repetición, 1373 en 60,170 s. Los promedios globales se calculan dividiendo los intervalos totales por los segundos medidos.
- El p95 indica el intervalo que abarcó al 95 % de los cuadros. Para sostener 90 FPS, el presupuesto es de 11,11 ms. La prueba sin capturas promedió 43,82 ms. En el pool, incluso la mediana quedó en 55,5 ms.
- Las llamadas de dibujo de la escena principal bajaron de 1009 a 436,5 por cuadro en promedio, con el mismo peso por escena. Se excluyen reflejos, composición final y paneles. Una llamada multivista trabaja sobre los dos ojos. La reducción del 56,7 % en llamadas mide trabajo de envío y no equivale al ahorro de píxeles ni de triángulos procesados por la GPU.
- El registro nativo de VrApi de la segunda sesión optimizada indicó un uso mediano de GPU del 97 % en 75 muestras, incluidas las transiciones. El estado térmico de Android al cierre fue 0. El principal límite observado fue el tiempo de GPU, con costos importantes de geometría y sombreado de superficies. La preparación en CPU también supera el presupuesto en varias vistas.
- Las 18 mediciones terminaron con la sesión visible y sin error WebGL al consultar el contexto. [Descargar los datos por escena](quest-3-90hz.csv).

## Cambios y calidad

El renderizador usa `OVR_multiview2` y un bloque compartido de matrices para dibujar ambas vistas en una sola pasada cuando es compatible. Mantiene una proyección por ojo, superficies HDR y profundidad independientes y reflejos estéreo. La ruta de dos pasadas sigue disponible con `?xrMV=0`, cuando faltan las extensiones necesarias o al usar MSAA. La selección de geometría conserva los objetos visibles desde cualquiera de los ojos y filtra los objetos móviles ocultos solo durante el dibujo del mundo. Las pruebas de contacto de las manos ahora saltan grupos de caras alejados del rayo.

Se mantuvieron las texturas, el perfil de sombras, los ajustes de nitidez y el control de resolución adaptativa. En ambas versiones la imagen interna se estabilizó en **1411 × 1478 por ojo**, con escala 0,84, y la salida fue de 1680 × 1760 por ojo. Se mantuvo el valor de renderizado foveado solicitado de 0,28 en las capas que lo admiten. No se duplicaron cuadros.

Se compararon 12 pares de capturas del juego antes y después. En una prueba adicional con cámara fija, sobre la GPU del visor y fuera de la sesión inmersiva, se comparó el color sin compresión de la ruta multivista y la de dos pasadas de la versión final. De 5 913 600 píxeles por par de ojos, 1428 en la sala y 135 en la cocina difirieron en más de 12 niveles sobre 255 en algún canal RGB. La diferencia abarcó menos del 0,03 % de los píxeles de cada vista estéreo. Esta prueba aísla el modo de dibujo y no garantiza una percepción idéntica en movimiento.

En algunas tomas del ojo derecho se observa una franja fina en la cocina, presente también en la versión inicial. No se reprodujo en dos comprobaciones posteriores. Queda pendiente identificar su origen y verificarla con los mandos y el visor puestos.

## Repetir el recorrido

1. Servir la compilación que se va a medir en el puerto 5199. Conectar las Quest por ADB y abrir [La Crypta](http://127.0.0.1:5199/) en el navegador del visor, en la pantalla de inicio en solitario. Verificar que el nombre del archivo de la aplicación que imprime el script corresponde a esa compilación.
2. Para la prueba desatendida se simuló temporalmente el sensor de proximidad con `com.oculus.vrpowermanager.prox_close` y se desactivó la automatización con `com.oculus.vrpowermanager.automation_disable` al terminar. Se conservaron los límites de seguridad. Ver las [opciones de prueba de Meta Quest Developer Hub](https://developers.meta.com/vr/documentation/unity/ts-mqdh-basic-usage/) y la [referencia de comandos ADB](https://github.com/AwA-VR/oculus-manager/blob/main/adb_commands.md). El script del recorrido no cambia la configuración de presencia.
3. Con Node 24 y ADB disponibles, ejecutar en PowerShell desde la raíz del proyecto. Usar un puerto local libre para depuración y reemplazar el identificador por el de la conexión del visor. El recorrido mueve la cámara automáticamente. Dejar el visor apoyado mientras corre.

```powershell
$visor = 'IP_DEL_VISOR:5555'
adb -s $visor reverse tcp:5199 tcp:5199
adb -s $visor forward --no-rebind tcp:52815 localabstract:chrome_devtools_remote
if ($LASTEXITCODE) { throw 'No se pudo abrir el puerto de depuración' }
try {
  node tools/quest-measure.mjs comparacion sala,cocina,jardin,postnet,pool,espejo 5 both keep
  if ($LASTEXITCODE) { throw 'Falló la primera pasada' }
  Start-Sleep -Seconds 3
  node tools/quest-measure.mjs repeticion sala,cocina,jardin,postnet,pool,espejo 10 none keep
  if ($LASTEXITCODE) { throw 'Falló la segunda pasada' }
} finally {
  adb -s $visor forward --remove tcp:52815
}
```

El [script de medición](../tools/quest-measure.mjs) agrega registros a `work/qperf-<etiqueta>.jsonl`. Usar etiquetas distintas en cada repetición. Con `both` guarda una imagen del juego por ojo antes de iniciar el intervalo medido. Con `keep` se usa la pestaña ya cargada. Para cambiar de compilación hay que recargarla previamente.

El script usa las poses y proyecciones reales de WebXR y desplaza la cámara lateralmente hasta 9 cm con un giro de hasta 0,34 radianes a cada lado. Excluye la carga, los cambios de escena y las capturas. Mide la diferencia entre marcas consecutivas de `performance.now()` al terminar el envío de cada par de ojos. El contador mide la cadencia de la aplicación y excluye imágenes reproyectadas por el compositor. Los tiempos de CPU de `report()` usan una ventana móvil de 360 cuadros, por lo que se excluyeron del CSV por escena.

## Trabajo para acercarse a 90 FPS

La repetición exige reducir el tiempo medio por cuadro en aproximadamente un 75 %. El siguiente experimento de mayor interés es separar en el material de la casa los cálculos estáticos de iluminación y acabado que se pueden precalcular, y conservar en tiempo real los reflejos, los objetos móviles y las luces que cambian. En paralelo conviene dividir los grandes grupos de geometría por habitación durante la exportación para evitar clasificar miles de piezas cada cuadro. Volver a medir primero el pool y la sala y comparar los dos ojos con las capturas de referencia, incluidas puertas abiertas, cambios de luz y reflejos.
