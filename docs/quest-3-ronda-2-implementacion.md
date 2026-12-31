# La Crypta en Quest 3 · Guía de la segunda ronda

[39 pedidos originales](quest-3-ronda-2.md) · [Transcripción](quest-3-ronda-2-transcripcion.txt) · [Ensayo de referencia](quest-3-ronda-2-mediciones.md) · [Controles](../README.md#meta-quest-3-y-webxr)

La versión local está en [127.0.0.1:5199](http://127.0.0.1:5199/). En las Quest ese enlace requiere que la PC tenga una conexión ADB al visor con `adb reverse tcp:5199 tcp:5199`. Recargá la página antes de entrar en VR. Para una partida compartida conviene que todos los participantes recarguen la misma versión.

## Recorrido sugerido

1. Entrá a solas y abrí **B → Rendimiento** en el jardín, en la cocina y delante del espejo. Mirá hacia la escena durante unos segundos antes de abrir el panel. Pulsá **Actualizar** para comparar lecturas.
2. Probá el agarre con gatillo y con el lateral. Pasate el mate, llevá la bombilla a la boca, apoyá el café despacio y compará con soltarlo fuera de la mesa.
3. Tomá una fibra de la bandeja, dibujá y deshacé. Probá el taco sin inscribirte. En la mesa de ratán abrí Ideas y volvé al recorrido sin dejar VR.
4. Agachate frente al inodoro, levantá la tapa y accioná la descarga. Volvé a pararte, girá la llave y poné el vaso bajo el chorro. Revisá si tu referencia en el piso se mantiene.
5. En grupo probá abrir cada mitad de un portón con una persona distinta. Verificá la colisión de las manos con el torso del otro jugador. **Restablecer objetos** pide confirmación y, en grupo, afecta a todos.

## Cambios por pedido

Los controles y resultados de esta tabla corresponden al código local y a las pruebas en navegador. La sensación física, la nitidez percibida y los tiempos reales de Quest quedan para el ensayo en el dispositivo.

### Imagen y rendimiento

| ID | Cambio y comprobación |
| --- | --- |
| V01 | El motor registra cadencia, tiempo de CPU por fase, reflejo de cada ojo, escala y carga de dibujo. Si pierde ritmo reduce primero geometría de fondo y luego la escala hasta 84 %. Recupera detalle por etapas. **B → Rendimiento** muestra una lectura de hasta 360 cuadros. |
| V02 | El detalle depende del tamaño proyectado con umbrales distintos de entrada y salida. Se mantienen los objetos próximos y las puertas, y se extiende a 22 m el alcance mínimo de los detalles de calle con recorte por distancia. Los coches cambian entre 22 y 24 m. Se ensayaron vistas a 5, 10, 15, 18, 19 y 20 m. |
| V03 | Suavizado de bordes por ojo con cinco muestras, menos realce en contornos y filtrado anisotrópico 8× en los materiales repetidos de Quest. MSAA opcional de 2 o 4 muestras si color y profundidad lo soportan. |
| V04 | Cables de cocina guiados junto al muro y por el borde trasero de la mesada. Comprobar desde el ingreso y frente a la heladera. |
| V05 | Se separaron caras coincidentes en la placa metálica, los azulejos y las terminaciones del frigobar y el horno. Se filtra el tejido fino y se reduce el centelleo de reflejos en la cocina y los metales del baño. Revisar en movimiento desde ángulos rasantes. |
| V06 | Se sujetó el cable claro junto al cartel del patio, sobre la leña. Es la interpretación de la pieza blanca descrita en el audio. Confirmar en la ubicación original. |

### Manos, interfaces y avatar

| ID | Cambio y comprobación |
| --- | --- |
| I01 | Se separó la posición de los pies de la inclinación de la cabeza. En cinco ensayos de alcance la cámara volvió al punto inicial con 0 cm de deriva. |
| I02 | La cámara de streaming y los cortes de carne se agarran con el gatillo o el lateral. Se verificó una suelta por gesto incluso al recibir botón y evento WebXR juntos. Se registra el último intento de agarre. |
| I03 | La segunda mano recibe el objeto con su rotación y posición actuales. La primera se puede soltar en el mismo cuadro. Se comprobó con mandos simulados y cuerpos de distintas formas. |
| I04 | Palma y dedos se frenan contra pantallas, cuaderno, torso y cabeza de visitantes. Hay planos finitos para los monitores del estudio y las pantallas móviles. El seguimiento de la cabeza sigue independiente. |
| I05 | En el postnet el mando extiende el índice, la tecla se ilumina, se hunde y da respuesta sonora y táctil. Se descartan bordes y dorso. La prueba de factura usa datos simulados. |
| I06 | Ideas se abre como cuaderno sobre la mesa. Incluye lectura, voto, propuestas, comentarios, teclado y borradores en memoria durante la visita. Escribir o votar requiere cuenta. |
| I07 | **B → Restablecer objetos** ofrece confirmación local. En grupo respeta el permiso de Animal y la autorización existente. Conserva puertas y partida. **Devolver** actúa sobre una pieza. |
| I08 | **B → Voz en espejo** usa el micrófono local con permiso en solitario, sin transmitir ni grabar. La boca responde al volumen de voz. Abrir la boca en silencio no se detecta. |
| I09 | Se ajustaron torso, hombros, codos, cuello y ropa del avatar base. Se preservan modelos personalizados y el alcance de las manos. |

### Muro, pool y muebles

| ID | Cambio y comprobación |
| --- | --- |
| M01 | Hay seis fibras apoyadas en la bandeja de la mesa del obelisco. Se sujetan entre pulgar e índice. Siguen al mueble cuando cambia de lugar. |
| M02 | La punta dibuja en un recuadro de la pared. Se priorizan zonas accesibles y se separan los trazos al levantarla. La bandeja permite dibujar, deshacer, firmar y cancelar. La publicación como invitado pide confirmación y vuelve a comprobar el espacio. Se interpretó «filmar» como «firmar». |
| M03 | En solitario se puede tomar y dejar el taco sin inscripción. La segunda mano sirve de guía. En una partida se respeta el turno. |
| M04 | Las sillas responden al punto de agarre, al peso y al par de giro. Probar desde el respaldo, el costado y el asiento. |
| M05 | Se habilitaron ambos asientos de streaming con orientación, salida y reserva. |
| M06 | Se pueden agarrar, arrojar y devolver doce macetas con sus plantas. Se ensayaron alcance y lanzamiento en el patio. |

### Bebidas, asado y sonidos

| ID | Cambio y comprobación |
| --- | --- |
| A01 | Una taza vertical, a poca velocidad y con base apoyada, se asienta suavemente. Al soltarla en el aire o sobre un borde conserva la caída. |
| A02 | Las cuatro tazas adicionales tienen superficie móvil, oleaje amortiguado, peso según contenido y pérdida de líquido al inclinar. |
| A03 | La punta de la bombilla activa un sorbo al acercarse a la boca. Hay que separar el mate antes del siguiente. |
| A04 | Dos bifes y tres chorizos tienen relieve, grasa, flexión y fricción. Cada cara se dora por contacto con las barras, y deja de calentarse en la mano. |
| A05 | Vapor claro y chisporroteo local según el contacto y la cocción. Las partículas de los cinco cortes se dibujan juntas. |
| A06 | El golpe y el roce toman en cuenta material y velocidad. Se distinguen madera, metal, vidrio, cerámica y tela. |
| A07 | Hay sonidos distintos para el paquete de café, la taza con líquido y el herraje del matafuego. Se filtran los saltos de seguimiento. |
| A08 | Un efecto sonoro original acompaña el salto válido del teletransporte. Cancelar o apuntar fuera del área válida queda en silencio. |

### Puertas, ventanas y baños

| ID | Cambio y comprobación |
| --- | --- |
| P01 | El picaporte acompaña la muñeca hacia abajo y vuelve por resorte. Se mantiene el uso simple en PC y móvil. |
| P02 | Se ajustó el alcance y barrido de la puerta de la oficina. Al tirar hacia vos, retrocedé para darle lugar a la hoja sin perder la manija. |
| P03 | Cinco pares se separaron en hojas independientes. Hay 34 hojas en total. Se ensayaron dos aperturas simultáneas y un tercer visitante que llegó después. |
| P04 | Una hoja destrabada responde al cuerpo y conserva impulso al soltarla en movimiento. La cocina conserva vaivén y traba al tope. |
| P05 | Los tres inodoros tienen tapa articulada y descarga con recorrido y retorno. Se comprueba una descarga por gesto. |
| P06 | Hay 14 mandos de agua y dos vasos adicionales. Girá la muñeca en VR o arrastrá sobre la llave en celular. El vaso se llena al quedar bajo el chorro. |
| P07 | Se prepararon 14 paños rompibles. Un impacto suficiente retira la colisión del vidrio y deja el marco, con fragmentos temporales. Restablecer los repara. |
| P08 | Se despejaron aberturas de los baños de arriba para ver hacia afuera a través de la parte transparente sin romper el vidrio. |
| P09 | El rollo tiene hojas y perforaciones. Se puede tomar, extender el extremo y cortar. Se comparten longitud y cortes. Hay un límite de cinco recortes visibles. |
| P10 | El jabón se puede sostener y dosificar con la otra mano. El pulsador tiene retorno, dosis y sonido. También se puede activar con clic o toque. |

## Mediciones y límites

La prueba comparó la misma escena con geometría completa y con la selección de detalle XR, a **959 × 1056 por ojo**, escala fija de 96 % y sin presión de carga adicional. Los recuentos incluyen los dos ojos y los reflejos. La columna de reducción se refiere al número de triángulos enviados, no a un porcentaje de FPS.

| Vista | Triángulos completos | Con detalle XR | Reducción | Llamadas de dibujo antes y después |
| --- | ---: | ---: | ---: | ---: |
| Jardín hacia escenario | 2.874.192 | 1.900.286 | 33,9 % | 1.046 → 1.038 |
| Parrilla | 3.350.712 | 2.606.496 | 22,2 % | 944 → 894 |
| Muro | 1.262.670 | 813.790 | 35,6 % | 422 → 410 |
| Mesa de billar | 2.551.098 | 2.181.356 | 14,5 % | 840 → 808 |
| Postnet | 5.057.326 | 2.737.088 | 45,9 % | 1.456 → 1.348 |
| Cocina | 2.970.078 | 2.142.914 | 27,8 % | 938 → 926 |
| Pileta | 4.390.364 | 2.887.716 | 34,2 % | 1.042 → 968 |
| Espejo | 5.294.242 | 3.016.506 | 43,0 % | 645 → 649 |
| Espalda al espejo | 1.924.552 | 1.340.362 | 30,4 % | 692 → 624 |
| Calle | 464.042 | 456.234 | 1,7 % | 240 → 240 |

Sumando las diez vistas se enviaron 20.082.748 triángulos frente a 30.139.276 con detalle completo, una reducción del 33,4 %. El espejo todavía necesita cuatro llamadas de dibujo adicionales.

Los resultados de la [primera auditoría](quest-3-ronda-2-mediciones.md) corresponden a otra versión y a un ensayo más agresivo. La versión jugable protege la geometría próxima. La comparación con PC en Alta, la lectura cómoda a 20 m y los FPS sostenidos se tienen que evaluar en el visor. Se evaluó la opción de sintetizar cuadros. Queda desactivada porque la ruta actual carece de vectores de movimiento y faltan mediciones de latencia y artefactos en manos y líquidos.

**Herramientas locales.** `window.crypta.xrMetrics.report()` devuelve cadencia, frecuencia real o estimada, intervalos perdidos estimados desde el inicio, percentiles de CPU, resolución por ojo, pases del espejo y último agarre. El parámetro `?xrGPU=1` habilita consultas asíncronas de GPU si el navegador las admite. `?xrMSAA=4` permite comparar el suavizado adicional. Conviene medir con los ajustes predeterminados antes de activar estas opciones.

## Pruebas reproducibles

Con Node.js 24 y las dependencias instaladas en la raíz del proyecto, ejecutar por separado los siguientes grupos.

```powershell
npm test
npm run test:interactions
npm run test:rules
npm run test:xr-round2
npm run test:xr-extras
node tools/xr-reach-audit.mjs
npm run build:multiplayer
npm run test:webxr
npm run test:multiplayer
npm run test:actions
node tools/xr-render-audit.mjs --production
node tools/xr-render-audit.mjs --production --distance
```

En la verificación final pasaron las 30 pruebas de física y funciones XR y las 25 de interacción. También pasaron los recorridos en navegador, las pruebas de avatar, las reglas, los ensayos de red y las comprobaciones de escritorio y móvil. Se verificaron 69 objetos alcanzables, 34 hojas de puerta y el ingreso a VR en el puerto 5199.

Las pruebas usan mandos y capas de WebXR simulados, navegadores independientes, relés locales y facturas de prueba. No se enviaron pagos ni publicaciones al muro público.
