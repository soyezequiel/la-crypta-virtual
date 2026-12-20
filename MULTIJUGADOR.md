# La Crypta compartida

**Especificación de experiencia para producción · En diseño · 20 de diciembre de 2026**

Entrás con Nostr y escuchás a dos personas jugando al billar. Al abrir la puerta del salón distinguís mejor sus voces. Una te escribe «¿Un café?» y el mensaje aparece sobre su cabeza. En el comedor te ofrece la taza. La aceptás, salís al jardín y la dejás en una silla. Si mañana volvés y nadie la movió ni restauró la casa, la encontrás ahí.

## Entrar y volver

- **Entrar con Nostr** lleva a un único mundo compartido. Los visitantes se descubren automáticamente. La primera persona en entrar puede irse en cualquier momento. **Explorar a solas** permite recorrer la casa sin iniciar sesión, con los cambios de esa visita aislados del mundo compartido.
- La primera visita empieza en la entrada. Las siguientes recuperan la última posición estable y orientación de esa cuenta. Si alguien se desconectó en el aire, en plena caída o donde ahora hay un escenario, reaparece de pie en el punto transitable más cercano del mismo piso. La entrada queda como último recurso.
- Para retomar la visita desde otro dispositivo, queda por confirmar la propuesta de sincronizar una copia cifrada del último punto seguro con la propia cuenta. Se guardaría al detenerse, con frecuencia limitada, y se conservaría una copia local para los cierres inesperados.
- Cada visitante tiene un modelo simple, un color de una paleta común, su nombre de Nostr y una foto de perfil visible al acercarse. El grupo evita repetir colores mientras haya tonos disponibles. Los cuerpos pueden atravesarse al caminar.
- El objetivo inicial es **15 personas simultáneas**, con margen para medir grupos mayores. La experiencia incluye escritorio y celular. Quien llega tarde recibe la casa actual, las personas presentes y las acciones en curso antes de poder manipular objetos.

## Hablar desde la casa

**Voz.** La voz sale de la posición del personaje. Al girar la cámara se percibe de qué lado llega. Al alejarse baja de volumen. Una puerta entornada deja pasar parte de la conversación y al cerrarla se pierden primero los agudos. El sonido cambia entre el patio, el pasillo y la cocina. Dos personas cerca en planta pero en pisos distintos se oyen según las conexiones acústicas de la casa.

Cada persona elige entre **micrófono abierto** y **pulsar para hablar**. En el segundo modo, la voz se transmite mientras se mantiene presionada una tecla o el botón táctil. Cada visitante puede ver cuándo está transmitiendo, silenciar su micrófono o silenciar a otra persona. Se puede escuchar y escribir aunque se rechace el permiso. La voz viaja por WebRTC entre participantes dentro del alcance acústico. La aplicación descarta el audio tras reproducirlo. [Permisos de micrófono en el navegador](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

**Texto.** Al enviar un mensaje aparece una burbuja breve sobre el avatar, legible de cerca. Pierde presencia con la distancia y desaparece al quedar el personaje detrás de una pared. Mientras se escribe, las teclas dejan de mover al personaje o activar objetos. En celular se accede con un toque. Los mensajes se entregan a los visitantes cercanos y caducan en pantalla. Quien entra después encuentra la conversación en curso, sin historial. La referencia es la comunicación espacial de *Big Walk*. [Voz por proximidad](https://bigwalk.game/presskit/) · [Texto a distancia](https://www.gamerbraves.com/big-walk-preview-a-co-op-adventure-where-communication-does-the-heavy-lifting/)

## Tocar, pasar y tirar

| Acción | Lo que ve el grupo |
| --- | --- |
| Agarrar una silla | Una sola persona puede sostenerla. Mientras la mueve, los demás ven quién la sostiene. Si esa persona se desconecta, la silla queda libre y cae desde su última posición conocida. |
| Devolver un objeto | Cualquiera puede usar **R** o **Devolver** para poner en su lugar el objeto que sostiene. Solo los animales pueden reponer objetos rotos. |
| Pasar una taza | Quien la sostiene elige **Ofrecer** al mirar a alguien cercano. La otra persona acepta con la mano libre. El mismo objeto cambia de mano una sola vez, con la cantidad de café que tenía. Si se alejan o rechazan la oferta, la taza sigue en la mano original. |
| Tirar una silla | Un impacto con suficiente fuerza derriba al personaje en la dirección del golpe. El personaje suelta lo que lleva, cae al suelo y se levanta automáticamente a los dos segundos. Al levantarse queda protegido de nuevos derribos durante unos segundos. Los demás ven la caída articulada y la recuperación. Un roce o cruzarse caminando permite seguir de pie. La referencia es la reacción física al impacto de *PEAK*. [Ejemplo de derribo](https://peak.wiki.gg/wiki/Snowball) |
| Jugar al billar | Todos ven la tacada, los rebotes y las bolas que caen. La mesa completa queda ocupada durante el tiro. Cuando las bolas se detienen, cualquiera puede jugar desde esa posición. |
| Modificar la casa | Se comparten las puertas, luces, sillas, recipientes, cantidades de líquido, velas rotas y demás objetos interactivos. Los efectos breves, como gotas y chispas, se dibujan localmente. Los resultados que afectan la próxima interacción se conservan. |

## Hora y música

El cielo sigue el amanecer, el atardecer y la hora local de Buenos Aires según la fecha. Cualquier visitante puede usar el selector físico del patio para cambiar a día o noche durante **15 minutos**. Al terminar ese plazo, el cielo vuelve automáticamente al horario de Buenos Aires. Propongo una placa pequeña con sol y luna grabados y una posición central para volver al horario natural. En el mundo compartido sustituye a la tecla **N**. La transición es gradual y común a todos.

Todos los navegadores reciben la misma hora de vencimiento. Entrar a mitad del cambio permite ver el mismo cielo por el tiempo restante. Al recuperar la casa tras una noche vacía, se descartan los cambios de horario que ya vencieron.

La música comparte pieza, instante de inicio y estado de reproducción. Quien llega en el segundo 42 escucha desde ahí. El volumen es personal y la acústica depende de dónde está cada uno. Silenciar, pausar el recorrido o bloquear el celular afecta solo a esa persona. Al volver, la reproducción se ajusta al momento del grupo. Las piezas que hoy se disparan por una acción individual, como mirar el Obelisco, necesitan un disparador compartido para que todos escuchen la misma interpretación.

## Animales de La Crypta

| Identidad verificada | Facultades en el mundo compartido |
| --- | --- |
| Visitante con Nostr | Conversar, recorrer la casa, interactuar con los demás, devolver el objeto que sostiene y usar el selector del patio. |
| Cualquier animal de La Crypta | Además puede reponer objetos rotos, restaurar la casa manualmente, elegir la duración de una expulsión y activar o quitar el montaje de eventos. |
| Naranja | Tiene las facultades de los animales y es la única cuenta que decide quién es animal, qué animal es y cuándo deja de serlo. |

Naranja firma el registro de animales desde su cuenta. El nombre y la foto son datos de presentación. Cada navegador verifica la clave pública y la última versión válida del registro antes de aceptar una acción privilegiada. La asignación queda disponible aunque Naranja esté desconectado. Al principio todos usan los modelos genéricos. Más adelante, el registro permitirá asociar a Naranja con el tigre y a cada animal con su modelo.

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
