# La Crypta · Prueba en Quest 3 físicas

31 de diciembre de 2026 · [Guía de los 39 cambios](quest-3-ronda-2-implementacion.md) · [Mediciones del recorrido en CSV](quest-3-ronda-2-visor.csv)

## Recorrido sostenido con mandos físicos

**La aplicación entregó 16,49 FPS en 116,38 segundos útiles** con la versión `index-HgPpeJW5.js`. El contador avanzó 1919 cuadros. El proceso de Oculus Browser en VrApi registró 16,97 FPS de media en las 116 lecturas coincidentes. La frecuencia del visor fue de 90 Hz durante todo el intervalo. Los 44 FPS vistos al principio duraron solo unos segundos en una vista de aproximadamente 600 000 triángulos.

La GPU marcó una mediana del **98 % de uso** y al menos un 95 % en 113 de 116 lecturas de VrApi. Se midió el proceso del navegador, excluyendo el menú de Meta. La resolución interna se mantuvo en 1411 × 1478 por ojo, al mínimo adaptativo del 84 %. El juego siguió por encima del presupuesto de CPU de 11,11 ms incluso en vistas relativamente livianas. En un tramo de carga alta la mediana de CPU de los últimos 360 cuadros llegó a 29,7 ms, incluidos 18,3 ms en el envío de la escena y 6,4 ms en la selección de geometría.

| Triángulos en ambos extremos del intervalo | Duración útil | FPS del juego | Mediana de llamadas de dibujo |
| --- | ---: | ---: | ---: |
| Menos de 2 millones | 23,25 s | 19,83 | 654 |
| De 2 a menos de 3 millones | 61,72 s | 15,72 | 1310 |
| Al menos 3 millones | 12,34 s | 15,24 | 1456 |

Las transiciones entre rangos solo se incluyen en la media global. Las vistas cambiaron con los movimientos de la persona. Las asociaciones de la tabla no permiten aislar el costo de cada objeto. Durante una inspección puntual desde el exterior se enviaron al dibujo incluso sillones del estudio y la biblioteca. Conviene comprobar su visibilidad efectiva tras las paredes, revisar el descarte por habitación y agrupar materiales antes de reducir otra vez la resolución. El espejo estuvo inactivo durante el tramo medido.

### Cómo se obtuvo el CSV

Se excluyeron los diez segundos iniciales y el intervalo de una inspección de mallas. Se tomaron diferencias de cuadros y tiempo monotónico en 104 intervalos visibles consecutivos de hasta 2,2 s cada uno, sin contabilizar pausas. No se detectaron suspensiones ni pérdida de WebGL durante el recorrido. Los tiempos de CPU son percentiles móviles del juego. Los recuentos de dibujo corresponden al final del intervalo. Las columnas de VrApi agrupan las lecturas del proceso por su marca de tiempo y quedan vacías si no hubo lectura en ese intervalo. Las lecturas nativas de utilización de GPU complementan el temporizador WebGL ausente.

### Controles y fallo del pool

- Se detectaron 69 objetos con coordenadas válidas, 34 hojas de puerta y entradas de ambos mandos. El lateral derecho tomó un paquete de café y el estado de la mano volvió a libre. También hubo intentos sin objetivo y una pérdida de seguimiento. Con una herramienta ya tomada, el lateral izquierdo devolvió mano ocupada. El código solo intenta transferir objetos con cuerpo físico. Falta comprobar el traspaso de un objeto común con ambos mandos.
- La sesión se cerró con `S.intersectsRay is not a function`. Se reprodujo el mismo fallo en el código de detección del paño del pool. Una pulsación lateral que no alcanzaba el taco podía ejecutar `cloth.intersectsRay(pick)`. Se corrigió por `pick.intersectsBox(cloth)` y se agregó una regresión con la mesa desplazada. El caso falló antes del cambio y pasaron las 31 pruebas de física y XR después.
- Se cargó `index-ClGbxd_R.js` en las Quest desde el puerto 5199. Una prueba aislada de la función corregida en el navegador físico, con direcciones generadas, acertó 50 de 50 veces sobre el paño y descartó 50 de 50 fuera de él. El gatillo sin asistencia sobre el paño no produjo falsos positivos. Las pruebas de navegador de escritorio con WebXR simulado también pasaron para la cámara, la carne, Ideas y el menú de rendimiento.

### Repetición con el visor puesto

La sesión corregida recibió el lateral derecho en la zona del pool y registró una herramienta en el cuadro 166. La entrada del otro mando se clasificó como mano ocupada. No se registró un tiro ni se identificó la herramienta por nombre. El juego siguió en VR. Se detectaron dos agarres de la puerta del comedor y dos de la cocina, ambas abiertas al final. También se registraron el agarre y la suelta del mate y del bidón.

Las 52 muestras de la repetición estuvieron visibles durante 57,15 segundos, con 1163 cuadros nuevos. El recorrido fue distinto al anterior y la corrección del pool no modificó el motor gráfico. En la última comprobación la sesión seguía activa en el cuadro 1806. Los 69 objetos mantenían coordenadas válidas, sin pérdida de contexto WebGL ni errores HTTP registrados. No se observó un evento de traspaso entre manos.

## Antecedente de la primera prueba

El navegador del visor cargó la versión local por ADB Wi-Fi en [127.0.0.1:5199](http://127.0.0.1:5199/?xrGPU=1). Se verificaron el contexto seguro, WebGL 2 en Adreno 740, el ingreso a WebXR con el botón del juego y el avance del contador de cuadros en modo inmersivo. El navegador reportó Oculus Browser 158. No hubo errores HTTP detectados en los recursos registrados ni pérdida del contexto WebGL durante la muestra.

## Arranque en la habitación inicial

La sesión solicitó imágenes a **90 Hz**. La aplicación entregó **unos 12 FPS al inicio**. La captura fue breve y terminó en reposo. Este resultado incluye la preparación de la escena y no permite estimar el rendimiento sostenido. Las cifras proceden del juego en el visor, sin sustituir el entorno WebXR ni emular los mandos.

| Muestra | Contador del juego | FPS de la aplicación | Escala | Píxeles por ojo | Llamadas de la escena | Triángulos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Primera lectura en VR | 24 | 8 | 99 % | 1663 × 1742 | 1280 | 3 024 056 |
| Segunda lectura en VR | 44 | 11 | 89 % | 1495 × 1566 | 1276 | 3 009 602 |
| Último estado conservado al suspender | 56 | 12 | 84 % | 1411 × 1478 | 1274 | 3 009 602 |

El contador ya marcaba 11 antes de entrar. Entre las dos lecturas visibles avanzó 20 cuadros en 1,611 segundos, unos 12,4 FPS en ese tramo. Cada lectura de FPS de la tabla resume los intervalos acumulados. Las lecturas repetidas en pausa se excluyeron. La vista estuvo en la posición aproximada (1,23 · 10,43 · 4,96), sin reflejo activo ni MSAA.

| Medición al suspender | Mediana | Percentil 95 |
| --- | ---: | ---: |
| Intervalo entre cuadros | 80,74 ms | 100,19 ms |
| Trabajo de CPU medido por el juego | 32,4 ms | 40,4 ms |
| Envío de la escena a WebGL | 19,3 ms | 22,8 ms |
| Selección y preparación de geometría | 7,0 ms | 9,6 ms |
| Seguimiento y entrada | 4,3 ms | 6,5 ms |
| Simulación | 0,7 ms | 2,6 ms |

Las últimas cuatro filas están incluidas en el tiempo de CPU. El envío de WebGL puede incluir esperas del controlador. El navegador no expuso `EXT_disjoint_timer_query_webgl2`, por lo que la duración de GPU quedó sin medir. Se excluyeron los FPS del menú del sistema.

## Diagnóstico y alcance

Para alimentar 90 Hz se dispone de 11,11 ms por cuadro. Durante el arranque, solo el envío de la escena ya superaba ese presupuesto. La adaptación redujo los píxeles por ojo alrededor del 28 %, mientras la cantidad de triángulos bajó menos del 1 %. Antes de sacrificar más nitidez, conviene repetir el ensayo en caliente y perfilar qué superficies y objetos se dibujan desde el interior. La diferencia entre el intervalo y el tiempo de CPU requiere una medición independiente de GPU y del compositor.

Después de la suspensión el contador permaneció en 56 con WebXR sin visibilidad. Se cerró esa sesión de prueba. Tras reiniciarse el visor se restablecieron el enlace Wi-Fi y el puerto 5199. Desde el propio visor se descargaron el HTML y sus siete archivos principales. Las ocho respuestas dieron HTTP 200 y coincidieron byte por byte con el contenido local de `work/quest-release`.

El recorrido posterior permitió medir la cadencia sostenida y parte de las interacciones. Quedan por evaluar la recuperación automática de foco al volver del reposo, la nitidez a 20 m y el costo del espejo activo.
