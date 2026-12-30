# Villanueva 1367 · reconstrucción exterior

Reconstrucción y segunda revisión local del 29 de diciembre de 2026, base `284d43a`. Se decidió representar la calle entre Zabala y Teodoro García, ambas aceras, las bocacalles y un fondo visual. El recorrido se limita a la cuadra. Predomina el aspecto de junio de 2024. Hay referencias de otras fechas y partes modeladas por aproximación.

Para verla, desde CryptaWeb usá `npm start` después de compilar y abrí [el juego local](http://127.0.0.1:5188/). En Lugares están Vereda de Villanueva, Zabala, Universidad · Villanueva y Teodoro García. Para salir caminando, abrí el portón de dos hojas de la cochera con E. La reja de la escalinata sigue fija. Los accesos de los vecinos son escenográficos.

## Revisión del frente de 1365

La [vista directa](http://127.0.0.1:5422/?foto=1365) corresponde a la novena captura aportada. Al elegir Explorar a solas, la cámara baja de 2,55 m a la altura normal de los ojos sobre los adoquines en la misma posición. La entrada visible es escenográfica y no da acceso a una vivienda.

Las comparaciones se hicieron con la escena WebGL a 1480 × 900, la resolución de la captura. Se conservaron los renders de la base y las iteraciones en `work/villa30/match0` a `match4`. Se ajustaron la cámara, las esquinas del balcón inferior, el ancho del paso entre canteros, la posición de ambos árboles y la proyección de los miradores del edificio de ladrillo. La cámara final queda en (19,88, −14,75, 2,55), giro local −3°, inclinación 6,2°, campo de visión horizontal 101,62° y vertical 73,44°. Es una estimación visual. Los primeros seis metros del frente y sus aberturas tienen más evidencia que la coronación de la torre.

- En [villa-1365.js](../src/villa-1365.js) el primer balcón se prolonga sobre la rampa y se ven los marcos, las plantas y el interior tras el vidrio. Hay 19 losas hasta la cota 50,40, con separación estimada de 2,60 m. Los materiales 23 y 24 usan instancias transparentes con reflejos. Las puertas dejan ver unos 4,7 m de vestíbulo. La distribución, el mobiliario y lo que queda detrás del acceso son interpretaciones.
- [El jardín y la rampa](../src/villa-1365-garden.js) incluyen los canteros en abanico, el palier, las dos barandas de latón, la caja de servicios, el ligustro, las flores, los topes y el espejo convexo. El fondo de la cochera y la pendiente se estimaron con las áreas visibles.
- Se retiraron el poste anterior de X 21, su colisión y cuatro bloques exclusivos de cables aéreos. La terminación del tramo anterior se llevó al pilar de la medianera. El [árbol de invierno](../src/villa-1365-tree.js) está modelado con secciones de tronco, cortes de poda y ramificación en 3D. Los autos estacionados son modelos de la flota, con color y posición ajustados. Los modelos y los reflejos no coinciden exactamente con la foto.
- En [1361](../src/villa-1361.js) los centros calculados de los miradores más visibles quedaron a unos 5–10 píxeles de los elegidos manualmente en la referencia. Ese control es local a los tres miradores. No expresa precisión de toda la fachada ni de una mensura. La Crypta y su patio conservan su malla e iluminación original, por eso difieren el perfil y la luz sobre la casa a la izquierda.

Para repetir la comparación, guardar el archivo de la captura como `work/villa30/referencia-1365.png`, ejecutar `node tools/villa-views.mjs final 1365 door upper night1365` y regenerar el comparador con `node tools/villa-compare.mjs`. Abrir la vista 09. Estos archivos de trabajo no se copian a dist.

## Revisión edificio por edificio

El [registro de fuentes](villanueva-vistas.md) incluye las ocho capturas de cuatro puntos. La segunda revisión reemplazó las fachadas repetidas por módulos por dirección, reunidos en [villanueva.js](../src/villanueva.js). La escena conserva el acceso original. Se probaron en Chromium, con WebGL sin errores, los accesos locales con los fragmentos `#villanueva`, `#zabala`, `#universidad` y `#garcia`.

| Tomas | Decisiones de modelado | Diferencias que subsisten |
|---|---|---|
| 01–02 | Garaje de 1369, carpinterías, barandas, lateral y terrazas oblicuas de 1365, torre 1361, jardín y acceso lateral de la casona. | El portón de la casa, su escalera, los ladrillos, el retiro y la iluminación precalculada pertenecen a la casa original. |
| 03–04 | Torre Universitaria, escalera y mástiles frente a Zabala. Tapia de 1372, balcones de 1391 y torre de 1385. Portones, conos, cartel provisorio y contenedor. | Colores de banderas y texto de aniversario interpretados, estado de la obra vecina y vehículos temporales aproximados. |
| 05–06 | Ochava de 1314, aberturas arqueadas y tejas. Pilotis, cantero y reja de 1335. Sobre el cruce se adaptó el eje de la siguiente cuadra y sus volúmenes de contexto, siguiendo 436311 y 436387. | La continuidad detrás de García tiene menor detalle y profundidad limitada. No se puede recorrer esa segunda cuadra. |
| 07–08 | Frente de 1347 con giro de 15,4°, huecos retranqueados, cantero, portón y nicho de servicios, lateral de 1357, árbol bifurcado y pickup blanca de doble cabina. | La proyección de Maps, las posiciones de los autos y la línea exacta de los árboles son aproximaciones. |

Para contrastar localmente, ejecutar `node tools/villa-views.mjs final` después del build y luego `node tools/villa-compare.mjs` con la ruta de las referencias como argumento opcional. Abrir `work/villa30/comparar.html`. El comparador lee los archivos originales desde el disco y los renders de la compilación local. No incorpora fotografías en la distribución web. Cada par usa el mismo origen y rota la cámara. Los ajustes están en [villa-views.mjs](../tools/villa-views.mjs), en orden X, Y, Z, rumbo de brújula, inclinación y campo visual. Para 07–08 se usa campo vertical de 90°. Para las otras vistas se usa el campo horizontal estimado. La cámara del jugador en el recorrido se mantiene a su altura habitual. Ninguna toma es una calibración fotogramétrica. El divisor sirve para comparar volúmenes y detalles, sin alineación exacta por píxel.

## Verificación inicial y protección de la casa

La rama main estaba limpia. El informe anterior identificaba correctamente el repositorio, el modelo y la grilla de 4 cm. Se cargaron tanto la compilación local previa como la [web pública consultada en modo lectura](https://lacrypta.vercel.app/) con WebSockets bloqueados. La pública mostró 89 vistas, incluida la 70 en (4.05, −9.29, 1.56), y cargó fleet.bin y cinco partes de la casa. El paquete JS público era index-3q364j6A.js y el local index-z8Swkr6b.js. Al comparar ambos house.json coincidieron todos los campos salvo streams. Esto no prueba que el código ni los bytes de la web pública sean idénticos a la rama. La implementación y los ensayos corresponden al repositorio local.

Se conservaron el .blend Rev15, house.bin, house.json, los mapas de luz, la grilla interior, el patio, el jardín, las vistas previas y los identificadores de objetos. La calle se genera con Three.js en la capa 1, con instancias por geometría, material de barrio y registro de estáticos del visor. Se retiran de la escena los bloques independientes del decorado antiguo situados por completo más allá de Y −9 y pavimento bajo exterior. Se conservaron las piezas mixtas del umbral. Se retiraron de la escena 19 bloques de la envolvente genérica de 1365, exteriores al lote, para poder girar su fachada 16,35° siguiendo 436146. El retiro de 1365 se adaptó en 62 cm. También se quitaron ventanas y barandas que pertenecían a las antiguas torres de enfrente, en Y menor que −32, sin tocar las secciones del patio en courtyard-block.js. Los alrededores visibles, los reflejos y la silueta desde la casa pueden cambiar. La foto fija del menú sigue siendo la anterior.

## Fuentes y escala

- El [callejero de Buenos Aires](https://data.buenosaires.gob.ar/dataset/calles) en su [CSV](https://data.buenosaires.gob.ar/dataset/calles/resource/juqdkmgo-301-resource/download) contiene el tramo 2608, código 23066. Las alturas pares son 1302–1400 y las impares 1301–1399. Sentido decreciente. Comparte nodos con 2413/2482 de Zabala y 2607/2702 de Teodoro García. La longitud informada es 214,062 m entre ejes. Es Palermo, comuna 14 en esa fuente. La identificación comercial como Belgrano no determina el límite administrativo.
- Se contrastaron [1367](https://servicios.usig.buenosaires.gob.ar/normalizar/?direccion=Villanueva%201367,%20CABA&geocodificar=true), [Zabala](https://servicios.usig.buenosaires.gob.ar/normalizar/?direccion=Villanueva%20y%20Zabala,%20CABA&geocodificar=true) y [García](https://servicios.usig.buenosaires.gob.ar/normalizar/?direccion=Villanueva%20y%20Teodoro%20Garcia,%20CABA&geocodificar=true) en USIG. La dirección cae cerca del cordón. Para posicionar se usó la parcela.
- [Parcelas y frentes de GCBA](https://data.buenosaires.gob.ar/dataset/parcelas), [geometrías](https://data.buenosaires.gob.ar/dataset/parcelas/resource/juqdkmgo-1561-resource/download) y [numeración](https://data.buenosaires.gob.ar/dataset/parcelas/resource/juqdkmgo-1563-resource/download). Cruce por sección, manzana y parcela (SMP), normalizando espacios, ceros de sección y mayúsculas. 1367 corresponde a 023-033-007, partida 411706. La fila de frentes de la esquina impar de Zabala dice 005, mientras la geometría y la foto corresponden a 004E. La relación es espacial e inferida.
- [Veredas 2019](https://data.buenosaires.gob.ar/dataset/veredas/resource/859e3a1b-630f-4c9f-bdbe-468b45489d72/download), calle 23066. Ancho equivalente de 3,298 m frente al 1367 y 3,522 m frente a 032-026. Separación aproximada entre cordones de 10,45 m por proyección de polígonos. Se mantuvo la transición ya exportada del lado de la casa. Malla de acera propia de 3,78 m, opuesta de 3,13 m, ejes de cordones en −9,54 y −19,93. La diferencia con cartografía se reparte en el encaje y el retiro.
- El [censo de arbolado 2017–2018](https://data.buenosaires.gob.ar/dataset/arbolado-publico-lineal/resource/ecf38a47-563f-42c1-9bd4-7cedf35d536b/download) da 32 registros con calle Villanueva y altura de cuadra 1300. Varias coordenadas se repiten por chapa. Se usaron como referencia de porte y densidad. Los 37 árboles de vereda del modelo son una distribución visual estimada, con ramificación invernal en 32 ejemplares y follaje persistente en cinco. Las ramas, los ejemplares en los jardines y las sombras son aproximados.
- [Registro fotográfico con puntos, fechas, rumbos y enlaces](villanueva-vistas.md). Se usó Chrome interactivo después de que las consultas de panoramas en Chrome sin interfaz devolvieran 400/500 y pantalla negra. Se registraron por separado los giros y los puntos. También se consultó la [identificación institucional de la sede de Villanueva 1324](https://boletin.ub.edu.ar/comunicaciones/UB_INFO.pdf#page=3). Los rótulos de la universidad y de la rampa se redibujaron con texto.

### Coordenadas

El eje comienza en Zabala (−34,5642344, −58,4436476) y termina en García (−34,5658404, −58,4423546), en latitud y longitud. El [script de relevamiento](../tools/villanueva-survey.py) proyecta diferencias en longitud y latitud a un plano tangente WGS84 a latitud media. Obtiene 91.768,60 y 110.932,63 m por grado respectivamente. Rota al eje de rumbo 146,34° y aplica la traslación (−66, −14,37) m. Resultan 214,056 m, diferencia de 6 mm contra el largo publicado. Es un control del cálculo sobre los mismos extremos, no una medición independiente de campo.

X positivo apunta a García, Y a la casa, Z hacia arriba. Se conserva un metro por unidad. Los extremos del frente catastral de 1367 quedan en (−0,112, −5,799) y (11,027, −5,793), de donde surge un ancho de 11,139 m. El modelo conserva 10,40 m y las bisagras en X 0,381 y 3,122, ambas en Y −5,78. La diferencia de 0,739 m quedó en los retiros y encuentros laterales. La cota y la inclinación del terreno, el ancho libre del acceso y las alturas reales precisan medición en sitio. Se mantuvo la referencia Z de la casa.

### Tejido Urbano

[Tejido Urbano BA](https://data.buenosaires.gob.ar/dataset/tejido-urbano) informa cobertura hasta 2021. El archivo DBF local indica 20/01/2021 en la cabecera. Eso no fecha cada levantamiento. SHA-256 del SHP local `100b92100b9845407fe5fcd2fb4c93200791aa7f55f4a4b0a97877b1b5726045`.

Para repetir el filtro desde la raíz, con Python estándar y una carpeta de salida existente, ejecutar

```powershell
python tools/villanueva-survey.py "$HOME/Downloads/tejido/tejido" work/blocks.json
```

El PRJ declara GCS_WGS_1984 en grados, equivalente a EPSG:4326. Las extensiones de la ciudad confirman X longitud e Y latitud. Se comprobaron cabeceras, longitudes, tipo Polygon 5, offsets SHX, correspondencia con 1.386.616 filas DBF y estructura de los anillos locales, cierre, superficie y altura positiva. No se hizo una certificación topológica de todas las parcelas de la ciudad.

Se seleccionaron 254 polígonos por intersección de cajas con X [−95,184], Y [−65,32]. El control independiente por SMP agregó 5 volúmenes posteriores que quedaban afuera. El JSON local conserva 259 registros con anillos, incluidos 95 de contexto. El [CSV de los 164 volúmenes de las 14 parcelas](villanueva-volumenes.csv) contiene identificador, atributos, área y caja en coordenadas locales. Coincide la cuenta de cada SMP con la del DBF completo. Hay 259 IDs distintos. Todos son Edificio, Fotogrametría, Sec Planeamiento. El campo altos vale cero en todos, consolidad toma 0 o 1 y altura está escalonada en múltiplos de 2,8 m. Se utilizó altura como indicio volumétrico. Se contrastaron perfiles con fotos y se usaron envolventes simplificadas. Los polígonos no describen ventanas, balcones ni materiales.

| SMP sin sección 23 | X del frente proyectado, m | Piezas | Altura máxima histórica, m | Interpretación y referencias |
|---|---:|---:|---:|---|
| 033-004E | −53,44 a −11,57 | 24 | 50,4 | Dos cuerpos de distinta altura, 25,2 y 47,6 m, garajes, toldos y ladrillo. SV6, 21, 29 |
| 033-006A | −11,60 a −0,11 | 12 | 28 | Balcones blancos, baranda negra y cochera. Cuerpo de 25,2 m. SV8, 04 |
| 033-007 | −0,11 a 11,03 | 3 | 8,4 | Casa conservada. El SHP no resuelve los hastiales ni la cubierta. SV8, 01 |
| 033-008A | 11,03 a 33,37 | 18 | 56 | Torre blanca con terrazas hasta 50,4 m, remate a 53,2 y núcleo a 56 m, retiro, canteros e ingreso. SV1, 30 |
| 033-009 | 33,33 a 55,90 | 20 | 30,8 | Frente angosto de ladrillo y balcones. SV10 |
| 033-010 | 55,90 a 77,96 | 4 | 47,6 | Torre con columnas y barandas blancas. SV12, 23, 25 |
| 033-011 | 77,96 a 100,36 | 7 | 56 | Frente blanco de 53,2 m con lateral de ladrillo. SV14, 25 |
| 033-012D | 100,36 a 132,28 | 4 | 64,4 | Cuerpo de 61,6 m, columnas y jardín cercado. SV16, 18, 31 y 06 |
| 032-001 | −52,54 a −14,64 | 6 | 8,4 | Muro, reja y construcción blanca detrás. Se estimó el remate por encima del volumen histórico. SV7, 03, 04 |
| 032-026 | −14,64 a 28,58 | 11 | 11,2 | Casona con ala baja, arcos y mansarda, garaje oscuro y puerta lateral. SV2, 9, 22, 32 |
| 032-025B | 28,58 a 49,68 | 18 | 19,6 | Terrazas profundas alternadas, ladrillo y columnas, cuerpo de 19,6 m. SV11 |
| 032-025A | 49,68 a 70,49 | 17 | 19,6 | Variación de la estructura vecina, cuerpo de 19,6 m. SV13, 24 |
| 032-010A | 70,49 a 122,43 | 16 | 11,2 | Sede UB de tres niveles, cuerpo de 10,53 m, marquesina y rampa de estacionamiento. SV15, 26, 27, 34 |
| 032-024 | 122,43 a 139,60 | 4 | 5,6 | Garaje verde, pilastras rojas y arcos. Fachada estimada en 7,46 m con remate a 9,1 m. SV17, 20, 05 |

Los intervalos se obtuvieron de vértices a menos de 30 cm de la alineación media de cada vereda. Excluyen retornos de ochavas. Las alturas modeladas son decisiones de diseño. Incluso con vistas altas no es posible verificar las cotas de los pisos por perspectiva. La torre sobre Zabala toma el frente del volumen histórico 437502 a 58,8 m y un pabellón de coronamiento estimado a 61,25 m. Se verificó el cuerpo exterior a la cuadra por separado. Las medianeras, contrafrentes, continuidad de las transversales y manzanas siguientes son aproximaciones.

## Límites del recorrido y de la evidencia

- La boca de Zabala se trató como una T y la de García con oblicuidad aproximada. Los radios de cordón, pendientes, desniveles, rampas, ubicación de postes, tamaños y distribución de árboles carecen de relevamiento de campo. La ciclovía verde de García corresponde a la toma de octubre de 2025. La esquina en obra y los elementos temporales de junio de 2024 no se reprodujeron literalmente.
- Faltan tomas planas sin autos ni árboles en las plantas bajas, laterales de la casona, encuentros de cubierta, fondos y accesos completos. Las fachadas de los edificios altos usan módulos repetidos. La perspectiva oblicua, el follaje y los cambios de año impiden contar con precisión todas sus aberturas. Los coches, persianas, equipos, ventanas encendidas y vegetación son escenografía. No hay fotos nocturnas de control.
- [street-layout.js](../src/street-layout.js) comparte obstáculos con el dibujo. Niveles de suelo del jugador de 0, −0,08 y +0,04 m. Para Y hasta −6,16 se usa la banda exterior hasta −22,49 m, con límites a 5,7 y 5,8 m de los ejes laterales. El paso de peatones lleva de una vereda a otra. Las transversales y los retiros se ven pero quedan fuera del recorrido. Las cajas de autos incluyen tolerancia de giro. El vehículo local cede al jugador. Su sonido conserva una trayectoria temporal y puede adelantarse si se detiene.
- La grilla interior y sus cinco alturas por celda siguen activas del lado de la casa. El trazado de visión evita lecturas fuera de sight.bin. No se extendieron las simulaciones de objetos arrojados, acústica de interiores ni oclusión detallada de cada objeto urbano al exterior. En multijugador se admiten posiciones fuera del límite antiguo de X únicamente dentro del tramo. No hay estado de tráfico compartido ni migración del mapa.
- Se amplió el plano lejano de 120 a 265 m sólo en la calle, corrigiendo también el cálculo de profundidad y cielo. Se ampliaron las máscaras de árboles y vehículos. Las macetas y equipos chicos se descartan a distancia en Equilibrada y Rendimiento. Una captura cúbica cerca de la casa aporta reflejos a los coches y paños de vidrio. Al arrancar en Alta o Equilibrada los dos vehículos de 1365 reciben además una sonda local de 128 px por cara. Pierde precisión lejos del centro. Cuatro vistas de profundidad estáticas estiman cuánta luz de cielo llega bajo las galerías y balcones. El atlas de profundidad usa 4096 × 2048 o 2048 × 1024 según el perfil al arrancar.

## Validación del nuevo encuadre

Pasaron la compilación principal y la de multijugador, npm test, las 17 pruebas de interacciones, test:assets, la vuelta de 429,60 m en Node y en navegador y las 20 vistas de diagnóstico sin errores WebGL. Se verificaron la vista de referencia y la transición a pie en Chromium en Alta a 1480 × 900 y en Rendimiento a 390 × 844 con tacto emulado. Al cambiar de proporción se amplía el campo de visión para conservar el frente. En vertical se ve más cielo y pavimento. En ambos casos se recuperó el campo de visión de 65° al caminar. No hubo prueba en teléfono físico ni con participantes conectados.

La toma de referencia en Alta dibujó 6.536.298 triángulos y la vista longitudinal más cargada de la prueba de recorrido llegó a 7.508.496. El ensayo sincronizado en Equilibrada a 1280 × 720 arrojó p95 de 11,3 / 10,5 / 2,3 / 9,4 ms en las cuatro cámaras de la tabla histórica siguiente. Son mediciones de la GPU de escritorio. El registro está en `work/villa30/browser-nuevo1365.log`.

## Pruebas de la segunda revisión

Se ejecutaron las dos compilaciones, npm test, test:assets y test:interactions con los módulos nuevos. Pasaron las 17 verificaciones de interacciones. La prueba táctil emulada confirmó la recuperación de resolución. Después de acomodar la pickup se repitieron el build principal, la ruta de 429,60 m en Node y Chromium, las 20 vistas de diagnóstico con 0 errores WebGL, las 20 capturas de comparación y test:visibility. El comparador decodificó los ocho pares y se probaron sus tres posiciones, teclado y ancho móvil de 390 px. Las fotografías permanecen en su carpeta local. El juego no depende del comparador.

El recorrido conservó la salida y reentrada con cierre del portón. Se comprueban las posiciones de los 47 vehículos del listado más la pickup, 37 árboles, 7 conos, postes, cartel, contenedor, límites y la detención y reanudación del coche de paso. Fuera del recorrido hay vehículos de contexto sin colisiones. El JSON de la casa compilada y el hash de la malla fuente volvieron a coincidir con el control.

Con Chrome en 1920 × 960, Equilibrada, la serie local villaCierre dio 11,092 s hasta la presentación inicial y 5,363 / 5,283 s en las dos recargas. Se transfirieron 116.166.154 bytes inicialmente. Mismo protocolo que la tabla histórica de abajo, sin conexión multijugador. El ensayo se hizo antes de añadir los cuatro alias de URL. Los resultados dependen del estado de la caché y de la GPU.

| Giro en Equilibrada, 1280 × 720 | Triángulos en movimiento | Central ms | p95 ms |
|---|---:|---:|---:|
| X 123 hacia Zabala | 4.065.537 | 9,6 | 10,6 |
| X −40 hacia García | 4.005.226 | 9,2 | 9,8 |
| X 134 hacia García | 297.519 | 1,8 | 2,1 |
| X 6 hacia la casa | 3.138.250 | 8,2 | 8,8 |

Mirando a Zabala en reposo, la prueba llegó a 7.411.284 triángulos. El mayor riesgo de rendimiento sigue en las vistas largas que incluyen la casa y en el consumo de memoria de las texturas. No se validaron teléfonos físicos ni una partida multicliente con la nueva geometría. Se conservaron los registros locales de la revisión en `work/villa30/*invierno.log`, `work/villa30/visibilidad-cierre.log` y `work/carga29/villaCierre.json`.

## Historial de pruebas de la primera versión de la cuadra

Pruebas en Windows con aceleración ANGLE D3D11 sobre RTX 3080 Ti. No hubo publicación. El manifiesto completo de dist/house.json es idéntico al de la compilación de control de 284d43a. El SHA-256 de public/house.bin coincide con el de la copia de control (`578970134bacfe96daefdbf580dff2f98376dda69aa692df082bd07c2e2af4ca`). Sin diferencias de Git en public, house.js, yard.js, garden.js ni patio.js.

| Prueba | Resultado observado |
|---|---|
| npm run build y npm run build:multiplayer | Ambas compilaron. Vite advierte sobre paquetes mayores de 500 kB |
| npm test, npm run test:assets | Pasaron rutas, puertas, movimiento, oclusión, física, juegos, empaquetado y servicio de archivos |
| npm run test:interactions | 17 de 17 |
| node tools/villanueva.mjs --browser | Pasó en Node y en la escena compilada. 14.660 ticks a 60 Hz por recorrido. 429,60 m acumulados. Puerta cerrada, apertura, salida, dos veredas, dos cruces, vuelta y cierre. El punto final fue (1,740, −3,968). Se comprobó el bloqueo de los centros de los 50 autos, los 37 árboles, postes, PARE, contenedor, los límites y el frenado/reanudación del coche simulado |
| npm run test:visibility | Pasó en 844 y 390 px, 92 vistas y 12 casos extra por ancho, dentro de tolerancia. Cero apagones del muro |
| npm run test:shadows | Los cinco mapas coincidieron con el redibujo completo en los 13 estados posteriores al control estático |
| npm run test:quality, test:mobile-motion, test:controls | Pasaron perfiles, recuperación táctil y controles. GPU de PC con emulación móvil. Ensayos anteriores al ajuste final de mobiliario urbano y luces |
| Posiciones remotas | Prueba aislada del receptor receive con un par simulado y recordPose real. Aceptó 5 posiciones válidas y rechazó 5 fuera de rango, no finitas o viejas. También pasaron mp-falls y mp-time |
| Git | git diff --check sin incidencias |

En la primera vuelta un estacionado a X 138 bloqueaba el cruce. Se retiró y se dejaron despejados los accesos principales. Se corrigió también un corte de cielo a 118 m en el posprocesado que ocultaba la torre de Zabala desde la otra punta. El recorrido de prueba ejecuta el movimiento real de Walker con pasos simulados sin dibujar cada paso. Se hicieron 20 capturas independientes con 0 errores WebGL. No se hicieron ensayos en teléfono físico, de latencia por Internet ni de varios clientes con identidad. Los ensayos de visitas y relés que generan claves de prueba se omitieron por la restricción de no crear claves. Los clientes públicos anteriores mantienen su límite de X y carecen de este recorrido.

### Mediciones locales

El ensayo de carga existente en work/carga29/bench.mjs usó Chrome a 1920 × 960, Equilibrada y WebSockets bloqueados. Cada fila empezó con perfil nuevo. Los tiempos corresponden al primer cuadro presentado (shown), en segundos.

| Serie | Primera | Recarga 1 | Recarga 2 |
|---|---:|---:|---:|
| Base local inicial | 11,772 | 5,552 | — |
| Cuadra intermedia | 12,882 | 6,514 | — |
| Cuadra final, primera tanda | 15,073 | 6,291 | 7,343 |
| Control recompilado de 284d43a | 12,057 | 6,035 | 5,622 |
| Cuadra final inmediatamente después del control | 11,253 | 5,500 | 5,506 |

El último par transfirió 116.126.439 y 116.129.412 bytes en la primera carga local, respectivamente. La prueba no permite atribuir una mejora estable ni descartar regresiones en otros equipos. Los tiempos variaron incluso con el mismo código.

El [ensayo reproducible](../tools/villanueva.mjs) midió movimiento a 1280 × 720, Equilibrada. Tras 12 cuadros de calentamiento se tomaron 32 tiempos por cámara con lectura de un píxel para sincronizar la GPU. Las columnas de tiempo indican la muestra central superior y la posición 31 de 32 en orden creciente. No equivalen a FPS de pantalla.

| Cámara | Triángulos en movimiento al final | Central ms | p95 ms |
|---|---:|---:|---:|
| X 123 hacia Zabala | 3.766.587 | 15,5 | 19,1 |
| X −40 hacia García | 3.639.633 | 12,4 | 18,6 |
| X 134 hacia el cruce | 50.712 | 1,4 | 2,1 |
| X 6 hacia La Crypta | 3.101.146 | 11,1 | 15,1 |

La vista quieta longitudinal hacia Zabala alcanzó 7.107.382 triángulos al entrar la casa completa en el campo visual. Es el principal riesgo para GPU integradas. Los perfiles reducen detalle durante el movimiento. Los registros y capturas están en work/villa30 y las cinco series en work/carga29/villa30*.json, directorios locales ignorados por Git.

