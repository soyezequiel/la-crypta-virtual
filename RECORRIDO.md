# La Crypta Digital · Prueba de recorrido

Para abrir la versión local, usá [Abrir La Crypta.cmd](<Abrir La Crypta.cmd>). Si ya tenías el servidor abierto, reinicialo para que compile los cambios.

## Primera visita del 28 de diciembre de 2026

La cámara todavía apuntaba al salón después de que el billar se mudara al comedor. En el teléfono se veía una pared y en la computadora se destacaba una invitación a iniciar sesión. En la prueba anterior el navegador colocaba al jugador frente a la mesa antes de comprobar el tiro. Eso ocultaba el fallo.

| Lo que podía frenar la visita | Cambio y forma de comprobarlo |
| --- | --- |
| Espera sin contexto | La carga muestra la fachada del modelo y permite elegir dónde empezar. Probá elegir el metegol antes de que termine la carga. |
| El nombre del lugar y lo que se ve no coinciden | La vista 89 sigue a la mesa. La vista 4 conserva el salón. Desde la primera imagen de la mesa, **Tirar con la blanca** debe mover al menos una bola de color. |
| La puntería del metegol no cambia el resultado | Antes se alternaban dos goles. Ahora se puede apuntar a un hueco o a un defensor y ver resultados distintos. Cada intento se juega localmente. |
| Parece obligatorio tener cuenta | **Entrar en grupo** ofrece primero la visita de invitado. El acceso individual permanece en la pantalla principal. |
| Escribir y quedar sin respuesta | El chat muestra el alcance al escribir. Si nadie puede recibir el mensaje, se conserva el texto al cerrar y volver a abrir el editor. |
| Faltan motivos para ir a la sede | El muro aparece junto a los juegos y al fogón. La [agenda oficial](https://eventos.lacrypta.ar/) abre los encuentros de la comunidad sin fijar fechas ni asistencia en la aplicación. |

El criterio de la revisión fue comprobar qué sucede al actuar. [Slater](https://pmc.ncbi.nlm.nih.gov/articles/PMC2781884/) distingue entre sentirse en un lugar y creer lo que ocurre allí. Un [estudio con 24 participantes en un museo replicado](https://www.mdpi.com/1424-8220/25/13/4046) observó que manipular objetos favorecía la conversación. Son antecedentes de otros entornos. Las ganas de volver o de asistir a La Crypta siguen siendo hipótesis.

Para contrastarlas, mostrá la versión anterior y la nueva a grupos distintos de personas que nunca entraron. Dales un minuto sin instrucciones. Anotá la primera acción elegida, si intentan una segunda y si encuentran algo que les gustaría compartir. Después preguntá «¿Qué te pareció armado?», «¿En qué momento te hubieras ido?» y «¿Qué te daría ganas de ir en persona?». Registrá por separado abrir la agenda, expresar interés y asistir.

La prueba `npm run test:visit` comprueba el primer tiro desde el inicio real en computadora y con emulación táctil. `npm test` incluye puntería y rebotes. Tras `npm run build:multiplayer`, `node tools/world-entities.mjs` prueba la mesa trasladada, girada y oculta. `npm run test:stage` usa relés locales para probar invitado, borrador y chat entre dos navegadores.

## Archivo de la visita previa a la mudanza de la mesa

Las fotos y mediciones siguientes corresponden a la distribución anterior de la casa.

### El recorrido de los primeros segundos

| Al entrar | Al llegar a la mesa |
| --- | --- |
| ![Entrada anterior](review/lca.jpg) | ![Antes, la mesa frenaba el paso](review/lcb.jpg) |
| ![Nueva entrada con el hall abierto a la izquierda](review/lcfinal.jpg) | ![Ahora se ve el neón del estudio y se puede tirar](review/lcarrive.jpg) |

Antes, la jamba ocultaba la salida izquierda. Al avanzar, la mesa me detenía y la pausa me ubicaba junto a la copa. En la nueva entrada se ven dos espacios para seguir. La mesa conserva el paso bloqueado, pero ahora invita a jugar. El neón de Bitcoin aparece detrás cuando te acercás.

- En escritorio podés arrancar con **W**. Mirá el paño y usá **E** o clic para dirigir la blanca. Si sólo mirás por encima de la mesa, el tiro se orienta a una bola cercana a tu línea de visión. Si cae la blanca o se vacía la mesa, podés rearmarla.
- En celular, arrastrá para mirar y tocá el paño para apuntar. El botón también permite tirar. La ayuda inicial ya no pisa el joystick ni reaparece cada vez que volvés de pausa.
- En el estudio se puede reproducir la intro. En el comedor, probá tocar la miniatura del Obelisco antes de salir al jardín. En la cafetería, la botonera cuenta cómo se activa el espresso y la taza se puede levantar por separado.
- El jardín cotidiano conserva su montaje. Para ver el fuego elegí **Brasero** o activá el montaje de evento. Con el neón apagado se aprecia mejor la luz de las brasas. Ante un zap, mirá hacia arriba de noche en el exterior o elegí **Ver el cielo**. Con el mouse capturado podés usar **Z** mientras se vea el aviso.

| Una tacada | Brasas avivadas | Estrella de un zap simulado |
| --- | --- | --- |
| ![Mesa después del primer tiro](review/lcready.jpg) | ![Llamas y chispas](review/lcstoked.jpg) | ![Jardín de noche](review/lcsky.jpg) |

### Qué se comprobó

Se inspeccionaron las 88 vistas antes de editar el proyecto y se volvieron a cargar las 88 al terminar, sin errores WebGL en la pasada final. Los recorridos a pie, los gestos y las interacciones se probaron en puntos específicos. La conectividad entre ambientes se verificó también con la grilla de navegación. Las capturas del relevamiento inicial incluyen la etiqueta fija del menú porque se cambió la cámara directamente.

[Plantas y circulación](review/lctour32.jpg) · [Exteriores, muro y estudio](review/lctour64.jpg) · [Cocina, objetos y jardín](review/lctour88.jpg)

| Observación en Chrome | Antes | Después |
| --- | --- | --- |
| Carga hasta el menú, escritorio a 960 × 540 | 24,6 s | 15,0 s |
| Carga en modo táctil a 390 × 844 | 24,1 s | 17,9 s |
| Pico entre cuadros de animación durante una caminata de dos segundos | 83 ms | 83 ms |
| Pausa frente a la mesa | Copa LABITCONF | Salón de billar |
| Portón en celular | Botón de acción | Botón o [toque directo](review/lcdoor2.jpg) |
| Zap recibido mirando las brasas de noche | Podía pasar fuera de cuadro | Espera a que se levante la vista |

Son muestras locales con una RTX 3080 Ti, archivos entregados por Playwright y perfil nuevo de Chrome. La medición táctil es una emulación en esa computadora. La duración varía entre ejecuciones. La preparación de shaders se adelantó a la captura de reflejos de la calle y se evitó dibujar el fondo de la casa en esa captura. Se conservaron los perfiles gráficos. Sigue pendiente identificar el pico de 83 ms y medir en teléfonos físicos.

Se probaron la laptop, la llave del neón, el Obelisco, el escenario, [el muro](review/lcv52.jpg), [el postnet](review/lcv82.jpg), [la cafetera](review/lcpanel.jpg) y los 21 recipientes. Los ensayos de pagos y estrellas usaron datos simulados. No se publicó ninguna firma ni se realizó ningún pago. La conexión a relés externos de Nostr quedó sin verificar.

### Repetir las pruebas

Desde `CryptaWeb`, `npm run build` genera la versión local. `npm test` comprueba las rutas, los 29 grupos de puertas, el movimiento, la acústica, los líquidos y el billar. `npm run test:visit` recorre la compilación en Chrome con teclado y emulación táctil, sin servicios externos.

### Hipótesis de aquella versión

La hipótesis es que el hall y el neón del estudio invitan a rodear la mesa después del primer tiro. Para comprobarla, conviene observar la primera visita sin dar indicaciones, registrar cuánto tarda la primera acción voluntaria y mirar qué camino toma cada persona después. A los cinco minutos interesa saber qué detalle mostraría a alguien más. También queda por ver si se entiende la relación entre la cafetera, el postnet y el cielo, y si el metegol estático genera la misma expectativa que generaba el billar.
