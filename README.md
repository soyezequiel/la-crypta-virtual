# La Crypta en Three.js

## Modo Director · Solo desarrollo local

Abrí `Director PC.cmd` o, con las Quest conectadas por ADB, `Director Quest.cmd`. En PC entrá a Explorar y pulsá F8. En el visor elegí **Entrar en VR · Director local**. B entra directamente al modo y Y abre el menú general. [Controles, grabaciones, revisión y pruebas](docs/modo-director.md).

## Meta Quest 3 y WebXR

[Guía de la segunda ronda y pruebas de los 39 puntos](docs/quest-3-ronda-2-implementacion.md)

Abrí la versión con WebXR por **HTTPS** en el navegador del visor. Para compartir la casa con jugadores de PC y celular, elegí **Entrar en grupo** y entrá como invitado o con Nostr. Después pulsá **Entrar en VR** y aceptá el permiso del visor. También podés empezar en solitario. Dentro del visor, apretá **B → Grupo / Nostr** o **Y**. Elegí **Invitado**, **Nostr · extensión** si está instalada o **Nostr · app**. Para usar el QR, escanealo desde una transmisión privada del visor y aprobá la visita en el celular. **Volver** cancela la solicitud sin salir de VR.

Para probar el código local en Windows, compilá con `npm run build` y abrí [CC por Internet.cmd](<tools/windows/CC por Internet.cmd>). Abrí en Quest la dirección HTTPS temporal que muestra la consola. El enlace comparte la casa y el muro con quienes lo tengan hasta que cierres la consola.

| Control Touch | Acción |
| --- | --- |
| Palanca izquierda | Caminar hacia donde mirás. Presioná la palanca para correr. |
| Palanca derecha | Empujá hacia adelante, apuntá al piso y soltá cuando el arco esté verde para teletransportarte. Tirala hacia atrás para cancelar. A los costados girás. Presioná para agacharte. |
| Gatillo | Usar un control, elegir opciones o pasar de página en el muro. Con la palma junto a un objeto, mantenelo apretado para agarrarlo. |
| Botón lateral | Mantenelo apretado para agarrar. Apuntá a un objeto a distancia y levantá la muñeca para atraerlo más rápido. Soltá en movimiento para lanzarlo. |
| Pasar de mano | Acercá la segunda mano al objeto y apretá el gatillo o el lateral antes de soltar la primera. Conserva la orientación. |
| Puertas | Agarrá la manija, bajá la muñeca y empujá o tirá. Cada hoja se mueve por separado. La de cocina vuelve al centro salvo que la abras hasta el tope. |
| Índice | Tocá el menú, la barra de la notebook, el postnet, los interruptores del neón y del cielo o el botón Inicio del lavarropas. Retirá el dedo para volver a tocar. |
| A / B | Saltar o levantarte / abrir y cerrar el menú de VR. |
| X / Y | Sentarte o levantarte / entrar al grupo o controlar el micrófono. |

**Ajustes del visor.** Con **B → Giro** elegís pasos de 30°, giro continuo o giro apagado. Para alinear los mandos, extendé la mano junto a una referencia y usá **B → Ajustar manos**. Corregí la altura, el avance, la separación y la inclinación. Los ajustes quedan guardados en ese navegador. **Restablecer** borra las correcciones. **Recentrar** reajusta el origen del visor.

Con **seguimiento de manos**, hacé pinza con la derecha para usar o elegir. Mantené la pinza para agarrar y abrila para soltar. Hacé una pinza breve con la izquierda para abrir el menú o mantenela para avanzar. Podés girar físicamente y agacharte. El teletransporte, el agarre a dos manos y el taco físico se manejan con mandos.

**En la casa**

- **Pool.** En solitario podés practicar sin anotarte. En grupo entrá desde el marcador y esperá tu turno. Agarrá el taco del borde, sostené el lateral de la otra mano para guiarlo y golpeá la blanca. La velocidad del golpe determina la potencia.
- **Muro.** Tomá una de las seis fibras de la mesa y apoyá la punta dentro del recuadro de la pared. Soltala para cambiar de color, deshacer o firmar. El borrador queda en el visor hasta que confirmás con **Firmar → Publicar** como invitado.
- **Postnet.** Tocá la pantalla para elegir destinatario e importe. **Generar QR** solicita una factura anónima. El pago se confirma desde la billetera. Podés cancelar antes de pedir la factura.
- **Parrilla.** Agarrá el tirador y levantalo. Los cortes se doran sobre la rejilla con la tapa abierta. Giralos con la muñeca para cocinar el otro lado. La organización de eventos sigue en el navegador.
- **Ideas.** Abrí el cuaderno sobre la mesa de ratán. Podés leer en solitario, y usar tu cuenta para votar, proponer y comentar dentro del visor.
- **Baños.** Agarrá el borde de la tapa y mové la muñeca. Accioná la descarga con la mano. Girá la canilla y poné el vaso bajo el chorro. En celular tocá o arrastrá sobre la llave para regular el agua.
- **Objetos.** Apoyá despacio el café, acercate la bombilla a la boca o probá agarrar una maceta. Los vidrios preparados se rompen con impactos fuertes. Usá **Devolver** para un objeto y **Restablecer objetos** para el conjunto. En grupo hace falta permiso para restablecer.
- **Espejo y pruebas.** Activá **B → Voz en espejo** en solitario para que la boca siga tu voz. **B → Rendimiento** muestra los FPS de la aplicación y los píxeles por ojo.
- **Grupo.** El micrófono empieza apagado. Los demás ven los movimientos de cabeza y brazos y las jugadas de pool. En primera persona ves tus manos y en el espejo ves tu avatar. El acceso a Obelisk Sky queda deshabilitado durante la sesión de VR.

Para probar con dos clientes, relés locales y un visor simulado, ejecutá `npm run build:multiplayer` y `npm run test:webxr`. El ensayo comprueba ambos ojos, ingreso Nostr con una clave de ensayo, espejo, dibujos, lanzamiento, puertas, poses compartidas, voz y pool. La fluidez y la comodidad se evalúan en el visor físico.

## Ejecutar desde el repositorio

En Windows, abrí [Abrir La Crypta.cmd](<Abrir La Crypta.cmd>) para iniciar [La Crypta en tu computadora](http://127.0.0.1:5188/). Requiere Node.js 24 y las dependencias instaladas con `npm ci`. Dejá la consola abierta. **Entrar en grupo** usa la misma sala y las mismas asignaciones de avatares que la web desplegada. **Explorar a solas** abre el recorrido individual.

Mientras carga la casa podés elegir **Billar**, **Metegol**, **Fogón** o **Muro**. También podés cambiar de actividad desde la pausa. Para el primer tiro, hacé clic en el paño o usá **Tirar con la blanca**. En el metegol apuntá entre los jugadores. La jugada de metegol es local y la pelota vuelve a su lugar después de cada intento. **Agenda presencial** abre la [agenda de La Crypta](https://eventos.lacrypta.ar/) en otra pestaña.

Para iniciar sesión en la computadora con tu celular, elegí **Entrar en grupo → Conectar otra app Nostr**. Escaneá el QR desde una app de firma compatible con Nostr Connect (NIP-46) y aprobá la conexión y la firma. Si ya estás en el celular, tocá **Abrir en este dispositivo**. Si el QR vence, elegí **Conectar otra app Nostr** de nuevo.

**Entrar como invitado** crea una identidad temporal para jugar con otras personas. **Entrar con nsec** permite firmar localmente en HTTPS o localhost. La aplicación descarta la clave privada de la cuenta después de firmar y vuelve a pedirla para cada decisión de moderación.

Al recargar, La Crypta recupera la visita durante las cuatro horas originales. Guarda la autorización y la clave temporal de juego en `localStorage` cuando el navegador permite el almacenamiento y Web Locks. Solo una pestaña puede usar esa misma visita a la vez. En un equipo compartido, elegí **En la casa → Cerrar sesión** antes de irte.

El sonido de cada animal se escucha al entrar y al salir. Podés configurar los avisos de chat y micrófono por separado en **Sonidos multijugador**.

En **Lugares → Mesa de ideas · Café en el jardín**, tocá la mesa o presioná **E**. Cualquiera puede leer el cuaderno. Con tu cuenta de Nostr podés publicar ideas, comentar y votar. Si Naranja marca tu propuesta como implementada, recibís un aviso en el juego.

Naranja puede abrir el [panel de gestión local](http://127.0.0.1:5188/ideas.html) directamente o ir a `/ideas.html` en la web. Cada cambio de estado y de visibilidad requiere su firma. Ocultar una idea la retira de la vista pública del cuaderno. Los eventos firmados siguen en Nostr.

En [Cobros](http://127.0.0.1:5188/cobros.html), Naranja y Gorila pueden firmar un enlace de pago para una venta o un patrocinio. El comprador lo abre, se identifica con Nostr y paga una factura Lightning. El recibo confirma el cobro en Rizful. El detalle de los envíos se consulta en LaWallet. [Ruta y porcentajes del reparto](docs/payments-providers.md#cobros-comerciales-con-rizful)

Si tenés un animal asignado, abrí **En la casa → Restablecer objetos** y confirmá la acción. Para todos los participantes, los objetos que se pueden lanzar vuelven a su estado inicial, incluidos los que estén en la mano, en vuelo o rotos. Se conservan las puertas, las luces, el montaje y las partidas de billar. Con **R** también podés reponer un objeto roto por vez.

Para probar el multijugador con cuentas de ensayo, ejecutá `npm run lab` y abrí el [laboratorio local](http://127.0.0.1:5211/?multijugador=local). Elegí **Entrar en grupo**, escribí un nombre y pulsá **Usar cuenta de ensayo**.

En el laboratorio, **Top de zaps** consulta los recibos públicos del postnet por Internet. El cartel muestra **Conectando…** mientras inicia la consulta y vuelve a intentar la conexión si se corta. Los perfiles del ranking muestran la foto pública de Nostr cuando el navegador puede cargarla y una inicial en los demás casos. El muro muestra las firmas publicadas en Primal y nos.lol. Las firmas nuevas del laboratorio y sus eventos multijugador se envían a los relés locales.

Para compilar y servir La Crypta con el muro en la red local, usá los siguientes comandos.

```sh
npm ci
npm run build
npm start
```

`npm run dev` abre el modo de desarrollo de Vite en `http://127.0.0.1:5187/`. El directorio `public/` incluye la escena y las texturas que usa la compilación.

[Abrir el recorrido individual](http://127.0.0.1:5188/) · [Comparar con el video](review/Comparacion.pdf) · [Captura inicial](review/desktop.jpg)

En Windows, [Abrir recorrido individual.cmd](<tools/windows/Abrir recorrido individual.cmd>) usa Node.js y los archivos de `dist`. El recorrido funciona sin conexión externa. Se probó con Chrome, Node 24 y una GeForce RTX 3080 Ti. El visor requiere WebGL 2, texturas de al menos 6144 píxeles, renderizado HDR de coma flotante y aceleración gráfica. La descarga completa ronda los 140 MB con el video incluido. Conviene usar una computadora con GPU dedicada.

## Distribución inicial

La mesa de billar está en el **Comedor**. La mesa de comedor, el banco y las tres sillas quedan ocultos. El jardín arranca con el montaje activo y la tarima oculta. Podés quitar el montaje en Ajustes. El [plano de muebles](docs/world-entities.md) explica cómo editar esta distribución.

## Sillas

Elegí **Explorar** y acercate a una silla de la cocina. Apuntá a la silla, pulsá **E** y caminá hacia atrás para sacarla de la mesa. Mirá hacia abajo para arrastrarla o hacia arriba para levantarla. Mantené el clic derecho y mové el mouse para girarla. La rueda ajusta la distancia.

Pulsá **E** para soltarla. Para tirarla, mantené **F** o el clic izquierdo y soltá cuando tengas la fuerza deseada. Con la silla en la mano, **R** la devuelve a su lugar. En el celular usá los botones de la pantalla.

Hay 40 sillas con siete perfiles de tamaño, peso y rozamiento estimados. Las de oficina ruedan más lejos. De una pila siempre sale la de arriba. Retrocedé hasta separarla antes de soltarla o volverá a la pila.

## Chimenea y baño del piso 1

Entrá a [Velas de la chimenea](http://127.0.0.1:5188/#velas) y elegí **Explorar**. Empezás apuntando a *Burn the Fiat*. Podés agarrar cada una de las cinco velas con **E**, girarla con el clic derecho, apoyarla con **E** y lanzarla manteniendo y soltando el clic izquierdo. En celular usá los botones de la pantalla.

Las nueve figuras de Tamagostrich se mueven con los mismos controles. Apuntá al animal o a su base y presioná **E** para llevarlo. Volvé a presionar **E** sobre una superficie plana y libre para apoyarlo. **G** lo suelta y **R** lo devuelve a la repisa mientras lo tenés en la mano. Las figuras conservan la base y quedan enteras al caer.

Las velas están tapadas. El vidrio puede romperse con un golpe fuerte y dejar la cera sólida, la tapa de madera y siete piezas de vidrio. Con la mano vacía, **R** o **Reponer vela** restaura una por vez. Si hay varias rotas, acercate al lugar del impacto o al lugar original en la repisa para elegir la más cercana.

Elegí **Chimenea** en el menú del recorrido. Con la flecha derecha pasás por la [Kodak Ektar H35N](review/piso1-ektar.jpg), la [vela Burn the Fiat](review/piso1-vela.jpg), el [guardachispas](review/piso1-guardachispas.jpg), el baño de cortesía y los [stickers del baño](review/piso1-stickers.jpg). Elegí **Explorar** para caminar desde el ambiente de la vista actual.

Las proporciones se estimaron a partir de las cinco fotos y las medidas del modelo. Los cuatro rótulos de vela que solo se ven en la [toma general](review/piso1-chimenea.jpg) tienen menor resolución. Para regenerar las texturas usá `node tools/reference-maps.mjs halloween velas ektar fiat floron calcos`. Después de compilar, `node tools/mantel.mjs` revisa las vistas en Chrome y actualiza las capturas.

## Cocina

Entrá a la [cocina del primer piso](http://127.0.0.1:5188/#cocina). Las flechas recorren **Cocina**, **Pileta de entrada**, **Cocina del fondo** y **Barra y hornos**. Elegí **Explorar** para caminar.

Desde la [pileta de entrada](review/cocina-ventana.jpg) y las [ventanas del fondo](review/cocina-ventanas-fondo.jpg) podés mirar al patio y al jardín. Para abrir o cerrar la [puerta de ocho vidrios](review/cocina-cerrada.jpg), mirala y pulsá **E** o tocá el aviso. Abre hacia el [pasillo](review/cocina-pasillo.jpg). Entre los dos sectores de la cocina queda [solo el marco](review/cocina-marco-interior.jpg), con paso libre en ambos sentidos.

La distribución se estimó a partir de las fotos y videos del 15 y el 20 de diciembre de 2026. El mobiliario y las ventanas se editan en `src/kitchen.js`, sus materiales en `src/kitchen.glsl` y la antesala en `src/passage.js`. Si movés muebles, actualizá las colisiones en `tools/walk.py` y regenerá los mapas con `python tools/walk.py`. Para revisar las vistas y recorrer el paso en ambos sentidos ejecutá `node tools/kitchen.mjs`.

## Balcón del contrafrente

Con el lanzador principal en marcha podés [ver el balcón desde el jardín](http://127.0.0.1:5188/?foto=balcon) o [salir al balcón](http://127.0.0.1:5188/#balcon). El frente de ladrillo queda alineado con la pared de la cocina. Las medidas se estimaron a partir del modelo y los videos del 19 de diciembre de 2026.

`tools/pack.py` ajusta la losa, el piso y la baranda durante la exportación web. `tools/walk.py` ajusta la superficie transitable. Después de compilar, `node tools/balcon.mjs` comprueba las vistas y guarda las capturas en `review`.

## Calidad gráfica

### Diagnóstico para 60 FPS

Abrí la [prueba automática local](http://127.0.0.1:5188/?prueba30=1) o agregá `?prueba30=1` a la dirección de La Crypta. Mantené la pestaña activa durante 20 a 32 segundos después de la carga. El recorrido individual usa tu perfil actual y conserva tus preferencias. Si una zona queda por debajo del objetivo, compara el ritmo del navegador con la escena en pausa y el rendimiento de la zona a menor resolución. Si faltan tiempos directos de GPU también la prueba sin efectos finales.

Al terminar, usá **Copiar informe** o **WhatsApp**. Podés revisar el mensaje en **Informe técnico** antes de compartirlo. En WhatsApp elegís el destinatario y confirmás el envío. La [guía de diagnóstico](docs/rendimiento.md#diagnóstico-para-60-fps) explica cómo interpretar los resultados.

### Perfiles

[Rendimiento: mediciones, límites y reproducción](docs/rendimiento.md). Después de `npm run build`, usá `npm run bench:world` para medir la entrada, la recarga y cinco recorridos en calidad Alta. `npm run test:assets` verifica la geometría compilada, los índices de movimiento y el servidor HTTP.

Abrí **Ajustes → Calidad gráfica** desde el menú o al pausar el recorrido. El cambio se aplica en el momento y se guarda en ese navegador. **Restablecer** recupera el perfil recomendado y los demás ajustes iniciales.

| Perfil | Uso | Resolución interna | Efectos |
| --- | --- | --- | --- |
| Rendimiento | Menor carga gráfica | Hasta 0,36 megapíxeles en movimiento y 0,6 al frenar | Texturas de materiales a 1024 px, sombras locales y reflejos del entorno. Se omiten los reflejos en pantalla y los rayos volumétricos. |
| Equilibrada | Predeterminada en computadoras y celulares | Objetivo de 1,14 megapíxeles con un piso de 720p | Texturas completas, suavizado FXAA, reflejos en pantalla y luz volumétrica con menos muestras. |
| Alta | Máximo detalle | Hasta 3 megapíxeles | Calidad original con suavizado MSAA 4× y todos los efectos. |

**Equilibrada** simplifica los modelos al caminar, girar o mover puertas. Al detenerte recupera la geometría original. Con una ventana de 1470 × 776 a escala 2× dibuja a 1470 × 776 durante el recorrido. Adapta el tamaño a la proporción de la pantalla y conserva al menos 720 píxeles en el lado corto y 1280 en el largo dentro de los límites de WebGL. Podés [comparar las capturas](https://lacrypta.vercel.app/comparar.html).

Al iniciar en **Rendimiento**, el visor descarga las texturas de materiales en WebP de 1024 px. Si elegís Equilibrada o Alta, carga las originales antes de cambiar de perfil. Los tres perfiles requieren WebGL 2 y el mismo atlas de iluminación.

Al caminar, girar o mover una puerta, **Rendimiento** simplifica la geometría y limita la resolución interna a 360.000 píxeles y un píxel por píxel CSS. Al frenar, recupera el detalle y suaviza la imagen en seis cuadros. Los controles y los textos mantienen su resolución. También funciona si cambiás a Rendimiento desde Ajustes, sin recargar. La primera vez puede tardar un momento en preparar los modelos.

Si ya elegiste una calidad, el navegador conserva tu elección. **Restablecer** vuelve a Equilibrada. Para medir en tu PC, agregá `?fps=1` a la dirección y girá en el salón de billar o caminá por el jardín. El contador se oculta cuando el visor deja de dibujar.

## Probar en el celular

Conectá la PC y el teléfono a la misma red Wi-Fi. Ejecutá [Abrir recorrido individual.cmd](<tools/windows/Abrir recorrido individual.cmd>) y abrí en el teléfono la dirección que aparece junto a **Prueba en celular**. El parámetro `?fps=1` muestra los cuadros por segundo y el mayor intervalo entre cuadros durante el último segundo. Al detenerte, el visor termina de suavizar la imagen y puede dejar de dibujar para ahorrar batería.

Para buscar tirones, girá dos veces en el salón de billar y después abrí y cerrá el portón. Observá el pico en milisegundos mientras te movés. Todos los perfiles preparan los materiales y el índice de colisiones antes de entrar. Esto puede alargar la carga inicial. En Rendimiento también se reutiliza el mapa de sombras de la arquitectura al mover las puertas.

La cámara omite bloques de triángulos fuera de cuadro o completamente tapados por superficies opacas, incluidos los muebles y herrajes. Al girar desde el mismo punto se reutiliza la proyección sobre las paredes. Al caminar o mover una puerta se actualizan las comprobaciones afectadas. La pasada de profundidad conserva los vértices de las paredes en la GPU y actualiza únicamente los índices que necesita. Se mantienen los perfiles de resolución, texturas y efectos.

Si cambiás `house.bin`, `house.json`, el recorte de plantas o los materiales repetidos de `public`, ejecutá `npm run compact` antes de `npm run build`. El generador usa Chrome y meshoptimizer para actualizar `src/compact`. La compilación genera `dist/house.json` y las partes de la geometría en `dist/assets/`. Publicá el directorio completo, sin reemplazar esos archivos con los de `public`. Con la versión compilada, `npm run test:mobile-motion` comprueba el giro táctil, los niveles de detalle y la recuperación de la resolución en Chrome emulado. `npm run test:mobile` mide el costo de renderizado en la GPU de la PC.

- `npm run build` y luego `npm run test:mobile` miden ocho giros en Chrome con pantalla táctil emulada. El tiempo medido corresponde a la GPU y CPU de la PC.
- `npm run test:quality` comprueba los valores iniciales, el cambio de perfil, la rotación, la persistencia y el botón Restablecer.
- `npm run test:stutter` compara el primer giro con el segundo en cinco lugares y registra cuánto trabajo de sombras agrega cada puerta. La prueba sincroniza la GPU para medir cada cuadro individual. El campo `updatedBytesPerFrame` indica cuántos bytes por cuadro se actualizaron con `bufferSubData`.
- `npm run test:interaction-bench` mide en Chrome los tiempos de apuntar al frasco, sostenerlo, apoyarlo y soltarlo o lanzarlo. También cuenta las cargas de texturas durante dos recorridos de siete vistas. Los tiempos de giro miden el envío del cuadro desde JavaScript y excluyen la espera de la GPU.
- `node tools/shadow-check.mjs` compara el mapa de profundidad de las puertas con un renderizado completo al abrir y cerrar.
- `npm run test:visibility` compara los píxeles de todas las vistas en ambas orientaciones con y sin las optimizaciones de visibilidad.

## Community Call

[Guía de presentación, QR y moderación](CC.md) · [Muro en vivo](review/cc-signed.jpg) · [Firma desde el celular](review/cc-phone.jpg) · [Estrella de 10.000 sats simulados](review/cc-meteor.jpg)

El recorrido individual permite compartir la visita en la red. Para la transmisión, [CC por Internet.cmd](<tools/windows/CC por Internet.cmd>) genera un enlace público temporal. En el recorrido elegí **Muro de firmas** y **Cielo de zaps**. El QR de las capturas es de prueba. Usá el que aparece al abrir la web.

Al explorar, acercate a 2 metros o menos del muro y apuntá a la pared. Mantené **E** durante 0,6 segundos o tocá **Interactuar con el muro** en el celular. Elegí **Dejar mi firma** para dibujar, **Ver firmas** para consultar el archivo o **Salir** para retomar el recorrido. También podés abrir el muro y su QR desde el selector de ambientes.

## Recorrido

- Hacé clic en **Explorar**, caminá con **WASD** y girá con el mouse. Mantené **Shift** para correr. **Esc** pausa y libera el puntero. Podés consultar los atajos en **Ajustes → Controles de PC**.
- Para avanzar agachado, mantené **X** y presioná **W**. También podés tocar **C** una vez y volver a tocarla para levantarte. Agacharte baja la vista y reduce la velocidad sin cambiar las zonas transitables.
- **Ctrl** sigue disponible por compatibilidad. **Ctrl+W** puede cerrar la pestaña. Mientras mantenés Ctrl durante la exploración, el juego pide confirmación al navegador si intentás salir. En pantalla completa desde el botón del juego, también intenta capturar **W** si el navegador lo permite.
- Pulsá el nombre de la sala para elegir uno de los 44 puntos de partida. El panel superior permite ajustar la exposición, el campo visual, la sensibilidad y el volumen del ambiente. En pantalla táctil hay un control de dirección y otro de vista.
- Para ver los muebles y accesorios del video, buscá Café en el jardín, Rincón del balcón, Mesa de trabajo, Depósito, Cafetería y Afiches del comedor. El panel de fotos está en el hall. Las medidas son aproximadas y se reinterpretaron los diseños de los afiches y de la pizarra.
- Cambiá entre día y noche con **N** o desde Ajustes. En el selector están Muro de firmas, Escenario del jardín, Escalinata de calle, Portón de calle e Isotipo del frente. [Ver las 14 vistas de esta revisión](review/Recorrido.pdf).
- Saltá con **Espacio** o con el botón táctil **Saltar**. El salto llega a unos 47 cm si hay espacio libre.
- Elegí **Laptop del estudio** y hacé clic o tocá la computadora. Durante la exploración, mirala y usá **E** o clic para reproducir, pausar y reanudar el MP4. Al centrar la mirada durante la reproducción, la cámara se acerca. El sonido de la intro se ubica en la pantalla mediante Web Audio con HRTF. El MP4 se solicita al reproducir.
- El ambiente se activa con la primera interacción de exploración o reproducción. Combina viento, tránsito, aves diurnas, insectos nocturnos y el crepitar del brasero. El control **Ambiente** permite silenciarlo por separado.
- Probá caminar por el parquet y subir la escalera de madera, correr por el damero o alternar entre las lajas y el césped. Se distinguen siete superficies, con apoyos y aterrizajes según la velocidad. La opción de movimiento de cámara es independiente de las pisadas.
- En la oficina, abrí la puerta del balcón para escuchar el jardín. Dejá la laptop reproduciendo y recorré el salón y el hall. El ángulo de las hojas modifica la propagación del sonido. Los herrajes, las bisagras y los topes suenan en la posición de la puerta, incluso cuando se interrumpe el giro.
- [Ver las nuevas vistas](review/Detalles.pdf). También hay accesos directos al brasero, al neón del jardín, a la bandera de Gadsden y a los herrajes del comedor.
- Desde el hall del primer piso, la escalera de madera sube al palier. La escalera de servicio junto a la cocina baja al damero. El lavadero sale al patio inferior, que se comunica con el jardín.
- Acercate a una puerta interactiva y pulsá E, hacé clic o tocá el aviso. Si aparece «Dejá espacio para girar», retrocedé un paso.
- Para ir del damero al cuarto delantero, cerrá la puerta blanca del anexo y seguí por el corredor. El nuevo vano a la izquierda comunica con el cuarto. El portón de dos hojas y la puerta lateral conectan la cochera, la entrada exterior y el pasillo. La reja y el portón de calle también se pueden abrir. Para salir al balcón del frente, subí el escalón del estudio cuando las dos hojas hayan terminado de girar.

## Escena y decisiones visuales

La fuente es `../Taller/Recorrido/Rev15/La-Crypta-Rev15.blend`, escena 10, más las referencias de `Taller`. Se eligió la variante de billar. Los montajes de charla y del video son alternativos y no se superponen. El exportador evalúa los modificadores y agrupa la exportación web en 1.574 grupos espaciales. La malla base usa 5.878.843 triángulos, 173 definiciones de materiales, los UV del parquet y los cinco juegos de mapas de Poly Haven con el cielo HDR. Limita la subdivisión en curvas y biseles pequeños. La escena web permite accionar 34 hojas en 29 conjuntos con sus herrajes y eleva el césped y las plantas del patio para compensar el cambio de cota del modelo. Los archivos originales se leen en sesiones de Blender sin guardar cambios.

El mural y las firmas se redibujaron a partir de las referencias. El neón, las rejas, la herrería, el mobiliario de exterior y las placas se completan en Three.js sobre la malla base. El modo nocturno ajusta la luz precalculada de día mediante el shader y añade iluminación localizada al frente y en el jardín. Las sondas de reflexión conservan la escena diurna.

Las medidas, algunas divisiones y los edificios vecinos son aproximados. La hora y dirección del sol se eligieron para mostrar la entrada de luz al frente. El proyecto original combina referencias de fechas diferentes. En la comparación del salón, el video muestra un montaje distinto del de la web. Se evaluaron las imágenes junto con la [demo de Afterlight](https://afterlight-piscine-des-ormes.openai.chatgpt.site/) como referencia visual de iluminación y cámara. No se reutilizaron sus modelos ni su código.

## Cómo se forma la imagen

1. Cycles con OptiX sobre la RTX 3080 Ti calcula la luz difusa directa e indirecta con 512 muestras, hasta seis rebotes difusos y ocho totales. El atlas de 6144 × 6144 combina 37.553 proyecciones planas y 1.290.800 muestras agrupadas para detalles. Open Image Denoise filtra las superficies grandes en HDR antes de codificar el PNG. Los bordes toman el color del punto cubierto más cercano. Las piezas móviles conservan sus coordenadas de iluminación y quedan fuera del cálculo de sombras fijas.
2. Una segunda pasada de Cycles calcula las sombras propias de los muebles sobre sus coordenadas exclusivas. Se integran en el mismo atlas sin dejar siluetas en el piso al moverlos. La escena estática se usa para renderizar 20 panorámicas EXR de 1024 × 512 a 96 muestras. Se codifican para WebGL con rango ampliado. El shader aplica corrección de paralaje por ambiente, Fresnel y distribución GGX. Los reflejos locales se complementan con trazado en pantalla y una aproximación de las aberturas del lavadero y de la oficina.
3. El render usa mapas de albedo, rugosidad y normales obtenidas del desplazamiento, luz de ventana con sombras filtradas y dispersión volumétrica integrada hasta la primera superficie. Hay oclusión de contacto en pantalla, exposición automática, resplandor, curva AgX, viñeta y grano. Con la cámara quieta integra 16 muestras subpíxel y deja de redibujar cuando el humo y el video están fuera de vista.
4. La navegación usa un volumen de colisiones discretizado cada 4 cm, con varias alturas por celda, radio horizontal de 20 cm, altura de ojos de 1,56 m y transición suave entre escalones.

El modelo combina sectores fijos con hojas móviles y colisiones por segmento. La luz que entra al abrir las puertas se aproxima en el shader. La iluminación de la arquitectura y del mobiliario se recalculó con Cycles. Las sombras solares se actualizan al girar las hojas. En la recepción, los accesorios, la ventana decorativa y la lámina generada para la web reinterpretan la referencia. Las placas tienen motivos gráficos sin enlaces. Las sondas y los reflejos en pantalla aproximan los reflejos fuera de cámara. Puede haber pequeñas discontinuidades en superficies curvas, vidrio, bordes o vegetación. Los materiales procedurales de Blender se adaptaron a GLSL. El balance de luz de varios ambientes incluye ajustes locales según el video. La calidad en equipos móviles físicos no fue medida.

## Botellas, termos y bidones

Mientras caminás, el punto central marca dónde apuntás. Si podés agarrar un recipiente, la mira se abre y aparece un reflejo suave en el borde del objeto seleccionado. Al levantarlo, las indicaciones pasan al pie de la pantalla en PC y a la parte superior en celular.

Apuntá a un envase de la cocina, el palier o el lavadero. Usá **E** o clic para agarrarlo. El movimiento de la mano tiene inercia según el peso. Podés empujar otros recipientes sin soltar el que llevás. Las paredes y los muebles limitan hasta dónde llega.

| En la mano | PC | Celular |
| --- | --- | --- |
| Acercar o alejar | Ruedita del mouse | Tocá **Girar** y ajustá la distancia |
| Inspeccionar | Mantené el clic derecho y mové el mouse | Tocá **Girar**, arrastrá y tocá **Listo** |
| Apoyar de pie | Apuntá a una superficie libre y pulsá **E** | **Apoyar** |
| Soltar en el aire | **E** sin una superficie al alcance | **Soltar** |
| Dejar caer | **G** | **Soltar** |
| Lanzar | Mantené el clic izquierdo o **F** y soltá | Mantené **Tirar** y soltá |
| Volver al origen | **R** | **Devolver** |

Al preparar un lanzamiento, las indicaciones se ocultan y el círculo de la mira muestra la fuerza. Se vuelve dorado al llegar al máximo en 0,95 segundos. Un toque breve da un lanzamiento suave. Si la superficie es demasiado angosta o el lugar está ocupado, conservás el objeto en la mano.

Los 21 envases conservan su volumen al girar. Se calcula el nivel de líquido según la forma, la orientación y la aceleración de cada uno. Las oscilaciones se amortiguan después de cada golpe. La simulación funciona en todos los perfiles de calidad. Los envases permanecen cerrados.

## Frasco de la barra

Abrí la [vista del frasco](http://127.0.0.1:5188/#frasco) para empezar frente al frasco con tapa de cobre, detrás de las tres botellas. [Ver captura](work/bottles-qa/frasco-barra.jpg).

Usá **E** para agarrarlo, **G** para soltarlo y **F** para tirarlo. Probá soltarlo desde poca altura sobre la mesada, o apuntá al piso y lanzalo para ver cómo se rompe. Mientras lo sostenés, **R** lo devuelve a su lugar. Si se rompe, **R** lo repone y retira los restos. En el celular aparece **Reponer frasco** cerca del impacto o de la barra cuando tenés las manos libres.

El peso estimado es de 780 g, con la tapa y el contenido sólido incluidos. El golpe depende de la velocidad perpendicular a la superficie y de la masa del objeto que choca con el frasco. En `src/jar-physics.js` se ajustan los umbrales de rotura. La tapa, el contenido, la base y los 14 fragmentos de pared chocan con el entorno y los envases. Para limitar el costo en celulares se omiten los choques entre los propios restos.

## La taza y los dos dispensadores

En la cocina o en el palier, apuntá a los grifos y usá **E**, clic o **Llenar con agua**. Si la taza vacía quedó lejos, aparece en la bandeja. También podés traerla desde **Café caliente**. El agua es gratuita. El espresso sigue asociado a un pago confirmado en el postnet.

Después de la carga, volvé a usar **E** para retirar la taza. Podés acercarla y girarla como los demás objetos. **F** toma un sorbo y **G** deja la taza en una superficie cercana. **E** prioriza el llenado si apuntás al dispenser con la taza vacía. En otro lugar la apoya o la suelta. **R** la devuelve a la bandeja de la cafetera. Para lanzarla, mantené el clic izquierdo o **Tirar** y soltá. Si se vuelca en vuelo, se vacía. Cada dispensador consume agua de su propio bidón. Si lo sacaste, apuntá al equipo y usá **Reponer bidón**. Si se agotó el agua, usá **Cambiar bidón**.

La porcelana suena en el punto de contacto. Compará la mesita de madera de la cafetería, la rejilla del dispenser y una zona despejada del vidrio de **Café en el jardín**. La detección de apoyo se ejecuta al colocar la taza. El vapor del espresso sigue el viento y la apertura de las puertas cercanas.

### Simulación de líquidos

Podés abrir directamente la cafetera con `#cafe` o el dispenser con `#dispenser` al final de la dirección. En **Alta** y **Equilibrada**, la superficie del agua y del espresso responde al impacto de los chorros, la gravedad, la inclinación y la aceleración de la taza. El caudal y el tiempo de caída determinan el llenado. La cocina se abre con `#cocina`.

La simulación aproxima la superficie con ondas de gravedad y tensión superficial sobre una malla circular. El cálculo de volumen usa el perfil interior de la taza. Se mantienen los tres sorbos y el líquido se limita al borde, sin derrames fuera de la taza.

**Rendimiento** usa una animación simplificada para la taza y los chorros. También se usa automáticamente si el navegador informa hasta cuatro procesadores lógicos, hasta 4 GB de memoria o renderizado por software. Si el promedio cae por debajo de 24 FPS durante 2,5 segundos de renderizado continuo, la taza y los chorros pasan a la animación simplificada hasta cambiar de perfil o recargar la página. El resto de la calidad gráfica se mantiene. Podés comprobar el modo en la consola con `crypta.cafe.physics` y ejecutar las pruebas con `npm test` y `npm run test:cup`.

## Acústica

Para escuchar música en el garage, elegí **Música del garage** y entrá a **Explorar**. Apuntá a los botones de la pantalla y usá E, clic o el gatillo. La barra permite saltar a otra parte de la pista. El sonido sale de la notebook y atraviesa puertas y pisos. La [lista de pistas](Música/README.md) se arma al compilar y se puede servir con el resto de los archivos estáticos.

Cuando el escenario esté visible, elegí **Escenario del jardín**, apuntá a la tarima y usá E, clic o toque para iniciar o detener [la pieza original](review/Escenario.wav). Dura unos 40 segundos y termina en silencio. Podés alejarte hacia la casa para escuchar la atenuación y el filtrado de las puertas. Reproducir la intro de la laptop apaga la música del escenario. Iniciar la del escenario pausa el video. El control **Música** regula las piezas nuevas y es independiente de **Ambiente** y del video de la laptop del estudio.

De noche, al explorar el jardín, después de nueve segundos de quietud aparece una armonía breve. Se extingue al caminar y no se repite mientras sigas quieto. El Obelisco de mesa al encenderse y la moneda al sostener la mirada de cerca tienen motivos propios que suenan una vez por visita. Los descansos del viento y los cantos permiten escuchar el tránsito, el fuego y los pasos.

En **Ajustes > Mezcla de ambiente** podés regular Pasos, Objetos y juegos, Máquinas y Exterior. Probá saltar cerca del cristalero, abrir las puertas hacia el jardín o dejar el lavarropas en marcha y volver por el damero. Usá E o el botón táctil para iniciar o detener el ciclo, patear en el metegol o avivar las brasas.

En **Explorar a solas**, el taco suena con madera y la tronera responde con cristal. El bronce indica que un mecanismo se activó. Abrí la puerta principal, la del comedor y la salida al jardín para oír el aire al completar el paso. Probá **Ajustes > Tocar con los pasos** para jugar con los cambios de superficie y los saltos. La alfombra deja un silencio. La [guía del instrumento](docs/sonora/README.md#tocar-la-casa) explica las demás relaciones.

El recorrido usa siete bancos locales de Sound. Al entrar se cargan dos. Las fuentes espaciales se escuchan a través de las aberturas y las reflexiones cambian al cruzar de ambiente. Si cambia la arquitectura, revisá los enlaces de `src/acoustics.js`, los perfiles de `src/room-audio.js` y las 54 lajas de `src/pavers.json`.

Consultá el [catálogo, la auditoría y las mediciones](docs/sonora/README.md). Para comparar materiales, salas y dirección con auriculares, abrí [Escucha.html](docs/sonora/Escucha.html) en el navegador. Funciona sin servidor.

## Desarrollo y reconstrucción

Para las pruebas de navegador, instalá Chrome Headless Shell con `npx playwright install chromium --only-shell` después de instalar o actualizar Playwright. Usá `launchTestBrowser()` de [tools/test-browser.mjs](tools/test-browser.mjs) en las pruebas nuevas. En Windows, una ventana oculta puede limitar el cursor físico. Por eso el lanzador simula la captura y la liberación del puntero dentro de cada documento. El recorrido interactivo y las pruebas en otros sistemas conservan la captura nativa. Para verificar el límite del cursor antes, durante y después de la captura en Windows, ejecutá `node --test tools/pointer-lock.test.mjs`.

- Después de comprimir la casa, `node tools/chair-data.mjs` identifica las sillas del modelo original. Luego `python tools/nav.py` y `python tools/walk.py` regeneran los mapas de movimiento sin obstáculos fijos en esas posiciones. `tools/rebuild.py` incluye estos pasos.
- Después de compilar, `npm run test:chairs` comprueba el agarre, el giro, el paso libre al mover la silla, el lanzamiento, las pilas y los controles táctiles emulados en Chrome. Guarda las capturas en `work/chairs-qa`.

- `npm ci` instala las dependencias de desarrollo. `npm run dev` abre el servidor de Vite en el puerto 5187.
- `npm test` incluye pruebas de pisadas, aterrizajes, puertas bloqueadas y comunicación entre ambientes. `npm run test:audio` usa Chrome y el puerto 5196 para medir la señal a 48 kHz, las transiciones del balcón, la reverberación y el silencio con Ambiente en cero.
- Después de compilar, `npm run test:music` usa Chrome y los puertos 5194 y 5195. Exporta `review/Escenario.wav` sin atenuación espacial y comprueba los silencios, los motivos, la prioridad de la laptop, la quietud nocturna y los controles táctiles en la versión compilada.
- `npm run test:bottles` abre Chrome en el puerto 5193 después de compilar. Verifica el acceso a los 27 recipientes, la caída, rotura y reposición del frasco, el lanzamiento y la recuperación de un termo, los dos niveles de agua y los controles táctiles. Guarda capturas en `work/bottles-qa`.
- `npm run test:candles` comprueba la selección, el agarre, el apoyo en la repisa, la rotura y la reposición. Las capturas de Chrome en escritorio y celular emulado quedan en `work/candles-qa`.
- `npm run test:figurines` prueba el agarre y la devolución de los nueve animales, el giro, el apoyo y el lanzamiento en escritorio y celular emulado. Guarda capturas en `work/figurines-qa`.
- `npm run test:controls` prueba el teclado en Chrome, incluida la transición entre correr y agacharse, el salto, la pausa, la reanudación y el manejo del frasco y la taza. Guarda capturas en `work/controls-qa`.
- `npm run test:cup` usa Chrome y el puerto 5192 después de compilar. Prueba el trayecto de la cafetera al dispenser con el controlador de movimiento, la oscilación, los sonidos de las superficies y la recarga con teclado y pantalla táctil emulada. Las capturas quedan en `work/cup-qa`.
- `npm run test:benchmark` usa el puerto 5197 y la versión compilada. Guarda cuatro capturas en `work/bench-current` y mide 540 cuadros con movimiento, salto y audio. Para comparar una compilación anterior, usá `npm run test:benchmark -- ruta/a/dist-anterior`. Sus capturas se guardan en `work/bench-reference`.
- `npm run build` genera los estáticos en `dist`. `npm start` sirve esa carpeta por el puerto 5188. Reiniciá el servidor después de compilar para actualizar su lista de recursos.
- `npm test` recorre la red desde el hall, reproduce siete rutas con el controlador real y verifica las colisiones y los cruces en ambos sentidos. Con el puerto 5190 libre, `node tools/passages.mjs` comprueba las puertas y captura los accesos en Chrome. `node tools/upper.mjs` captura los ambientes revisados en `review`. Con el servidor de producción activo, `npm run test:browser` verifica la captura del mouse, WASD, pausa, selector, controles y una pantalla móvil emulada.
- `node tools/qa.mjs 4 10 12 13 20 27 29 46` actualiza capturas. En PowerShell, `node tools/qa.mjs (1..49)` cubre las 48 vistas del recorrido más la fachada. `node tools/review.mjs` genera el PDF con los fotogramas locales. Los generadores de PDF usan Chrome instalado.
- `node tools/media.mjs` mide la señal estéreo antes y después de girar la cámara, prueba reproducción y salto y captura la laptop. `node tools/changes.mjs` y `node tools/album.mjs --changes` generan el resto de las capturas y el PDF de detalles.
- `node tools/reference.mjs` genera 14 capturas en Chrome. `node tools/album.mjs` las reúne en un PDF.
- Para recalcular desde el modelo en esta PC, instalá NumPy, Pillow y opencv-python-headless en el Python de sistema y ejecutá `python tools/rebuild.py`. El proceso escribe derivados en `work`, `public` y `dist`. Necesita Blender 4.5, la RTX 3080 Ti, varios GB libres y el árbol original de Taller. El valor predeterminado es la instalación de Blender en Program Files. Se puede configurar con BLENDER_EXE y BLENDER_SHARED. El script no se necesita para explorar la casa.
- Si solo cambiaste las luces y conservás en `work/` la exportación y el atlas UV de esa misma casa, ejecutá `python tools/rebuild.py --lighting`. Recalcula `radiance.png` y las sondas de reflexión, y compila la web con las nuevas versiones de caché. Conserva la geometría, las colisiones y los mapas de materiales.
- Texturas de Poly Haven documentadas en `Taller/Notas.md`. Las licencias del diseño de la bandera, Three.js y meshoptimizer están incluidas en `public/THIRD-PARTY.txt`.
