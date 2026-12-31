# Quest 3 · Qué está medido y qué probar después

Este diagnóstico corresponde a la versión anterior a la segunda ronda. Consultá la [implementación y las mediciones actualizadas](quest-3-ronda-2-implementacion.md).

[Volver al registro de feedback](quest-3-ronda-2.md) · [Resultados por vista en CSV](quest-3-ronda-2-mediciones.csv)

**Decisión recomendada.** Separar los movimientos de cabeza y pies, y probar una versión simplificada de la geometría reflejada. Son dos problemas reproducibles por vías independientes. Conservar el detalle de la mano, las superficies cercanas y las letras. Usar el tiempo que se consiga recuperar para suavizar bordes y estabilizar la imagen hasta 20 m.

**Alcance.** Código local sobre `45cf1d6` con los cambios de la primera ronda sin confirmar. Entorno Windows, Three.js y un navegador de prueba. Al revisar, ADB marcó las Quest como desconectadas y la conexión agotó el tiempo de espera. No se obtuvieron FPS, temperatura, latencia ni una valoración visual nueva del visor físico. Los números siguientes describen trayectorias sintéticas y lo que Three.js manda a dibujar.

## 1. Por qué parece que se mueve la casa

En [tracking](../src/xr/tracking.js), `move` pasa los centímetros recorridos en horizontal por el visor a [Walker.travel](../src/walk.js). Al inclinarse ante un lavabo, la colisión del jugador puede impedir parte del avance. Cuando la cabeza vuelve atrás, el desplazamiento inverso sí cabe. `track` recompone el origen desde esa posición corregida. Esto explica que el usuario termine más atrás aun con el visor en el punto de partida.

**Ensayo.** Sin palancas, con orientación constante y sin muebles móviles. Usamos los mapas de paso, altura y visibilidad reales. La cabeza baja de 1,56 a 1,01 m en 36 pasos a 72 Hz simulados y vuelve en otros 36. Repetimos sin avance y con una inclinación de 25 cm hacia el objeto.

| Lugar | Deriva final solo al bajar | Deriva final con inclinación |
| --- | ---: | ---: |
| WC de cortesía | 0 cm | 11,8 cm |
| Lavatorio de cortesía | 0 cm | 21,5 cm |
| Lavatorio de arriba | 0 cm | 20,1 cm |
| WC del fondo | 0 cm | 22,2 cm |
| Pileta de cocina | 0 cm | 12,5 cm |

**Cambio propuesto.** Mantener en el espacio de seguimiento la pose física completa del visor. Separar un ancla de locomoción que se mueve con palanca, giro, teletransporte y marcha física, de un desplazamiento de cabeza para inclinarse. Aplicar la colisión del cuerpo a la marcha. Dejar que la cabeza se asome sobre superficies bajas. Ante una pared de altura completa, atenuar la imagen de forma local al aproximarse al plano y recuperar exactamente el origen al retirarse. Mantener independientes la detección de contacto de manos, el alcance y la posición de la cámara.

**Criterio.** Repetir diez ciclos desde cada lado tanto sentado como de pie. Exigir ≤1 cm de deriva al volver, también tras varios ciclos, sin acceso visual a través de paredes ni movimiento artificial de la cámara al accionar un grifo. Medir aparte agacharse con el botón y agacharse físicamente para evitar una doble corrección.

### Oficina

[Doors.step](../src/doors.js) comprueba si el cuerpo o una silla ocupan el arco de la hoja antes de avanzar. Con la puerta cerrada probamos 195 posiciones por lado, a 20–76 cm de la manija y hasta 30 cm a cada lado. Se usó un agarre ideal centrado y se pidió apertura completa con el jugador inmóvil.

| Desde | Posiciones transitables | Agarre válido | Barrido interrumpido |
| --- | ---: | ---: | ---: |
| Pasillo | 169 | 169 | 0 |
| Oficina | 185 | 185 | 140 |

El arco interfiere con el cuerpo desde adentro. El ensayo aísla ese caso y no estima cuántas personas fallan al apuntar. Primero probar que se pueda retroceder conservando el agarre y retomar la apertura sin saltos. Al empujar con el cuerpo, transmitir solo el movimiento tangencial que abre espacio. Conservar el bloqueo cuando la hoja va a atravesar al jugador.

## 2. Cuánto se dibuja en cada ambiente

[El ensayo de dibujo](../tools/xr-render-audit.mjs) usa el mismo simulador de dos ojos que [la prueba WebXR](../tools/webxr.mjs). Compila en `work/xr-render-audit`, con un servidor aislado en la PC y peticiones externas bloqueadas en la página. Fija la escala a 0,96 para mantener **959 × 1.056 píxeles internos por ojo** durante la comparación. Esa resolución viene del simulador. Desactiva la decisión automática de detalle únicamente en esa compilación de ensayo.

- **A** usa los rangos de geometría normales de la vista XR.
- **B** selecciona a la misma resolución los rangos simplificados ya disponibles para la vista principal. En el juego el cambio se activa al caer la escala por debajo de 0,94.
- **C** repite B ante el espejo y además usa los rangos simplificados disponibles para sus dos vistas. Restaura los índices de dibujo al terminar cada ojo. Es una prueba de coste, sin selección fina de qué merece conservar detalle.

Se toman al menos once cuadros por condición y se informa la mediana de los últimos siete. Las llamadas y triángulos suman ambos ojos, los reflejos activos, la composición y la interfaz dibujada por Three. Excluyen el trabajo interno del compositor del visor. La última columna es la reducción de triángulos de A a B.

| Encuadre | Llamadas A | Llamadas B | Triángulos A | Triángulos B | Reducción |
| --- | ---: | ---: | ---: | ---: | ---: |
| Jardín hacia escenario | 1.036 | 1.022 | 2.877.760 | 1.570.262 | 45,4 % |
| Parrilla | 924 | 844 | 3.319.680 | 2.057.630 | 38,0 % |
| Muro | 438 | 398 | 1.260.294 | 588.604 | 53,3 % |
| Mesa de billar | 828 | 774 | 2.546.098 | 2.013.848 | 20,9 % |
| Postnet | 1.444 | 1.272 | 5.051.910 | 2.148.972 | 57,5 % |
| Cocina | 906 | 812 | 2.942.454 | 1.510.634 | 48,7 % |
| Pileta | 1.050 | 856 | 4.368.960 | 1.877.186 | 57,0 % |
| Espejo | 643 | 631 | 5.314.310 | 5.268.728 | 0,9 % |
| Espalda al espejo | 698 | 580 | 1.909.328 | 1.032.944 | 45,9 % |
| Calle | 240 | 240 | 464.042 | 449.994 | 3,0 % |

### El espejo merece su propia optimización

En el espejo del baño de servicio, [mirrors.js](../src/mirrors.js) recorta por el campo de visión de cada reflexión antes de que [renderer.js](../src/renderer.js) elija el detalle de la vista principal. Por eso el modo B ahorra tan poco en este caso.

| Pase | B | C |
| --- | ---: | ---: |
| Reflejo izquierdo, último cuadro | 2.578.618 | 773.822 |
| Reflejo derecho, último cuadro | 2.427.480 | 648.578 |
| Mundo principal, ambos ojos | 262.626 | 262.626 |
| Composición e interfaz, ambos ojos | 4 | 4 |
| Total de triángulos por cuadro | **5.268.728** | **1.685.030** |
| Llamadas por cuadro | 631 | 631 |

C reduce **68,0 %** de los triángulos totales frente a B en esta toma, con las mismas llamadas. El espejo sigue usando dos cámaras y los mismos tamaños de destino. El ahorro en milisegundos depende de la GPU y la carga de CPU. La imagen reflejada todavía necesita comparación visual en movimiento.

**Primera variante para el juego.** Calcular el error visual de la geometría según los píxeles que ocupa en el espejo. Mantener rostro, manos, objetos sostenidos y bordes cercanos. Simplificar el fondo, omitir sectores tapados desde la cámara reflejada y restaurar el estado antes del siguiente pase. Evitar crear mapas y arreglos por ojo en producción como hace el prototipo. Probar los cinco espejos con puertas y avatares en movimiento, sin volver a un reflejo plano.

### Qué conviene revisar en la casa

- El postnet supera cinco millones de triángulos con A y sigue por encima de 1.200 llamadas con B. Los totales son del **encuadre completo**, no del aparato. Identificar qué habitaciones y objetos del patio entran en ese encuadre. Revisar ventanas, [sectores y portales](../src/scene-visibility.js) y geometría con límites demasiado amplios antes de agrupar más.
- En la cocina, B reduce 48,7 % de geometría. En la mesa de pool aparecen árboles en los envíos de dibujo. Confirmar su visibilidad con puertas abiertas y cerradas antes de excluirlos. Etiquetar las mallas sin nombre para saber qué se está pagando. Mantener las aberturas requeridas por las ventanas altas.
- El [agrupador](../src/draw-batches.js) ya une superficies compatibles. Separar objetos móviles de bloques estáticos por habitación. Reutilizar geometría de elementos repetidos mediante instancias donde material, luz y visibilidad sean equivalentes. Evitar unir toda la casa en una malla que siempre se dibuje.
- Proteger menús, mano, pantalla, control agarrado y taco aunque se reduzca la geometría del fondo. Actualizar mecanismos inactivos por cambios de estado y animaciones lejanas a menor frecuencia. Conservar seguimiento de cabeza, dedos, contacto y liberación en cada cuadro. Mantener el paso físico de simulación independiente de la frecuencia de presentación.

## 3. Cómo medir fluidez en las Quest

Empezar por la frecuencia real de la sesión. A 72 Hz hay **13,89 ms por cuadro** y a 90 Hz hay **11,11 ms**. Para la primera prueba propongo 72 Hz si está disponible. Mantener la misma versión del navegador, la misma iluminación de escena y el mismo número de personas. Tras calentar el visor, hacer tres recorridos iguales y una sesión continua de 15 minutos para detectar una caída sostenida.

1. Instrumentar [draw](../src/main.js) antes del retorno de la rama XR. El contador habitual de `?fps=1` queda después de ese retorno y `window.crypta.tris` toma solo el pase principal. Guardar intervalos de cuadros XR, escala, píxeles por ojo, tiempo de simulación, selección de geometría, reflejos y envío de dibujo. El tiempo de JavaScript mide la preparación y el envío, y la GPU puede seguir trabajando después.
2. Registrar medianas y percentiles 95 y 99 por sala. Cruzarlos con los cuadros nuevos de la aplicación, los perdidos, la carga de CPU y GPU y el estado térmico que exponga el visor. Seguir el [procedimiento de diagnóstico de Meta para WebXR](https://developers.meta.com/vr/documentation/web/webxr-perf-workflow/) con OVR Metrics Tool. Separar los cuadros creados por el compositor de los dibujados por el juego.
3. Probar un cambio por vez. Si omitir el dibujo aún deja pausas, perfilar simulación, memoria y ejecución de scripts. Si bajar únicamente píxeles ayuda, revisar sombreado, reflejos y transparencias. Si ayuda B o C a resolución fija, priorizar geometría. Si pesa el envío de muchas llamadas, probar agrupación y visibilidad por sala. Repetir con el visor caliente.

**Control de resolución.** [El renderizado estéreo](../src/renderer.js) limita el área de base a 3,25 millones de píxeles por ojo. Arranca a escala 0,96 y varía entre 0,78 y 1. El extremo inferior conserva alrededor del 61 % del área de base. Los umbrales fijos de 30, 48, 51 y 59 FPS se evalúan cada 0,9 s. A 50 FPS el sistema puede permanecer sin corregir aunque la sesión pida 72. Probar un control relativo al presupuesto real, con margen y recuperación gradual. Separar la elección de geometría de la escala y reducir primero el coste de los elementos lejanos con poco impacto visual.

## 4. Nitidez, interiores y distancia de 20 metros

- **Prueba visual.** A 5, 10, 15 y 20 m comparar con PC en Alta desde el mismo lugar. Identificar de antemano tres detalles visibles en esa referencia, por ejemplo letras grandes, huecos de una baranda y contorno de un mueble. Anotar su tamaño. Exigir que puedan distinguirse en ambos ojos, en reposo y al girar despacio. Cruzar 18–22 m caminando para detectar saltos. Hay cambios concretos a 18 m en [vehículos](../src/scene-visibility.js) y [césped](../src/villa-1365-garden.js). No hay un corte global ahí. La paridad con PC queda por comprobar en cada escena.
- **Bordes.** La [capa XR](../src/xr/session.js) pide escala 1 y, si está disponible, foveación fija de 0,28. El mundo pasa primero por una textura estéreo sin multisampling. Medir ese paso por separado. Comparar menor realce en [detailXR](../src/finish.glsl), suavizado FXAA limitado a cada ojo y MSAA de 2 o 4 muestras en el destino intermedio. Consultar [muestras admitidas por formato en WebGL 2](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/getInternalformatParameter) para color y profundidad, verificar la resolución de ambos buffers y conservar una ruta compatible. Aislar los brillos inestables y las caras superpuestas por separado.
- **Texturas.** [La carga de la casa](../src/house.js) ya intenta mejorar a 2.048 píxeles tres mapas de color de madera, hormigón y ladrillo en el visor. Revisar normales, niveles de detalle de textura y filtrado en pisos oblicuos. Comparar KTX2/Basis con niveles mip en materiales prioritarios, registrando memoria, tiempo de carga y defectos visibles. Seguir las [prácticas de Meta para WebXR](https://developers.meta.com/vr/documentation/web/webxr-perf-bp/) y conservar el orden de superficies opacas de cerca a lejos donde ayude.

## 5. Cuándo probar técnicas más costosas

**Multiview.** Si domina el envío de dibujo, comprobar disponibilidad de `OCULUS_multiview` u `OVR_multiview2`. Usar `ArrayCamera` por sí solo no activa estas extensiones. Un prototipo requiere capas de textura por ojo, matrices y sombreadores adaptados, y conservar la ruta actual si falla. Medir tiempo de CPU y revisar reflejos y postprocesado. [Meta documenta Multiview como experimental](https://developers.meta.com/vr/documentation/web/web-multiview/).

**Fotogramas sintéticos.** Repetir la misma imagen no actualiza las manos. [Space Warp para WebXR](https://developers.meta.com/vr/documentation/web/webxr-space-warp/) extrapola cuadros mediante profundidad y vectores de movimiento. Meta lo documenta como experimental, con activación especial en el navegador y posible aumento de latencia de los mandos. La ruta actual solicita profundidad al crear la capa, pero solo conecta el color al componer y carece de vectores. Probarlo de forma opcional tras medir la ruta nativa. Validar oclusiones, giro rápido, taco, vidrio, humo y líquido. Descartarlo si empeora el contacto, crea dobles contornos o el navegador carece de soporte.

## Reproducción

Desde `CryptaWeb`, con las dependencias del proyecto instaladas y el navegador de prueba disponible, ejecutar en PowerShell lo siguiente.

```powershell
node tools/xr-reach-audit.mjs
node tools/xr-render-audit.mjs
node --test tools/xr-physics.mjs tools/interaction-core.mjs tools/interaction-priorities.mjs
```

[El ensayo de alcance](../tools/xr-reach-audit.mjs) imprime las trayectorias y el barrido de puerta. El de renderizado imprime resultados por vista para contrastarlos con el CSV de esta ronda. Las 28 pruebas existentes de física e interacción pasaron en la versión analizada. Los cambios propuestos todavía requieren sus propias pruebas.
