# La Crypta por el oído

Abrí [el catálogo interactivo](Catalogo.html) para escuchar cualquiera de los 274 cortes aislados o [la prueba a ciegas](Escucha.html) para comparar pisos, espacios y direcciones. Ambos archivos abren directamente en el navegador y contienen su propio audio. Para escuchar la mezcla final, extraé La-Crypta-Web.zip, abrí **Abrir La Crypta.cmd** con Node.js 24 instalado y elegí **Explorar a solas**. El recorrido y los sonidos funcionan localmente. Las funciones en línea requieren conexión.

## Una vuelta con auriculares

1. En el salón de billar, tirá hacia una banda. Seguí el movimiento por el roce del paño y escuchá cómo cambia el golpe entre banda y tronera. Dejá que las bolas se detengan.
2. Saltá en el hall junto al cristalero. Repetí el salto a más de tres metros. En la escalera de madera, frená después de subir un peldaño para escuchar cómo se descarga.
3. Con E o el botón táctil, encendé el lavarropas y pasá al damero. Después de ocho segundos llega la vibración del centrifugado. Volvé para interrumpir el ciclo. Si lo dejás, termina a los 19 segundos.
4. Caminá por las lajas y cruzá al césped. Pateá en el metegol. En el montaje de evento, avivá el brasero y mirá la luz que deja sobre los objetos cercanos. Probá la tarima y alejate hacia la casa.
5. Con la tarima apagada, quedate quieto en el jardín de noche unos diez segundos. Caminá cuando entre la música. En el estudio o el salón, la espera es más larga.

El control **Ambiente** mueve el conjunto de efectos. Dentro de **Mezcla de ambiente**, Pasos, Objetos y juegos, Máquinas y Exterior se guardan en el navegador. **Música** tiene un control aparte. La laptop conserva su propio volumen y toma prioridad al empezar la reproducción. Los controles se pueden restablecer.

## Tocar la casa

En **Explorar a solas**, empezá por el salón con auriculares y el volumen de Música cerca del 55 %. Cada gesto conserva su sonido físico. Las frases musicales salen desde el lugar de la acción. En el [catálogo](Catalogo.html) elegí **Casa · instrumento** para conocer sus diez variantes.

| Probá | Qué podés reconocer de oído |
|---|---|
| Tirar en el billar y escuchar hasta que frenen las bolas | La madera acompaña al taco. El cristal señala que entró una bola y ubica la tronera. |
| Preparar café o llenar la taza de agua | El bronce marca el arranque de la cafetera. El cristal indica que la bebida está lista. |
| Patear en el metegol o avivar las brasas | La madera responde al impulso. |
| Iniciar el lavarropas o encender el neón | El bronce señala el encendido. El apagado conserva el sonido mecánico. |
| Saltar junto al cristalero | Desde la vitrina llega el cristal cuando vibra el vidrio. |
| Cerrar y volver a abrir el comedor, con entrada y salida al jardín abiertas | Una flauta señala que el aire puede atravesar la casa. Cerrá una de las tres puertas durante la frase para cortar el paso. |
| Recorrer dos peldaños diferentes de madera seguidos | Entra el arco. La intensidad sigue el avance y la cola se retira al frenar. |
| Activar la tarima y caminar o parar sin apagarla | Cambia el balance entre percusión de madera y arco conservando el tiempo y la pausa de la pieza. |

**Tocar con los pasos** se activa en Ajustes y se guarda en este navegador. El primer apoyo, un cambio de piso o el aterrizaje de un salto pueden sumar otra voz. El parquet, la escalera y el césped llaman a la madera. La cerámica activa el cristal. Las lajas y el cemento llaman al bronce. La alfombra no añade una frase. Apagado por defecto.

Las tomas de Sound se reproducen enteras, sin escribir notas en código. Pueden coincidir hasta tres voces de este banco. Cada familia deja respirar la frase y alterna dos tomas. Tras cinco entradas en doce segundos hay cinco segundos de descanso. Al combinar tres acciones distintas en nueve segundos y parar en la sala, puede responder el último objeto. Los tiempos de espera, las prioridades y el límite de voces pueden dejar pasar una acción sin música.

La tarima, los motivos de la moneda y del Obelisco y el video tienen prioridad. Las nuevas respuestas de objetos se silencian al pausar y cuando el transporte musical de la sala compartida está activo. Los cambios de balance en la tarima son locales. El banco se descarga con el primer gesto que lo necesita, ocupa 448.365 bytes y puede liberar su búfer después de 42 segundos de inactividad. La versión de escucha de la tarima conserva una mezcla fija para comparar.

## Diagnóstico y decisiones

La [auditoría original](auditoria.html) y el [catálogo propuesto](propuesta.json) describen el punto de partida y el orden de trabajo. El inventario real está en [cortes.json](cortes.json). El criterio fue dejar que el visitante aprenda a escuchar las consecuencias de un gesto antes de premiarlo con música.

| Prioridad | Observación en la versión anterior | Cambio | Diversión / inmersión / impacto / complejidad |
|---|---|---|---|
| 1 | El suelo ya se identificaba, pero se reconocían las repeticiones. El crujido no contaba el peso del cuerpo. | 46 pisadas en siete superficies. Cuatro aterrizajes y descarga de escalón. | Alta / alta / alta / media |
| 2 | Varias puertas compartían movimiento, la taza no distinguía bien el contenido y faltaba respuesta del entorno. | Herrajes separados, vibración del marco y del cristalero, taza por superficie y nivel. Lavadero y metegol accionables. | Alta / alta / alta / media |
| 3 | Dos respuestas sintéticas compartidas y filtrado por habitación dejaban poca información de dirección detrás de la pared. | Dirección de la abertura, absorción y reflexiones por sala. Se mantienen las cotas y las 54 lajas de la planta. | Media / alta / alta / alta |
| 4 | Las repeticiones del exterior competían con los gestos cercanos. | Tránsito, fauna, vecinos y vegetación separados. Pausas y reducción breve del exterior. | Media / alta / alta / media |
| 5 | La tarima respondía al visitante, pero la actividad y la quietud en el interior aportaban poca información musical. | Tres capas, motivos condicionales, cadencias de descanso y fundidos de salida. | Alta / alta / media / alta |

### Producción

Se recibieron 25 WAV estéreo de Sound a 48 kHz, 889,3 segundos en total. Se usaron 24 para editar 226 cortes. La sesión restante fue la prueba de impulsos. Otros 48 cortes vienen de la biblioteca Sound anterior, incluidos cuatro de paño. El recuento incluye capas y variantes. El catálogo permite verificar la procedencia por toma.

| Banco en src/audio | Claves | Cortes | Bytes MP3 | Cuándo entra |
|---|---:|---:|---:|---|
| effects | 64 | 192 | 1.049.853 | Al habilitar audio. Pisadas, herrajes, objetos, taza, fuego y billar |
| outdoors | 4 | 4 | 772.701 | Al habilitar audio. Aire, calle, brasas y llama con uniones cruzadas |
| barrio | 7 | 32 | 813.381 | Primer suceso exterior. Autos, arranque, aves, insectos, vecinos, hojas y bandera |
| machines | 9 | 22 | 385.461 | Lavado y metegol |
| music | 7 | 12 | 1.155.117 | Primera intervención musical |
| ensemble | 2 | 2 | 701.613 | Capas de madera y arco de la tarima |
| instrument | 5 | 10 | 448.365 | Primera respuesta musical a un gesto o al movimiento |

Los prompts, secciones, duraciones y semillas se conservan en [casa](casa.json), [barrio](barrio.json), [juegos](juegos.json), [detalles](detalles.json), [música](musica.json) e [instrumento](instrumento.json). La clave coincide con el nombre del WAV. En **cortes.json** cada terna indica fuente, inicio y fin en el original. En los JSON de reproducción cada par indica inicio y duración dentro del MP3 editado. Se recortaron silencios, filtraron graves innecesarios y ajustaron picos y fundidos. Los bucles usan solapamiento. Los bancos se codificaron en mono para espacializarlos en ejecución. Los originales se conservan en la biblioteca de producción.

La solicitud adicional de billar quedó [sin confirmar](sin-confirmar.json) al interrumpirse la conexión con Sound. No hay WAV recuperado para esa solicitud. El taco, las bolas, la banda, la tronera y el paño usan material previo. El rodamiento es una aproximación con tela que sigue a la bola más rápida. Hay acciones con una sola muestra base, entre ellas el taco y la tronera. En ellas varían la intensidad, la velocidad o las capas asociadas. El metegol ofrece una patada con retorno de pelota. El lavado y el metegol son locales. La fauna es una interpretación de Belgrano sin identificación de especies por un especialista.

### Espacio y música

- **Acústica.** El grafo de puertas, huecos, ventanas y escalera elige el camino de mayor transmisión. Solo se recalcula al cambiar de sala o moverse una puerta. El primer vano orienta las fuentes de objetos ocluidas. El filtro y la ganancia se suavizan en el tiempo. Es una aproximación geométrica, sin trazado de rayos ni medición de la casa.
- **Reflexiones.** Seis candidatos de Sound de dos segundos dieron correlaciones estéreo de 0,952 a 0,999. La diferencia entre bandas de octava de 125 Hz a 8 kHz fue de 16,3 a 25,9 dB en potencia media por bin. El ataque coloreaba los gestos. Se archivó ir.wav fuera del recorrido. Cuatro copias retardadas y filtradas de la señal real, dos con realimentación amortiguada, dan al baño reflejos cortos y brillantes y a la cochera una cola más oscura. El hall tiene más profundidad que el estudio. La cafetería toma el perfil del comedor. Los balcones desembocan en calle o jardín según su orientación.
- **Mezcla.** Web Audio usa HRTF en fuentes puntuales, variación acotada y exclusión de la última toma en grupos con alternativas. La taza divide las tomas según esté por debajo o por encima de media carga. Las acciones cercanas reducen brevemente el exterior. El presupuesto admite 28 voces en escritorio y 16 con puntero grueso. Las voces desplazadas tienen una salida de 18 ms. Se comprime la mezcla del recorrido. La laptop y las voces mantienen sus rutas propias.
- **Música.** La tarima dura 40,14 segundos con una pausa central. El Obelisco y la moneda responden una vez por visita. El jardín espera nueve segundos de quietud. En interiores seleccionados se espera al menos 22 segundos en sala y 18 sin movimiento. Tras tres gestos distintos próximos entre sí puede aparecer una frase al detenerse. Hay tiempos de espera entre respuestas. Con transporte musical compartido se respeta el reloj de la sesión.
- **Movimiento y reposo.** La corriente de aire usa las puertas y afecta el aire, el vapor y la vegetación. Auto y reflejos comparten trayectoria. Fuego, chispas y luz responden a la misma acción. El reloj de audio sigue con la cámara quieta. Las variaciones visuales se ven cuando la escena dibuja cuadros. La pestaña oculta suspende el contexto de audio.

## Ajuste de niveles

Se midieron los 264 cortes anteriores a la incorporación del instrumento a 48 kHz con ponderación K y ventanas de 100 ms cada 10 ms. El ajuste compara la ventana más intensa de cada toma con la referencia de su familia. La compensación es parcial y se limita a un intervalo de −1,5 a +7 dB. Después se aplican intensidad del gesto, distancia, filtros, mezcla de usuario y compresión. El catálogo reproduce las tomas aisladas originales. El recorrido y la prueba a ciegas incluyen la corrección.

| Familia | Cambio medio por toma | Diferencia entre extremos antes y después |
|---|---:|---:|
| Parquet | +4,1 dB | 7,2 → 1,9 dB |
| Lajas | +3,4 dB | 8,0 → 1,8 dB |
| Pestillo | +3,6 dB | 12,2 → 4,2 dB |
| Taza sobre madera | +6,5 dB | 2,7 → 1,1 dB |
| Llenado | +5,1 dB | 2,4 → 0,4 dB |

Se amplió de 1,25 a 1,5 m la distancia de referencia de los objetos cercanos que usan el ajuste predeterminado. Los herrajes se oyen desde las dos caras de la puerta y las colisiones bajas se ubican en su propia planta. Música, laptop, avisos de pago y controles generales conservan sus niveles.

Para revisar las correcciones ejecutá `python tools/sonora-levels.py`. Después de editar los bancos usá `python tools/sonora-levels.py --write` para actualizar `src/sample-levels.json` antes de compilar. Las mediciones de rendimiento que siguen corresponden a la versión previa a este ajuste y al nuevo banco de instrumento. Se repitieron las pruebas de audio y de interacción sobre el ZIP actualizado.

## Rendimiento medido

Chromium local, GPU NVIDIA RTX 3080 Ti, escritorio 1280 × 720 y móvil emulado 844 × 390 a escala 2. [Doce pasadas alternadas](mediciones.json) sobre la compilación de referencia y la primera candidata, tres por versión y perfil. Medianas sobre 540 intervalos por vuelta, con movimiento, giros y saltos. La referencia es el dist anterior guardado al iniciar el trabajo. La candidata precede a los últimos cortes de herrajes y bandera. Se hizo [otra vuelta por perfil con el ZIP ya compilado](version-final.json) sobre el dist empaquetado. Esas dos últimas filas son observaciones individuales.

| Perfil | FPS | P95 cuadro ms | Hilo principal % | CPU procesos % | Heap JS MiB | PCM entrada / recorrido MiB | Menú s | Decodificación ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Escritorio anterior | 59,24 | 16,7 | 38,07 | 68,69 | 41,28 | 28,82 / 28,82 | 30,33 | 149 |
| Escritorio candidata | 59,67 | 16,8 | 36,81 | 72,50 | 39,50 | 32,61 / 43,49 | 29,36 | 204 |
| Móvil anterior | 59,45 | 16,8 | 36,56 | 85,97 | 46,31 | 28,82 / 28,82 | 29,16 | 119 |
| Móvil candidata | 60,00 | 16,7 | 38,09 | 85,99 | 29,98 | 18,74 / 26,89 | 28,75 | 283 |
| Escritorio final | 59,78 | 16,8 | 25,14 | 55,69 | 37,07 | 33,08 / 44,76 | 28,31 | 181 |
| Móvil final | 59,23 | 16,8 | 25,88 | 60,79 | 36,19 | 18,97 / 27,72 | 28,64 | 230 |

Menú mide desde la navegación hasta que se puede entrar. El sonido se habilita después. Decodificación informa la operación individual más larga al entrar. El hilo principal se estima con TaskDuration de CDP. CPU suma los tiempos de los procesos del navegador en unidades de un núcleo. Incluye gráficos y carga ajena al mezclador. El heap fluctúa con el recolector. PCM suma las muestras decodificadas durante la prueba y excluye estructuras internas del navegador. Al activar también lavado, juegos y música incidental, el ensayo de estrés del ZIP registró 81,96 MiB en escritorio y 47,81 MiB en móvil. Son mediciones de recorridos concretos, no máximos absolutos.

Se mantiene la fluidez en este equipo. El coste apreciable es la memoria de audio de escritorio y la mayor duración de algunas decodificaciones. La emulación no mide el rendimiento térmico ni la latencia de un teléfono físico. El decodificador móvil usa 24 kHz. En escritorio los fondos y mecanismos usan 32 kHz. Se libera la referencia de máquinas tras 38 s de inactividad, la de capas adicionales tras 50 s y la musical tras 84 s cuando no hay frase en curso.

- Al entrar se solicitan 1.822.554 bytes de MP3 frente a 1.903.647 anteriores. El primer evento del barrio agrega 813.381 bytes. Con los siete bancos el total es 5.326.491 bytes.
- El sitio compilado pasó de 194.675.762 a 198.120.126 bytes. El ZIP de visita pesa 173.741.449 bytes. El ZIP histórico tenía solo 33 entradas en dist y no era equivalente al sitio base de 113 archivos. El nuevo contiene 117 archivos en dist más lanzador, servidor de muro, instrucciones y prueba de escucha. La biblioteca de producción se entrega aparte.
- SHA-256 de La-Crypta-Web.zip `9dd1312e5d4f2089b5cc31f2fa017fb0643a042f648d9eec7664c47eb74418cb`.

## Validación y límites

Las pruebas de acústica a 48 kHz registraron, respecto de la puerta abierta, 47,0 % de amplitud RMS en graves y 5,3 % en agudos con puerta cerrada. Al reabrir volvió al 99,9 %. La escucha de control de la tarima usa la mezcla sin atenuación por distancia. El pico fue 0,289 en escala lineal y hubo silencio en los intervalos 23–25 y 41–43 segundos de la exportación.

Pasaron compilación normal y de prueba multijugador, física, rutas, oclusión, superficies, 14 pruebas de interacción, audio y música. Durante la integración se verificaron también controles, taza, laptop y postnet en pruebas con respuestas simuladas para pagos. No se hicieron pagos reales. La advertencia de Vite por tamaño de JavaScript sigue presente.

La prueba sobre el ZIP extraído usa su propio servidor y bloquea redes externas. Verifica los siete archivos servidos contra los originales, el panel, el lavarropas, el metegol, el cristalero, el brasero, el billar, 24 pisadas y 24 apoyos por perfil, las variantes por contenido, los límites de voces y la suspensión del dibujo. Los picos muestreados en esa ráfaga fueron 0,141 y 0,155. No garantizan todos los escenarios posibles.

Para una evaluación perceptual, usá auriculares sin virtualización extra y un volumen fijo. En [Escucha.html](Escucha.html) hacé diez intentos por serie. En Salas se usa exactamente el mismo impacto. En Dirección se mantiene la misma colisión. Anotá aciertos y confusiones antes de cambiar la mezcla. Las series se verificaron sin red. Falta una prueba ciega con oyentes humanos. No hay un puntaje de reconocimiento validado.

## Reconstrucción

La biblioteca La-Crypta-Sound.zip contiene los WAV, los bancos anteriores necesarios para el montaje, los bancos finales, el editor y una lista de integridad SHA256.txt. Desde su raíz se pueden reconstruir los siete bancos con Python, NumPy, SciPy y FFmpeg con libmp3lame mediante `python tools/sound-pack.py`. El editor solo recorta, acondiciona, monta y codifica material existente. Para producir nuevas tomas se usa exclusivamente Sound. Los prompts describen la intención y las semillas originales. No garantizan resultados idénticos.

Para reconstruir los documentos y el recorrido, incorporá los originales al repositorio en work/sonora/originals y la referencia en work/sonora/baseline/audio. Desde la raíz del proyecto con Node.js 24 y dependencias instaladas, ejecutá lo siguiente.

```sh
node tools/sonora-catalog.mjs
node tools/sonora-listen.mjs
npm run build
npm run build:multiplayer
npm test
npm run test:interactions
npm run test:audio
npm run test:music
npm run test:sonora
ffmpeg -v error -y -i review/Escenario.wav -codec:a libmp3lame -q:a 2 review/Escenario.mp3
python tools/sonora-zip.py
python tools/sonora-library.py
```

Para probar el paquete ya extraído, ejecutá `node tools/sonora-package.mjs "ruta de la carpeta extraída"`. La comparación `npm run bench:sonora` espera el sitio previo en work/sonora/baseline/dist. Para medir solo la versión actual usá `npm run bench:sonora -- --release`. Los resultados se guardan en work/sonora.

## Avisos multijugador

El barrito de `elefante` en `src/audio/avisos.mp3` proviene de [Elephant voice - trumpeting](https://commons.wikimedia.org/wiki/File:Elephant_voice_-_trumpeting.ogg), de தகவலுழவன், publicado bajo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Se usó el tramo de 0,10 a 1,19 segundos en mono a 32 kHz, con ajuste de volumen y fundidos breves.
