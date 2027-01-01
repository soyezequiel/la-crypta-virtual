# Modo Director local

## Abrir una sesión

Desde la carpeta CryptaWeb en Windows, elegí uno de los dos accesos.

- **Director PC.cmd** abre en el navegador la sesión local activa, incluso si la iniciaste desde las Quest. Si el puerto está libre, compila el juego e inicia una sesión nueva. Elegí **Explorar** y pulsá **F8**.
- **Director Quest.cmd** usa la sesión activa o inicia una nueva. Abre el enlace en la computadora y en el navegador de las Quest 3. Conectá el visor en modo desarrollador por USB o usá la conexión inalámbrica de ADB que ya tengas autorizada. Mantené esa conexión activa. Seleccioná **Entrar en VR · Director local**. Si solo dice «Entrar en VR», estás en la versión común.

También podés ejecutar `npm run director` o `npm run director:quest` y abrir en la PC el enlace que muestra la consola. Cada sesión nueva genera una clave privada. Si cambiaste el código, cerrá la sesión y abrí cualquiera de los dos accesos para recompilar. Cerrá la sesión anterior con Ctrl+C o con Cerrar Director.cmd antes de iniciar otra. Para volver a abrir después de reiniciar, usá el nuevo enlace. Si el permiso de voz interrumpe la primera grabación en el visor, aceptalo y volvé a mantener A.

La aplicación usa un servidor HTTP en 127.0.0.1, puerto 5196. ADB vincula ese mismo puerto del visor a través de la conexión de depuración autorizada. El backend exige la clave de la sesión, comprueba host y origen y solo sirve archivos de la compilación local y adjuntos de las notas. El juego local arranca en solitario. Las conexiones a relés, proveedores de pago y otros servicios externos quedan deshabilitadas o bloqueadas. No expongas este puerto por túnel o red ni compartas la dirección de la consola. Los archivos quedan en tu cuenta de Windows, sin cifrado adicional.

## Anotar

Recorré normalmente la casa. Al detectar un problema, pulsá F8 o B en el control derecho. Y abre el menú general del juego. Se conserva la trayectoria de hasta los últimos diez segundos disponibles al abrir el modo o el menú. Así el tiempo que tardás en dibujar y hablar no reemplaza el movimiento del problema. Para tomar otra muestra caminando, salí del modo y volvé a abrirlo cuando veas el error.

| Acción | PC | Quest |
|---|---|---|
| Entrar | F8 al explorar | B del control derecho |
| Punto o trazo | Clic o arrastrar | Gatillo corto o sostenido |
| Mostrar un objeto | — | Mantené el botón lateral de cualquiera de los mandos para agarrar. Soltalo para dejar el objeto. |
| Herramientas | Selector Dibujo | X → Herramientas |
| Marcar el menú del juego | — | Y abre el menú. Dejalo en la página que quieras señalar y pulsá B. |
| Comentar tu cuerpo | — | X → Herramientas → Mano izquierda, Mano derecha o Cuerpo y brazos |
| Revisar arreglos | F9 → Revisar cambios | X → Revisar cambios |
| Deshacer | Ctrl + Z fuera del texto | Toque corto de B con trazos |
| Grabar voz y video y guardar al soltar | Mantener M fuera del texto, o mantener Voz y video | Mantener A |
| Escribir | Enter guarda y Mayús + Enter hace un salto de línea | Usar la voz |
| Guardar sin voz | Enter o Guardar | X → Guardar |
| Revisar | F9 o Notas | X → Siguiente nota o Nota anterior |
| Reproducir | F10 o Reproducir | X → Trayectoria |
| Salir | F8 o Escape | B sin trazos. Con trazos, mantené B durante 0,75 s para descartarlos. También podés usar X → Salir del modo. |

En Quest podés entrar con **B** sin soltar lo que ya llevás. Para mostrar un problema con un vaso, sostenelo con el lateral izquierdo, marcá con el gatillo derecho y mantené **A** para grabar. Podés agarrar, mover y soltar objetos durante la grabación. Si seguís apretando el lateral al guardar, conservás el objeto al volver al juego.

Al pulsar B sobre el menú de VR, el Director deja una copia fija para dibujar con el gatillo. El guardado adjunta el menú a la captura marcada e identifica el panel como tema de la nota. Las pantallas de acceso y las confirmaciones con QR quedan fuera de esta función. Para comentar un gesto, elegí la parte del cuerpo en Herramientas y mantené A mientras lo hacés. Soltá A para guardar.

En el menú general, **Ajustes** abre los controles de imagen, mundo, sonido, voz y cámara. Los valores indicados como PC se aplican fuera del visor. Para medir el rendimiento, elegí **Rendimiento → Recorrido → Comenzar** en solitario. Sentate físicamente y dejá al personaje de pie con las manos libres. Mantené la mirada al frente. B interrumpe la prueba y te devuelve al origen. **Último informe** muestra el resultado guardado en ese navegador. Si se interrumpe antes de terminar el primer ambiente, se conserva el informe anterior.

Elegí **Flecha**, **Medir**, **Quitar zona**, **Extender**, **Mover**, **Girar** o **Escala** y arrastrá desde el objeto. Medir calcula la distancia recta en metros entre dos impactos. Para mover en profundidad usá los botones de ±10 cm sobre la normal. Girar y Escala usan el desplazamiento lateral desde el punto marcado. La copia translúcida representa el cambio propuesto. El original sigue en su lugar. Al guardar quedan las matrices de partida y propuesta, o los puntos y distancia. Deshacer elimina el último cambio. En Quest volvé al menú principal desde Herramientas para elegir otra acción.

Al guardar una nota o respuesta fuera de la revisión, volvés al juego apenas se toman las capturas. El Director prepara las imágenes en paralelo con la validación del audio. Cuando la PC confirma el guardado, aparece una etiqueta verde con el número de la nota durante cuatro segundos en la marca. Si grabaste sin marcar, aparece delante tuyo. Los cambios de estado como **Aprobado** mantienen la revisión abierta. Si falla el guardado, se conserva el borrador para reintentar.

El cursor queda libre en PC. En Quest podés apuntar con cada control y mover la cabeza. Para seleccionar una nota también podés pulsar su marcador de color. El menú de X tiene controles de reproducción, captura, audio, geometría y revisión. **Nueva** descarta el borrador y desvincula la selección. Con una nota seleccionada, otra grabación o un comentario vuelven a abrirla y se agregan al historial. Los marcadores se ven en el modo de revisión y pueden superponerse a objetos o paredes. La acción **Geometría** muestra los triángulos registrados por el trazo.

Durante la grabación de voz se guarda también un video de la escena con los trazos y el audio del micrófono. En PC se captura el lienzo del juego y en Quest la vista de un ojo. No se graban el escritorio, otras pestañas ni la cámara del dispositivo. Mientras explorás, se conserva en memoria una vista previa muda de hasta diez segundos y 12 MB. En PC usa hasta 640 px y 8 cuadros por segundo, en Quest hasta 448 px y 6 cuadros por segundo. Se empieza de cero al entrar, al salir o al interrumpirse la sesión. Puede ser más corta o faltar si no hay suficientes cuadros o el navegador no ofrece VP8. Al soltar el botón se detienen la voz y el video. Una vez capturada la ubicación, podés seguir recorriendo mientras se guardan los archivos en la PC. Si falla el guardado, el Director vuelve al borrador para reintentar. Si el motor de audio y el navegador lo permiten, se guardan por separado el sonido del juego y la mezcla con la voz. En Quest elegí **X → Evidencia** para abrir los archivos de la nota y repetí la opción para ocultar la imagen. En PC abrí **F9 → nota → Ver video** para reproducir cualquier toma, incluidas las de Quest. Si el navegador no puede grabar video se guarda solo la voz y aparece un aviso.

El micrófono solo se solicita al empezar a grabar. Límite de dos minutos por mensaje. Al soltar, el Director espera los últimos paquetes y comprueba que el audio se pueda reproducir y tenga señal. Si falla la pista independiente, intenta usar la voz del video. Si ambas fallan, conserva el dibujo y el texto y te pide volver a grabar. Esperá la confirmación del número de nota. Si falla el guardado, mantené el modo abierto y reintentá con Guardar. Si falla la transcripción, se conserva el WebM y podés reintentar desde el historial en PC.

## Revisar y repetir

Las notas pasan por **Pendiente**, **Analizado**, **En progreso**, **Para revisar**, **Aprobado** o **Reabierto**. **Revisar cambios** recorre las que están para revisar. Te lleva al lugar, muestra la descripción y permite consultar la captura original, aprobar, marcar **Sigue mal**, responder por voz o saltar al siguiente caso. Una respuesta reabre la nota. Las relaciones se calculan por objeto o cercanía entre las marcas (menos de 55 cm), incluso para notas anteriores con coordenadas. No fusionan el historial. PC y Quest comparten los mismos datos. Las novedades se consultan cada cuatro segundos con el modo abierto.

En PC elegí una nota para escucharla, ver la captura, regresar a la ubicación o reproducir el recorrido. Usá la barra de tiempo, pausa, fotograma anterior y siguiente o las velocidades 0,25×, 0,5×, 1× y 2×. Escape detiene la reproducción. La vista externa muestra la cabeza, los controles registrados y el recorrido. En VR se usa una maqueta y la cámara sigue respondiendo a la cabeza.

Las trayectorias guardan posición, orientación, dirección, controles, eventos, tiempos, velocidad, FOV y proyecciones por ojo en VR. El tiempo de render registrado mide el trabajo de envío de la CPU. La captura de Quest corresponde al primer ojo. En las nuevas notas se agregan entradas, posturas, choques, tiempos de cuadro y CPU, llamadas de dibujo, triángulos, nombres visibles y errores recientes. GPU y memoria dependen del navegador. Los datos de XR incluyen seguimiento y rendimiento. La reproducción aplica temporalmente las poses disponibles de puertas, objetos, canillas, billar y metegol y la iluminación. En PC intenta restaurar también la calidad y exposición. El estado del mundo se muestrea cada 100 ms. La reproducción es aproximada y no ejecuta acciones grabadas. Las notas anteriores usan solo lo que registraron en su momento. La física, el movimiento de objetos, las sombras, el rendimiento real y el estéreo pueden variar. Los trazos se guardan en coordenadas del mundo, con referencias locales y triángulos cuando hay impacto.

## Datos y revisión con Codex

La compilación privada está en `%LOCALAPPDATA%\CryptaWeb\Director\site`. Las notas quedan en `%LOCALAPPDATA%\CryptaWeb\Director\feedback\ID`. Cada carpeta conserva contexto.json con los cambios y archivos numerados por evento. Los JSON espaciales incluyen versión, muestras y trazos. Los JPG contienen las capturas. Por ejemplo, para el primer evento, `0.video.webm` es el video con voz, `0.webm` es la pista de voz independiente y `0.txt` es su transcripción. Si se usó la voz del video como respaldo, el evento indica `audioFromVideo` y la transcripción y la reproducción usan directamente `0.video.webm`. Los archivos se conservan al recompilar. Para eliminar una grabación o nota, cerrá el servidor y gestioná su carpeta local.

Las tomas nuevas pueden incluir `0.before.webm`, `0.game.webm`, `0.mix.webm` y las capturas `0.clean.jpg`, `0.objects.jpg`, `0.collision.jpg` y `0.depth.jpg`. La última muestra distancias aproximadas, con los objetos cercanos más claros. Usa la profundidad del propio fotograma y recurre a rayos si esa lectura falla. En colisiones, la grilla verde indica paso posible y la roja marca obstrucciones o falta de piso. Un contorno cerrado también busca candidatos por dentro. El JSON guarda los candidatos, materiales y referencias de código cuando se conocen. Verificá las identidades derivadas si cambió la geometría.

Pedile a Codex «Procesá las notas pendientes del Modo Director» o usá `$feedback-crypta` en el proyecto. La aplicación no ejecuta órdenes a partir de los mensajes. El flujo está en [.agents/skills/feedback-crypta](../.agents/skills/feedback-crypta/SKILL.md).

```powershell
npm run director:notes -- list
npm run director:notes -- show 014
npm run director:notes -- retry 014
npm run director:notes -- state 014 "En progreso" "Revisando la pared"
npm run director:verify -- 014 antes
# Después de corregir, usá los mismos fotogramas
npm run director:verify -- 014 despues
npm run director:notes -- state 014 "Para revisar" "Corregí el material" "C:\ruta\captura.jpg" "npm test" HEAD
```

La comparación usa cinco muestras de la última trayectoria de la nota. Podés indicar índices concretos al final, por ejemplo `014 antes 0 12 30`. Admite varios números separados por coma o `todos`. Cada ejecución compila una copia privada independiente. En `%LOCALAPPDATA%\CryptaWeb\Director\comparaciones\ID\evento` quedan imágenes PNG y JPG, las diferencias resaltadas y `frames.json`. El informe registra cambios de piso y posibles obstrucciones en las posiciones muestreadas. Compara las medianas de cinco cuadros y avisa ante aumentos mayores al 25 % en llamadas o triángulos, o al 25 % más 2 ms en tiempos. La iluminación y el movimiento pueden cambiar píxeles entre dos ejecuciones. Revisá visualmente las diferencias. Estos indicadores de PC no certifican el rendimiento físico en Quest ni aprueban notas.

Para adjuntar pruebas y archivos de un commit, pasá el resumen de las pruebas y una referencia de Git después de la captura. Usá `-` en lugar de la ruta si no hay JPG. Si omitís la referencia se usa HEAD. El comando registra los datos que le pasaste y consulta Git. No corre los comandos escritos en el resumen.

## Dependencias y pruebas

El servidor usa Node y las dependencias de CryptaWeb. Para el visor busca `DIRECTOR_ADB`, la carpeta platform-tools de Director, el SDK de Android o adb en el PATH. Para la transcripción usa Python 3.12 en Windows y faster-whisper con el modelo multilingüe small ya descargado. Las variables `DIRECTOR_PYTHON` y `DIRECTOR_MODEL` permiten elegir otro ejecutable y modelo local. No se descargan modelos al guardar una nota.

```powershell
npm run test:director
node tools/director/start.mjs --build
node tools/director/browser.mjs
npm run test:xr-round2
```

Las pruebas de navegador usan WebXR simulado, micrófono de prueba y una carpeta temporal aislada. La compilación habitual de Vite omite el módulo de Director. Los accesos públicos y el servidor habitual no inician este backend.
