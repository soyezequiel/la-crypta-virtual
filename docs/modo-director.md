# Modo Director local

## Abrir una sesión

Desde la carpeta CryptaWeb en Windows, elegí uno de los dos accesos.

- **Director PC.cmd** compila el juego, inicia el servidor y abre el navegador.
- **Director Quest.cmd** abre la misma sesión en la computadora y en el navegador de las Quest 3. Conectá el visor en modo desarrollador por USB o usá la conexión inalámbrica de ADB que ya tengas autorizada. Mantené esa conexión activa. Seleccioná **Entrar en VR · Director local**. Si solo dice «Entrar en VR», estás en la versión común.

También podés ejecutar `npm run director` o `npm run director:quest` y abrir en la PC el enlace que muestra la consola. Cada inicio genera una clave privada nueva. Cerrá la sesión anterior con Ctrl+C o con Cerrar Director.cmd antes de iniciar otra. Para volver a abrir después de reiniciar, usá el nuevo enlace. Si el permiso de voz interrumpe la primera grabación en el visor, aceptalo y volvé a mantener A.

La aplicación usa un servidor HTTP en 127.0.0.1, puerto 5196. ADB vincula ese mismo puerto del visor a través de la conexión de depuración autorizada. El backend exige la clave de la sesión, comprueba host y origen y solo sirve archivos de la compilación local y adjuntos de las notas. El juego local arranca en solitario. Las conexiones a relés, proveedores de pago y otros servicios externos quedan deshabilitadas o bloqueadas. No expongas este puerto por túnel o red ni compartas la dirección de la consola. Los archivos quedan en tu cuenta de Windows, sin cifrado adicional.

## Anotar

Recorré normalmente la casa. Al detectar un problema, pulsá F8 o B en el control derecho. Y abre el menú general del juego. Se conserva la trayectoria de los últimos cinco segundos disponibles al abrir el modo o el menú. Así el tiempo que tardás en dibujar y hablar no reemplaza el movimiento del problema. Para tomar otra muestra caminando, salí del modo y volvé a abrirlo cuando veas el error.

| Acción | PC | Quest |
|---|---|---|
| Entrar | F8 al explorar | B del control derecho |
| Punto o trazo | Clic o arrastrar | Gatillo corto o sostenido |
| Deshacer | Ctrl + Z fuera del texto | Toque corto de B con trazos |
| Grabar voz y video y guardar al soltar | Mantener M fuera del texto, o mantener Voz y video | Mantener A |
| Escribir | Enter guarda y Mayús + Enter hace un salto de línea | Usar la voz |
| Guardar sin voz | Enter o Guardar | X → Guardar |
| Revisar | F9 o Notas | X → Siguiente nota o Nota anterior |
| Reproducir | F10 o Reproducir | X → Trayectoria |
| Salir | F8 o Escape | B sin trazos. Con trazos, mantené B durante 0,75 s para descartarlos. También podés usar X → Salir del modo. |

Cuando el servidor confirma que guardó una nota o respuesta, volvés al juego. Una etiqueta verde con el número de la nota queda cuatro segundos en la marca. Si grabaste sin marcar, aparece delante tuyo. Los cambios de estado como **Aprobado** mantienen la revisión abierta. Si falla el guardado, se conserva el borrador para reintentar.

El cursor queda libre en PC. En Quest podés apuntar con cada control y mover la cabeza. Para seleccionar una nota también podés pulsar su marcador de color. El menú de X tiene controles de reproducción, captura, audio, geometría y revisión. **Nueva** descarta el borrador y desvincula la selección. Con una nota seleccionada, otra grabación o un comentario vuelven a abrirla y se agregan al historial. Los marcadores se ven en el modo de revisión y pueden superponerse a objetos o paredes. La acción **Geometría** muestra los triángulos registrados por el trazo.

Durante la grabación de voz se guarda también un video de la escena con los trazos y el audio del micrófono. En PC se captura el lienzo del juego y en Quest la vista de un ojo. No se graban el escritorio, otras pestañas ni la cámara del dispositivo. La trayectoria previa de cinco segundos se guarda por separado. El video empieza al grabar la voz, sin imágenes anteriores. En PC abrí **F9 → nota → Ver video** para reproducir cualquier toma, incluidas las de Quest. Si el navegador no puede grabar video se guarda solo la voz y aparece un aviso.

El micrófono solo se solicita al empezar a grabar. Límite de dos minutos por mensaje. Al soltar, el Director espera los últimos paquetes y comprueba que el audio se pueda reproducir. Si falla la pista independiente, intenta usar la voz del video. Si ambas fallan, conserva el dibujo y el texto y te pide volver a grabar. Esperá la confirmación del número de nota. Si falla el guardado, mantené el modo abierto y reintentá con Guardar. Si falla la transcripción, se conserva el WebM y podés reintentar desde el historial en PC.

## Revisar y repetir

Las notas tienen cuatro estados. **Pendiente** es rojo, **En progreso** naranja, **Para revisar** azul y **Aprobado** verde. PC y Quest comparten los mismos datos. Las novedades se consultan cada cuatro segundos con el modo abierto.

En PC elegí una nota para escucharla, ver la captura, regresar a la ubicación o reproducir el recorrido. Usá la barra de tiempo, pausa, fotograma anterior y siguiente o las velocidades 0,25×, 0,5×, 1× y 2×. Escape detiene la reproducción. La vista externa muestra la cabeza, los controles registrados y el recorrido. En VR se usa una maqueta y la cámara sigue respondiendo a la cabeza.

Las trayectorias guardan posición, orientación, dirección, controles, eventos, tiempos, velocidad, FOV y proyecciones por ojo en VR. El tiempo de render registrado mide el trabajo de envío de la CPU. La captura de Quest corresponde al primer ojo. La repetición reconstruye la trayectoria sobre el juego actual. La física, el movimiento de objetos, las sombras, el rendimiento real y el estéreo pueden variar. Los trazos se guardan en coordenadas del mundo, con referencias locales y triángulos cuando hay impacto.

## Datos y revisión con Codex

La compilación privada está en `%LOCALAPPDATA%\CryptaWeb\Director\site`. Las notas quedan en `%LOCALAPPDATA%\CryptaWeb\Director\feedback\ID`. Cada carpeta conserva contexto.json con los cambios y archivos numerados por evento. Los JSON espaciales incluyen versión, muestras y trazos. Los JPG contienen las capturas. Por ejemplo, para el primer evento, `0.video.webm` es el video con voz, `0.webm` es la pista de voz independiente y `0.txt` es su transcripción. Si se usó la voz del video como respaldo, el evento indica `audioFromVideo` y la transcripción y la reproducción usan directamente `0.video.webm`. Los archivos se conservan al recompilar. Para eliminar una grabación o nota, cerrá el servidor y gestioná su carpeta local.

Pedile a Codex «Procesá las notas pendientes del Modo Director» o usá `$feedback-crypta` en el proyecto. La aplicación no ejecuta órdenes a partir de los mensajes. El flujo está en [.agents/skills/feedback-crypta](../.agents/skills/feedback-crypta/SKILL.md).

```powershell
npm run director:notes -- list
npm run director:notes -- show 014
npm run director:notes -- retry 014
npm run director:notes -- state 014 "En progreso" "Revisando la pared"
node tools/director/start.mjs --build
node tools/director/replay.mjs 014 antes
# Después de corregir, recompilar y usar los mismos fotogramas
node tools/director/start.mjs --build
node tools/director/replay.mjs 014 despues
npm run director:notes -- state 014 "Para revisar" "Corregí el material" "C:\ruta\captura.jpg"
```

La comparación usa cinco muestras de la última trayectoria de la nota. Podés indicar índices concretos al final, por ejemplo `014 antes 0 12 30`. Revisá las imágenes en la subcarpeta comparaciones y adjuntá una captura de la corrección al historial. No recompiles mientras otra sesión use el mismo directorio de juego local.

## Dependencias y pruebas

El servidor usa Node y las dependencias de CryptaWeb. Para el visor busca `DIRECTOR_ADB`, la carpeta platform-tools de Director, el SDK de Android o adb en el PATH. Para la transcripción usa Python 3.12 en Windows y faster-whisper con el modelo multilingüe small ya descargado. Las variables `DIRECTOR_PYTHON` y `DIRECTOR_MODEL` permiten elegir otro ejecutable y modelo local. No se descargan modelos al guardar una nota.

```powershell
npm run test:director
node tools/director/start.mjs --build
node tools/director/browser.mjs
npm run test:xr-round2
```

Las pruebas de navegador usan WebXR simulado, micrófono de prueba y una carpeta temporal aislada. La compilación habitual de Vite omite el módulo de Director. Los accesos públicos y el servidor habitual no inician este backend.
