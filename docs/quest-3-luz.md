# Iluminación y geometría de La Crypta en Quest 3

**El promedio del recorrido de seis escenas subió de 22,70 a 25,70 FPS (+13,2 %).** El visor negoció 90 Hz. La aplicación aún necesita 38,91 ms por cuadro en promedio, frente al presupuesto de 11,11 ms para entregar 90 FPS. El mayor avance se vio en el pool (+39,6 %) y en la sala (+30,8 %). El jardín sigue en torno a los 21 FPS.

La base `index-BTEl3sFB.js` registró 683 intervalos en 30,087 s y la versión `index-BeqKlbSr.js` registró 782 en 30,429 s. El promedio de triángulos enviados por cuadro para la escena principal pasó de 966 677 a 916 510 (−5,2 %), dando igual peso a cada escena. El número medio de llamadas de dibujo pasó de 436,5 a 434,2. El recuento multivista excluye reflejos y composición final.

El registro nativo de VrApi durante la prueba con capturas dio una mediana de 96 % de uso de GPU en 54 muestras, incluidas las transiciones. La GPU es el principal límite observado. La preparación en CPU también supera los 11,11 ms en varias vistas. Para llegar a 90 FPS hay que recortar más del 71 % del tiempo actual por cuadro. La resolución y el conteo de cuadros se mantienen como criterios de control.

Se midieron cinco segundos por escena. La repetición de diez segundos por escena no terminó por pérdidas de seguimiento y fallos al iniciar otra sesión WebXR. Falta confirmar el rendimiento sostenido.

| Escena | FPS antes | FPS ahora | p95 (ms) | Triángulos antes | Triángulos ahora |
|---|---:|---:|---:|---:|---:|
| Sala | 19,59 | 25,63 | 46,4 | 1 392 230 | 1 315 201 |
| Cocina | 20,96 | 24,06 | 47,9 | 858 810 | 825 837 |
| Jardín | 20,77 | 21,07 | 53,8 | 956 686 | 942 978 |
| Posnet | 21,70 | 22,42 | 50,7 | 1 045 170 | 1 000 503 |
| Pool | 17,73 | 24,75 | 45,2 | 1 385 108 | 1 260 703 |
| Espejo | 35,30 | 36,23 | 30,9 | 162 060 | 153 840 |

## Qué cambió

- La casa ya tenía una textura de iluminación indirecta. Al cargarla en Quest, se copian 5 175 841 muestras RGB de esa textura a campos libres de los vértices. El formato sigue ocupando 20 bytes por vértice. Se conservan las coordenadas del atlas y la lectura original para las superficies que la necesitan. Esta preparación se repite al cargar la casa y no modifica el archivo de geometría.
- Se precalculan los desplazamientos de las 16 muestras de sombra de la ventana. Se conserva su distribución y el radio en función de la profundidad. La ruta estéreo diurna deja fuera el código nocturno y vuelve al programa completo cuando cambia la luz. La sala y la cocina omiten ajustes de iluminación de otras habitaciones. Se evita el cálculo especular solar cuando su contribución es cero.
- Se organizan las celdas de medio metro en grupos de aproximadamente 2 × 2 × 3 m. Las paredes y losas largas se separan de los detalles que comparten una esquina. Se conserva el orden de los triángulos y se comprueba la visibilidad del grupo con sus límites completos. Las pruebas incluyen ocultación, retorno a la vista y cambio entre el índice filtrado y el completo.
- La primera variante con iluminación en los vértices, programa diurno y agrupamiento espacial dio 22,90 FPS. La variante con el filtro de sombras precalculado, los ajustes de la sala y la separación de paredes llegó a 25,31 FPS. El resultado final incluye la cocina y el cálculo condicional del brillo. Las diferencias entre variantes son observaciones del conjunto de cambios.

## Control visual y alcance

La resolución interna informada fue de 1411 × 1478 por ojo en las seis escenas. La salida capturada fue de 1680 × 1760 por ojo. Se mantuvieron los ajustes de resolución adaptativa, texturas, sombras, reflejos y nitidez. Se contaron imágenes estéreo nuevas de la aplicación, sin interpolación ni duplicación.

Se compararon 12 pares de capturas JPEG del juego, una por ojo y escena. En los dos ojos de la sala y el izquierdo de cocina, menos del 0,01 % de los píxeles difirió más de 16 niveles en algún canal RGB. La mayor diferencia estuvo en el ojo derecho del jardín, con 4,49 %. Hay movimiento en el follaje y una franja ocasional en el ojo derecho que ya aparecía en la versión anterior. Sigue pendiente aislar su origen. Las capturas no demuestran equivalencia perceptual en movimiento.

Se usó el navegador de las Quest 3 físicas por WebXR con la presencia simulada temporalmente, sin una persona usando el visor. El recorrido en solitario automatiza la posición y el giro de cámara. Se esperó a que se recuperara el seguimiento antes de medir. Se excluyeron las transiciones, las capturas y los intentos sin sesión visible. El promedio es el total de intervalos dividido por el tiempo medido. El p95 es el tiempo dentro del que terminó el 95 % de los intervalos de cada escena.

[Datos por escena](quest-3-luz.csv) · [Procedimiento y línea de base](quest-3-90hz.md#repetir-el-recorrido)
