# La Crypta compartida

**Especificación de experiencia para producción · En diseño · 20 de diciembre de 2026**

Entrás con Nostr y escuchás a dos personas jugando al billar. Al abrir la puerta del salón distinguís mejor sus voces. Una te escribe «¿Un café?» y el mensaje aparece sobre su cabeza. En el comedor te ofrece la taza. La aceptás, salís al jardín y la dejás en una silla. Si mañana volvés y nadie la movió ni restauró la casa, la encontrás ahí.

## Entrar y volver

- **Entrar en grupo** permite entrar como invitado o con una cuenta Nostr. Los visitantes se descubren automáticamente. La primera persona en entrar puede irse en cualquier momento. **Explorar a solas** permite recorrer la casa sin iniciar sesión, con los cambios de esa visita aislados del mundo compartido.
- Si elegís una actividad antes de entrar en grupo, llegás a ese lugar. Sin una elección explícita, la primera visita empieza en la entrada. Las siguientes recuperan la última posición estable y orientación de esa cuenta. Si alguien se desconectó en el aire, en plena caída o donde ahora hay un escenario, reaparece de pie en el punto transitable más cercano del mismo piso. La entrada queda como último recurso.
- Para retomar la visita desde otro dispositivo, queda por confirmar la propuesta de sincronizar una copia cifrada del último punto seguro con la propia cuenta. Se guardaría al detenerse, con frecuencia limitada, y se conservaría una copia local para los cierres inesperados.
- Cada visitante tiene un modelo simple, un color de una paleta común, su nombre de Nostr y una foto de perfil visible al acercarse. El grupo evita repetir colores mientras haya tonos disponibles. Los cuerpos pueden atravesarse al caminar.
- El objetivo inicial es **15 personas simultáneas**, con margen para medir grupos mayores. La experiencia incluye escritorio y celular. Quien llega tarde recibe la casa actual, las personas presentes y las acciones en curso antes de poder manipular objetos.

## Hablar desde la casa

**Avisos sonoros.** En **Ajustes → Sonidos multijugador** podés regular el volumen y activar o desactivar cada aviso. Las entradas y salidas se oyen en toda la casa. Los cambios de micrófono se oyen dentro del alcance de la voz y los mensajes suenan cuando aparece la burbuja. Si silenciás a alguien, también silenciás sus avisos. Las preferencias se guardan en este navegador.

Cada animal tiene su propia llamada. Para escuchar un ejemplo, elegí un personaje en **Probar con** y tocá el botón de reproducción junto al evento. La prueba es privada y no cambia tu avatar.

**Voz.** La voz sale de la posición del personaje. Al girar la cámara se percibe de qué lado llega. Al alejarse baja de volumen. Una puerta entornada deja pasar parte de la conversación y al cerrarla se pierden primero los agudos. El sonido cambia entre el patio, el pasillo y la cocina. Dos personas cerca en planta pero en pisos distintos se oyen según las conexiones acústicas de la casa.

Al entrar en grupo o recargar, el micrófono arranca apagado y el botón de voz se ilumina brevemente. Presioná **V** o tocá **Activar micrófono**. Cuando está abierto, la barra verde reacciona al volumen de tu voz y seguís hablando aunque cambies de pestaña. En **Ajustes → Micrófono** podés elegir la entrada, la ganancia y el modo **Pulsar para hablar**. En ese modo soltá **V** o el botón táctil para dejar de transmitir. Si cambiás de pestaña mientras mantenés el control, la transmisión se corta. El navegador recuerda la entrada y la ganancia. Podés escuchar y escribir aunque rechaces el permiso del micrófono. La voz viaja por WebRTC entre participantes dentro del alcance acústico. La aplicación descarta el audio tras reproducirlo. [Permisos de micrófono en el navegador](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

**Texto.** Al abrir el chat con **T** o un toque, el aviso indica cuántas personas cercanas tienen conexión. El contador de la casa incluye a quien escribe. La distancia, el piso, las puertas y la acústica limitan el alcance. Si nadie está al alcance o ningún canal acepta el envío, el texto queda como borrador durante esa visita. Se puede cerrar y volver a abrir el chat. La aplicación no confirma la entrega ni la lectura. Los mensajes recibidos aparecen unos segundos sobre el avatar y desaparecen detrás de las paredes. No hay historial. La referencia es la comunicación espacial de *Big Walk*. [Voz por proximidad](https://bigwalk.game/presskit/) · [Texto a distancia](https://www.gamerbraves.com/big-walk-preview-a-co-op-adventure-where-communication-does-the-heavy-lifting/)

## Tocar, pasar y tirar

| Acción | Lo que ve el grupo |
| --- | --- |
| Agarrar una silla | Una sola persona puede sostenerla. Mientras la mueve, los demás ven quién la sostiene. Si esa persona se desconecta, la silla queda libre y cae desde su última posición conocida. |
| Devolver un objeto | Cualquiera puede usar **R** o **Devolver** para poner en su lugar el objeto que sostiene. Solo los animales pueden reponer objetos rotos. |
| Pasar una taza | Quien la sostiene elige **Ofrecer** al mirar a alguien cercano. La otra persona acepta con la mano libre. El mismo objeto cambia de mano una sola vez, con la cantidad de café que tenía. Si se alejan o rechazan la oferta, la taza sigue en la mano original. |
| Tirar una silla | Un impacto con suficiente fuerza derriba al personaje en la dirección del golpe. El personaje suelta lo que lleva, cae al suelo y se levanta automáticamente a los dos segundos. Al levantarse queda protegido de nuevos derribos durante unos segundos. Los demás ven la caída articulada y la recuperación. Un roce o cruzarse caminando permite seguir de pie. La referencia es la reacción física al impacto de *PEAK*. [Ejemplo de derribo](https://peak.wiki.gg/wiki/Snowball) |
| Jugar al billar | En práctica libre, cualquiera puede tirar una vez que paran las bolas. En una partida por equipos, el marcador de la pared indica quién tiene el turno. |
| Modificar la casa | Se comparten las puertas, luces, sillas, recipientes, cantidades de líquido, velas rotas y demás objetos interactivos. Los efectos breves, como gotas y chispas, se dibujan localmente. Los resultados que afectan la próxima interacción se conservan. |

## Pool por equipos

Entrá en grupo y andá a **Lugares → Marcador de pool** en el comedor. Si llegás caminando, acercate y mirá el cartel de **Billar** un instante o tocalo para ver el marcador. Durante la partida también podés consultarlo mirando el cartel desde la mesa. Al apartar la vista vuelve a aparecer el cartel.

Apuntá a **Lisas** a la izquierda o **Rayadas** a la derecha y usá **E**, clic o un toque. Volvé a elegir tu lado para confirmar **Estoy listo**. Podés cambiar de equipo o salir antes del saque. Cuando todos confirman y los equipos tienen la misma cantidad de jugadores, se arma el triángulo y sacan las lisas.

Apuntá al paño con la mira o el mouse. En el celular, tocá el punto al que querés apuntar. La línea blanca llega hasta el primer impacto. Si la blanca golpea directamente otra bola, la línea turquesa punteada muestra hacia dónde sale esa bola. Cada línea termina al tocar una banda, otra bola o una tronera, o cuando la bola se frena. Si te ubicás detrás de la blanca, vas a ver el taco alineado con el tiro.

Elegí la fuerza del 1 al 10 con la rueda del mouse o tocando la escala del borde de la mesa. Para tirar, usá **E**, el clic sobre el paño o **Tirar con la blanca**. Los demás ven cómo movés el taco y cómo cambian las líneas al apuntar y ajustar la fuerza. En una partida se comparte la puntería de quien tiene el turno. En práctica libre, además de tu propia guía, podés ver la de la última persona que ajustó el tiro. La puntería se transmite en vivo por WebRTC y la tacada se guarda en Nostr.

Si tocás primero una de las tuyas y embocás una propia, seguís tirando. Si fallás, tocás primero otra bola o embocás la blanca, pasa el turno. La blanca vuelve a un lugar libre. En parejas, los compañeros se alternan cada vez que recuperan el turno. Después de embocar las siete de tu equipo, ganás si metés la 8 en un tiro válido. Si entra antes o con falta, gana el rival.

El marcador muestra los jugadores, las bolas pendientes y el resultado. Para rendirte, elegí **Abandonar** y confirmá. Al terminar, **Nueva partida** devuelve la mesa a práctica libre. Después de tres minutos sin actividad, cualquier visitante del grupo puede liberar la mesa desde la pantalla. La inscripción, las confirmaciones y las tacadas se guardan como eventos firmados en Nostr. Cada navegador reconstruye los turnos y el resultado a partir de esos eventos.

## Sentarse y acomodar la casa

Acercate a una silla, un sillón, un banco, un diván o un puf y mirá la plaza libre. Con **Q** o **Sentarme** te sentás. Para levantarte, usá **Q**, **Levantarme**, saltá o empezá a caminar. **E** sigue sirviendo para agarrar sillas móviles. Si hay una pila, separá primero la silla de arriba. Los demás ven tu postura y cada plaza queda ocupada hasta que te levantás o salís.

Con la cuenta de Naranja o un modelo de animal asignado, abrí **En la casa → Modo constructor**. La vista satelital muestra la casa desde arriba, sin el techo. Tocá o hacé clic directamente sobre el objeto que querés mover. Si abrís el constructor apuntando a un objeto cercano, ya aparece seleccionado.

- Arrastrá el mueble o usá las flechas para moverlo de a 5 cm. Podés girarlo de a 15°. Con **+** y **−** ajustás el zoom. Arrastrá el fondo para recorrer la vista ampliada.
- Para cambiarlo de habitación o planta, elegí un destino y pulsá **Trasladar**. El constructor busca un lugar libre y te muestra el resultado para que lo ajustes.
- Con **Montar evento** activo, elegí **Jardín · fondo** para mover el **Escenario** o la **Moneda de Bitcoin** por separado. En **Jardín** podés mover el **Brasero** con el fuego, el humo, la luz y el sonido. La tarima lleva el cartel y la mesa con velas mientras esté encima. Si querés dejarlas en lugares distintos, mové primero la mesa fuera de la tarima.
- **Ocultar** retira la pieza y deja libre el paso. Para recuperarla, elegí su nombre en la lista de la zona y pulsá **Mostrar**.
- **Deshacer** revierte el último ajuste. **Origen** devuelve el mueble a su posición inicial.
- **Probar en 3D** abre una cámara local cerca de la pieza. Arrastrá para mirar y usá WASD o las flechas para caminar. Tocá un objeto para volver al plano con esa pieza seleccionada. **Volver a editar** conserva el borrador.

Los demás ven los cambios cuando pulsás **Guardar en Nostr** y se firman. Si salís del constructor antes de guardar, descartás el borrador. Cada constructor firma los muebles que modifica y las sillas conservan su historial de movimientos. Si otra persona ya cambió uno de los muebles que editaste, volvé a abrir el plano antes de guardar. Esperá la confirmación de los relés. **Restaurar la casa** también restablece la distribución.

## Hora y música

El cielo sigue el amanecer, el atardecer y la hora local de Buenos Aires según la fecha. Cualquier visitante puede usar el selector físico del patio para cambiar a día o noche durante **15 minutos**. Al terminar ese plazo, el cielo vuelve automáticamente al horario de Buenos Aires. Propongo una placa pequeña con sol y luna grabados y una posición central para volver al horario natural. En el mundo compartido sustituye a la tecla **N**. La transición es gradual y común a todos.

Todos los navegadores reciben la misma hora de vencimiento. Entrar a mitad del cambio permite ver el mismo cielo por el tiempo restante. Al recuperar la casa tras una noche vacía, se descartan los cambios de horario que ya vencieron.

La música comparte pieza, instante de inicio y estado de reproducción. Quien llega en el segundo 42 escucha desde ahí. El volumen es personal y la acústica depende de dónde está cada uno. El audio y la partida siguen al minimizar o cambiar de pestaña mientras el navegador mantiene la página en ejecución. Si el navegador libera el puntero, hacé clic al volver para recuperar el control de la cámara. Las piezas que hoy se disparan por una acción individual, como mirar el Obelisco, necesitan un disparador compartido para que todos escuchen la misma interpretación.

## Animales de La Crypta

| Identidad verificada | Facultades en el mundo compartido |
| --- | --- |
| Visitante con Nostr | Conversar, recorrer la casa, interactuar con los demás, devolver el objeto que sostiene y usar el selector del patio. |
| Cuenta con animal asignado | Puede usar el modo constructor, reponer objetos rotos y restablecer los objetos móviles. |
| Gorila | Puede asignar y retirar modelos de otras cuentas, salvo la de Naranja. Su permiso está vinculado a la cuenta Nostr. |
| Moderador designado por Naranja | Puede restaurar la casa, expulsar visitantes, reponer objetos y cambiar el montaje de eventos. |
| Naranja | Administra la casa, los modelos, los roles de moderación y las ideas. Conserva sus permisos con cualquier avatar. |

Naranja firma los roles de moderación. Cada navegador verifica las firmas y la asignación vigente. Ponerte el nombre o el modelo de Gorila no te da permiso para asignar modelos.

### Modelos 3D

Desde **En la casa → Modelos 3D**, Naranja y Gorila pueden buscar a alguien en **En línea**, **Visitas anteriores** y **Otras cuentas con modelo**. Cada cuenta aparece una sola vez. Si alguien sale mientras elegís su avatar, se mantiene la selección.

El navegador de cada responsable recuerda la clave pública y el nombre de hasta 200 cuentas vistas en esa sala, incluso con el panel cerrado. La lista también incluye a quienes figuran en los cambios firmados que recuperó la casa. Si falta alguien, podés pegar su `npub`, un `nprofile` o la clave pública hexadecimal.

El panel muestra el modelo actual. Al elegir otro avatar y firmar, los demás jugadores ven el cambio en vivo. **Avatar básico** quita el modelo personalizado. Los permisos de moderación se gestionan aparte.

Naranja empieza con **Tigre** y los demás con el avatar básico. Varias cuentas pueden compartir un modelo. La cámara de cada persona sigue en primera persona. La asignación firmada se sincroniza por los relés de la casa y sobrevive a las restauraciones. Los participantes y los relés pueden leer la clave pública y el identificador de modelo de cada cambio.

Desde **En la casa → Mi avatar** cada participante puede elegir los colores de su personaje. Arrastrá el modelo para girarlo, elegí una muestra o abrí el círculo multicolor y pulsá **Guardar colores** para compartirlos. **Restablecer** recupera en la vista previa los colores originales. Para confirmar el cambio, volvé a guardar.

Al explorar en primera persona, los espejos del baño de cortesía, los dos baños de arriba y el anexo de servicio reflejan el ambiente, tu avatar y los demás visitantes. Si explorás a solas, usás el avatar básico. El reflejo sigue los movimientos de la cabeza y la boca. Solo utiliza el audio del micrófono si ya lo activaste para hablar.

La cámara del espejo se activa al mirar el cristal de cerca. La resolución depende de la calidad gráfica. El reflejo se genera localmente y no requiere enviar video. Para comprobar los cuatro ambientes y la presencia de un visitante detrás de la cámara, ejecutá `node tools/mp-mirrors.mjs` después de `npm run build:multiplayer`.

En el **avatar básico**, Ropa cambia el buzo y los detalles de las zapatillas. Piel cambia la cara y las manos. El color inicial de la ropa se asigna según la sala. En los animales solo se puede editar la ropa. En Tigre se tiñen la remera y las mangas.

**Probar tela** aplica una ráfaga breve a la prenda de la vista previa. También podés arrastrar el personaje y ver cómo la tela acompaña el giro. La prueba es local y no guarda cambios.

En la sala, el buzo y la remera reaccionan a los pasos, los cambios de velocidad, los giros y las caídas. Cada navegador simula el torso y las dos mangas de los avatares visibles a menos de 8 m. Más lejos, la ropa sigue el esqueleto. La simulación usa una superficie simplificada con resortes y límites de contacto. No calcula choques con otros visitantes o muebles. Los movimientos de la tela se calculan a partir de las poses que ya recibe el juego.

Para comprobar costuras, movimiento y retorno al reposo, ejecutá `node tools/mp-cloth.mjs`. El módulo `src/multiplayer/cloth.js` define el ajuste de cada prenda en coordenadas del modelo en reposo. Si cambiás la malla, verificá la altura de los puños y la cintura en los dos visores.

Los colores se guardan en el navegador por sala, cuenta de Nostr y modelo. La sesión los envía a los demás participantes al conectarse, cambiar de modelo o guardar. Para probar la personalización con dos cuentas temporales, compilá el multijugador y ejecutá `node tools/mp-colors.mjs`.

Cerca de la cámara el avatar básico parpadea y mueve la mirada. Abre la boca según el volumen de la voz que recibe cada oyente. Todos los visitantes básicos comparten la malla y el material, con un esqueleto independiente por persona. Si falla la carga de `basic.glb`, se mantiene la figura simple.

Para revisar el archivo y el movimiento ejecutá `node tools/mp-basic.mjs`. Con `node tools/tiger-bundle.mjs --basic` podés regenerar el visor local en `../Personajes/Generico/Visor-Generico.html`.

Para incorporar un personaje, agregá una entrada a `src/multiplayer/characters.js` con un identificador estable, su nombre, una miniatura local y una función de carga. El cargador devuelve un objeto con `body`, `update` y `dispose`, como el de `tiger.js`. Cada instancia tiene su propia animación. Los eventos solo pueden seleccionar modelos del catálogo incluido en el juego.

Al expulsar a un visitante, el animal elige entre **15 minutos, una hora, un día o una expulsión permanente**. La medida se aplica a la cuenta de Nostr y sigue vigente si la persona recarga la página o cambia de dispositivo. Las expulsiones temporales vencen a la misma hora para todos.

La restauración general comienza una nueva versión de la casa, repone los objetos y cancela las reservas anteriores. Una silla que alguien movió sin conexión antes de la restauración no puede reaparecer en el jardín cuando vuelva la red. El registro de animales, las firmas del muro y los pagos conservan sus propias reglas.

## Qué hace que todos vean la misma casa

El sitio puede seguir siendo estático, con los navegadores ejecutando la simulación. Los relés existentes de Nostr permiten encontrarse y recuperar cambios firmados. WebRTC lleva el movimiento y la voz entre navegadores. Cada participante conserva una copia del mundo y puede ayudar a poner al día a quien acaba de llegar. [Conexiones WebRTC](https://webrtc.org/getting-started/peer-connections)

| Cuándo | Qué se comunica |
| --- | --- |
| Al iniciar sesión | La cuenta firma una autorización temporal para una clave de juego del navegador, limitada a La Crypta y con vencimiento. La aplicación verifica ese vínculo en los eventos de juego. Así se puede mover una silla sin volver a pedirle una firma a la persona. Las decisiones administrativas se firman directamente con la cuenta autorizada. |
| Al encontrarse | Eventos efímeros de Nostr anuncian presencia e intercambian los datos necesarios para abrir WebRTC. |
| Mientras alguien sostiene un objeto | WebRTC transmite su posición y orientación. Una pestaña que deja de simular deja de renovar la reserva. Tras 5,5 segundos sin muestras, otro navegador puede recuperar el objeto. |
| Al soltar o lanzar | Se firma el instante, la posición, la orientación, la velocidad y el giro. Cada navegador calcula el vuelo y los choques en pasos de 1/120 de segundo. El autor confirma el resultado de cada objeto afectado. Si queda en pausa, otro participante puede hacerlo. La posición firmada resuelve diferencias cuando algún obstáculo se movió. |
| Cuando chocan dos lanzamientos | Los navegadores calculan ambos objetos en el mismo instante y en un orden fijo. Tras el choque eligen al mismo participante para confirmar los dos resultados. Si un impulso llega tarde, cada navegador conserva hasta dos segundos de física local y puede mostrar el rebote acelerado para ponerse al día. Una rotura, un choque ya resuelto entre objetos o un resultado firmado limitan la reconstrucción. |
| Al servir y beber | La cafetera y el dispenser comparten el inicio y el resultado esperado. Cada navegador anima el proceso según el tiempo transcurrido. Levantar la taza y beber son gestos temporales. La cantidad restante se conserva con la taza. |
| Al tirar al billar | El tirador firma el impulso inicial y la hora de la tacada. El evento identifica la jugada anterior. Cada navegador calcula los rebotes y las caídas en pasos de 1/240 de segundo, aunque el tirador minimice el juego o se desconecte. Al volver, la pestaña avanza hasta el momento actual. |
| Cuando cambia algo duradero | WebRTC y Nostr distribuyen el mismo evento firmado. El billar registra un evento por tacada y otro cuando se rearma la mesa. Al quedar quieta una silla, se publica su posición y orientación. Los eventos se deduplican por identificador. |
| Cuando la casa queda vacía | Las instantáneas periódicas del mapa y los cambios posteriores permiten reconstruirlo. Se guardan durante la visita para tolerar que la última pestaña se cierre de golpe. |

**Cuándo se considera guardado un cambio.** El acuse de un relé acredita que aceptó ese evento. Dos relés pueden aceptar versiones incompatibles. La fuente de verdad propuesta son los eventos firmados recuperables de Nostr y una regla idéntica para todos los navegadores. Propongo mostrar «Guardado» al poder recuperar el mismo evento válido desde dos relés distintos. Mientras haya una sola copia remota, se mantiene la copia local y se reintenta la segunda. Esto mide la redundancia del guardado en ese momento. Una disputa por un objeto se resuelve con las reglas del recorrido. [Eventos y respuestas de los relés en NIP-01](https://github.com/nostr-protocol/nips/blob/master/01.md)

**Cómo limitar el tráfico.** En condiciones normales, caminar, hablar y arrastrar una silla generan cero publicaciones de movimiento en Nostr. El autor del cambio publica el resultado una sola vez por relé. Si se desconecta, otro participante puede reenviar el mismo evento firmado. Para las instantáneas se elige un navegador por turno y se omite la escritura si nada cambió. Se mide por separado el tráfico de presencia, la recuperación de conexión y el guardado privado del punto de regreso.

**Cómo evitar que se deshaga una acción.** Cada operación identifica la versión de la casa, el objeto y su último cambio conocido. Al agarrar algo, el navegador comparte por WebRTC una reserva breve y renovable. Si dos manos van a la misma silla a la vez, se anima el alcance de inmediato y se resuelve la disputa antes de mostrarla levantada. Ante dos reservas simultáneas sobre la misma versión, se desempata por identificador firmado. El resultado incluye la reserva firmada y la versión de partida para poder validarlo aunque el aviso efímero haya desaparecido. Un traspaso consume la reserva anterior en una sola operación. Si el vaso se vacía sobre otro, el resultado incluye los dos recipientes juntos para conservar la cantidad de líquido.

Si quien tiró se va a mitad de la jugada, los demás retoman la simulación desde la última muestra compartida de posiciones y velocidades. Propongo que la continúe quien tenga el menor identificador de sesión entre los presentes que recibieron esa muestra.

**Cómo se reconcilian dos versiones.** Si aparecen dos cambios válidos que parten de la misma versión tras un corte, se sigue la rama con el menor identificador de reserva firmado, o de evento para acciones sin reserva. Solo se corrigen los objetos afectados. Puede haber correcciones visibles si dos grupos aislados cambiaron el mismo objeto. La prueba crítica consiste en que una confirmación demorada de una acción ya vista jamás vuelva a ejecutarla.

## Continuidad ante fallas

- **Nostr queda inaccesible y WebRTC sigue activo.** El grupo sigue jugando. Los navegadores guardan los resultados firmados pendientes, muestran «Sincronización pendiente» y reintentan al recuperar conexión. Antes de publicar lo pendiente se comprueba si hubo una restauración o cambió el registro de animales.
- **Falla WebRTC con una persona.** Aparece «Conexión limitada». Por los relés se intentan mensajes efímeros de baja frecuencia, como cambios de posición espaciados, junto con los resultados firmados. La voz requiere un enlace de audio y queda indisponible para ese par. Si tampoco hay intercambio de datos, se ofrece continuar en solitario. La experiencia depende de la capacidad y los límites del relé. [Información de relés en NIP-11](https://github.com/nostr-protocol/nips/blob/master/11.md)
- **Vuelve el primer visitante del día.** Su navegador recupera la última instantánea compatible y verificable, aplica los cambios válidos posteriores y descarta reservas vencidas. Se consulta más de un relé. Las instantáneas aceleran la carga y deben referenciar los resultados firmados que justifican el estado de cada objeto. Si faltan datos, se ofrece la distribución original en una visita local mientras se reintenta. Publicar una restauración general exige la acción de un animal. Recuperar todo tras una ausencia larga depende de que sobreviva alguna copia verificable.

## Comprobaciones previas a producción

Estas pruebas definen la aceptación de la futura implementación.

1. **Conversación.** Desde un celular y una computadora, recorrer cocina, hall y salón. Abrir y cerrar la puerta mientras alguien habla. Comprobar dirección, atenuación, cambio de piso, burbujas y escritura con el micrófono denegado. Usar micrófono abierto en un dispositivo y pulsar para hablar en el otro. Intercambiar los modos y verificar que la transmisión se corta al soltar la tecla o el botón en el modo pulsado.
2. **Interacción en conexión directa.** Agarrar la misma silla a la vez. Rechazar y aceptar una taza. Desconectarse durante una entrega y durante una tacada. Comprobar que queda un único objeto con su contenido y que la mesa vuelve a estar disponible. Verificar que arrastrar la silla no publica cambios persistentes. Al lanzarla se registra el impulso y al quedar quieta se confirma el resultado.
3. **Derribos.** Lanzar una silla con fuerza contra alguien que lleva una taza. Comprobar que la suelta, se levanta a los dos segundos y puede apartarse durante la protección temporal. Verificar que un roce o cruzarse caminando permite seguir de pie.
4. **Persistencia.** Dejar una vela rota y una silla en el jardín. Cerrar todas las pestañas y entrar desde un navegador limpio. Repetir con un relé inaccesible y comprobar que una carga incompleta nunca borra la casa.
5. **Permisos y moderación.** Verificar que un visitante puede devolver lo que sostiene y que solo un animal puede reponer una vela rota. Probar las cuatro duraciones de expulsión, la recarga y el reingreso desde otro dispositivo. Asignar y retirar un animal, intentar restaurar la casa con otra cuenta del mismo nombre y comprobar que una restauración sobrevive a cambios pendientes de una visita anterior.
6. **Ambiente.** Accionar el selector con una cuenta de visitante. Entrar a mitad de una canción cuando ya pasaron diez minutos del cambio de horario y verificar que quedan cinco minutos para todos. Bloquear el teléfono y volver. Comprobar que todos están en el mismo segundo musical y regresan al cielo de Buenos Aires al vencer el cambio.
7. **Escala.** Probar 15 participantes, incluida una sesión en un Galaxy S21 físico. Una malla completa implica 14 enlaces por persona y 105 pares posibles. Medir voz simultánea, tráfico, tiempo por cuadro y correcciones visibles. Repetir al desconectar al primero que entró y durante una interrupción de Nostr.

### Puntos de integración comprobados en el recorrido

- `src/acoustics.js` y `src/room-audio.js` ya calculan transmisión por puertas y reflexiones por ambiente. Las voces necesitarán fuentes móviles y volumen independiente.
- `src/music.js` programa notas con un reloj local. Para compartir la pieza hay que calcular la posición de cada oyente desde un origen común.
- `src/controls.js` también cambia el cielo al elegir vistas y restablecer preferencias. Esas acciones personales deben respetar el horario compartido. `src/garden-layout.js` ya contempla reubicar al visitante al cambiar el escenario.
- `src/grip.js`, `src/bottles.js`, `src/coffee.js` y `src/billiards.js` contienen las interacciones a sincronizar. `src/wall-network.js` y `src/contacts.js` aportan los flujos de firma y la referencia de identidad de Naranja.
