# Ideas para La Crypta Virtual

La primera entrega propuesta es la **mesa de ideas del patio** con una vista para Naranja en una página de gestión. Es una forma de sumar propuestas de la comunidad desde el juego y de consultarlas desde afuera. El orden siguiente combina valor para el proyecto, esfuerzo relativo y dependencias.

| Orden | Entrega | Esfuerzo relativo | Motivo |
| --- | --- | --- | --- |
| 1 | Mesa de ideas y primera vista de gestión | Bajo a medio | Es la prioridad indicada y aprovecha las interacciones y la identidad Nostr del juego. |
| 2 | Permisos, micrófono, asientos y saludo | Bajo a medio por mejora | Los permisos habilitan las entregas siguientes. Las mejoras de convivencia se pueden abordar por separado. |
| 3 | Sats entre personas y desde el postnet | Medio | Permite probar destinatarios y confirmaciones de pago antes de asociarlas a inscripciones o compras. |
| 4 | Parrilla y asados con interfaz diegética | Medio a alto | La pizarra, el postnet y las comandas del patio conectan el anuncio del asado con el pago y la lista de asistentes. |
| 5 | Pool competitivo y después metegol | Alto | El pool ya tiene tacadas compartidas. Su inscripción y marcador se pueden reutilizar para el metegol. |
| 6 | Galería paga y después banderas de sponsors | Alto | La galería permite probar la revisión de imágenes y las devoluciones. Las banderas suman cobro mensual y coordinación con la sede física. |
| 7 | Avatares, ropa y accesorios a la venta | Alto | Requiere preparar los modelos y guardar qué compró cada cuenta. |
| 8 | WebXR en Meta Quest | Alto | Exige validar rendimiento en el visor y sincronizar los brazos con mandos y seguimiento de manos. |

## 1. Mesa de ideas del patio

- Cualquiera que visite la mesa puede leer las ideas de los demás. Desde la misma mesa se pueden escribir y enviar propuestas, que quedan guardadas en Nostr.
- Naranja puede consultar las ideas desde una página de gestión separada, sin entrar al mundo 3D. La propuesta para la primera entrega es que el acceso a esa vista sea exclusivo de Naranja.

## 2. Permisos y convivencia

- **Naranja** administra la casa, los roles, los modelos y las ideas.
- **Gorila** puede asignar modelos a otras cuentas con su clave pública de Nostr. La gestión de asados, patrocinios y galería queda para las entregas correspondientes.
- **Animales asignados.** La asignación habilita el modo constructor. Cada cambio firmado identifica los muebles que modifica. El editor avisa si alguien cambió una pieza del borrador antes de guardarlo.
- **Micrófono.** Arranca apagado y el botón de voz se ilumina al entrar. Una pulsación de `V` activa o silencia la voz. El micrófono abierto sigue transmitiendo en segundo plano. La entrada y la ganancia se conservan al recargar. El chat usa `T`.
- **Asientos.** Usá `Q` o el botón para sentarte y levantarte. Las plazas se comparten con los demás jugadores.
- **Saludo.** Usá `1` para saludar y `2` para invitar a chocar las manos o aceptar. El movimiento incluye el torso, la cabeza y las manos.

## 3. Envíos de sats

- **Cara a cara.** Cualquiera puede ponerse frente a otro usuario y mandarle sats directamente.
- **Postnet.** Poder elegir a cualquiera de los animales que tengan una asignación vigente y enviar sats a su cuenta vinculada a Nostr.
- El postnet y los recibos que ya usa el juego sirven de referencia para los flujos siguientes. Antes de usar cobros para eventos, ventas y exhibiciones, queda por definir cómo confirmar y vincular cada pago con lo que pidió la persona.

## 4. Parrilla y asados con interfaz diegética

En el patio se escucha el chisporroteo de la grasa al caer sobre las brasas. La carne se dora de a poco y de la parrilla salen pequeñas bocanadas de humo. Al acercarte, podés leer la pizarra, usar el postnet sobre la mesada y ver cómo el parrillero recibe tu comanda. La cámara se acerca a cada objeto para que puedas leerlo y usarlo dentro de la escena.

1. **Anunciar el asado.** Gorila u otra persona autorizada toma la tiza y escribe la fecha, la hora, el precio por persona y el cupo máximo en la pizarra. Al colgar el cartel «Anotate acá», abre la inscripción. La pizarra muestra cuántas personas se anotaron sobre el total de lugares.
2. **Reservar un lugar.** Tocás la tecla «Me anoto» del postnet junto a la parrilla. En su pantalla aparecen la fecha, el importe en sats y el QR para pagar. Si jugás desde el celular, podés tocar el QR para abrir tu billetera en ese mismo dispositivo.
3. **Confirmar el pago.** Debajo del QR se lee «Esperando pago». Cuando se confirma el cobro, el postnet emite un pitido, la pantalla dice «Ya estás anotado» y la impresora saca una comanda con tu nombre y el sello «Pagado». El contador de la pizarra suma una persona. Si volvés a usar el postnet para ese asado, te muestra tu reserva.
4. **Consultar quién viene.** Del lado del parrillero, Gorila y las demás cuentas autorizadas pueden recorrer las comandas colgadas en un riel y leer quién pagó. El sonido de la impresora avisa que se sumó alguien. Si Gorila llega más tarde, encuentra las comandas del asado en el riel.

**Crear un asado desde gestión.** Gorila o Naranja puede entrar con su cuenta de Nostr desde el celular o la computadora y elegir «Asados → Crear asado» sin cargar el mundo 3D. Completa la fecha, la hora, el lugar, el precio por persona en sats y el cupo máximo de asistentes. Al tocar «Publicar asado», firma el evento en Nostr, abre la inscripción y obtiene el enlace de compra para compartir. El mismo asado aparece en la pizarra del patio con el cartel «Anotate acá».

**Cupo compartido y cierre automático.** Cada asado tiene un único cupo en Nostr para las compras de la web y de la parrilla, con cuenta o como invitado. Cada inscripción con pago confirmado ocupa un lugar. La web, la pizarra y gestión muestran el mismo contador, por ejemplo «29 de 30». Al confirmarse el último lugar, la inscripción se cierra automáticamente en ambos canales, incluso para quienes ya tenían la página o el juego abiertos.

- En la web, «Cupo completo» reemplaza a «Comprar entrada».
- En el patio, el cartel de la pizarra cambia a «Cupo completo» y el postnet deja de ofrecer «Me anoto».
- Ambos canales dejan de generar facturas para ese asado. Quienes ya pagaron pueden seguir consultando su entrada.

**Reserva del último lugar.** Antes de mostrar el QR de pago, la web publica una reserva temporal y comprueba su disponibilidad en ambos relés. El lugar queda ocupado hasta que se confirma el pago o vence la factura. Si falta sincronización se pausan las ventas. Los relés independientes pueden recibir datos con demoras distintas. Si llega un pago que excede el cupo, gestión lo marca para revisión y devolución manual. El contador de entradas confirmadas respeta el máximo.

**Comprar desde la web.** Cada asado tiene una página pública y estática que abre directamente en el celular o la computadora sin cargar el juego. Desde gestión, Gorila o Naranja puede copiar el enlace del evento y compartirlo por WhatsApp, Nostr o en la agenda presencial. La portada también ofrece «Próximos asados».

1. Abrís el enlace, consultás la fecha, la hora, el lugar y el precio en sats y tocás «Comprar entrada».
2. Elegís «Continuar como invitado» o «Entrar con Nostr». Desde el celular podés abrir la factura en tu billetera Lightning. Desde una computadora podés escanear el QR de pago.
3. Al confirmarse el pago, la página muestra el QR de ingreso y ofrece «Guardar entrada» y «Abrir Mis entradas». El enlace público del asado se puede compartir con cualquiera. El enlace de recuperación de cada invitado es privado.

**Consulta desde la página de gestión.** Gorila y Naranja pueden abrir la sección «Asados» desde el celular o la computadora sin cargar el mundo 3D. Al elegir un asado, ven la fecha, la hora, el precio en sats y el total de asistentes confirmados. Una sola lista reúne las compras de la web y de la parrilla con el estado de cada pago.

**Mis entradas.** Se propone una página para asistentes en `/entradas.html`, accesible por enlace directo y desde la portada de La Crypta sin cargar el mundo 3D. Al confirmar el pago, el postnet también ofrece «Abrir Mis entradas» y «Copiar enlace» para guardar el acceso.

Desde el celular, el asistente con cuenta abre «Mis entradas», se identifica con la misma cuenta de Nostr que usó para anotarse, elige el asado por fecha y toca «Mostrar QR». Así puede recuperar su entrada aunque haya pagado desde la computadora o perdido el enlace.

**Propuesta para invitados sin cuenta.** Antes de mostrar la factura, el navegador crea un enlace privado por reserva y lo guarda en «Mis entradas» en ese dispositivo. El invitado puede copiarlo o elegir «Pasar al celular» y escanear el enlace con la cámara. Si cierra la página mientras paga, puede volver a abrir el enlace para consultar el estado. Una vez confirmado el pago, puede mostrar el QR de ingreso o descargarlo como imagen para llevarlo a la puerta.

La web estática genera un secreto aleatorio para cada reserva y lo coloca después del `#` en el enlace. La solicitud de pago firmada incluye el identificador del asado y una referencia calculada a partir del secreto. Al abrir el enlace, «Mis entradas» calcula esa referencia y busca el recibo correspondiente en Nostr. En la puerta, gestión vuelve a comprobar la referencia del QR, el pago y el estado de ingreso. El recibo público por sí solo no permite reconstruir el QR. [Fragmentos de URL](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment) y [recibos de zaps](https://github.com/nostr-protocol/nips/blob/master/57.md)

El enlace y el QR funcionan como una entrada al portador. Quien tenga una copia puede usarla. Si el invitado borra los datos del navegador y pierde todas las copias, no hay recuperación automática por nombre. Conviene ofrecer «Guardar entrada» al confirmar el pago.

**Entrada por mensaje privado a uno mismo.** Si el asistente usa una extensión Nostr compatible con NIP-44 y tiene relés de mensajes configurados, la web solicita autorización para enviarle a su propia cuenta la fecha, la hora, el lugar y un enlace privado que abre el QR en «Mis entradas». Queda pendiente adjuntar también la imagen cifrada. [Mensajes privados de Nostr (NIP-17)](https://github.com/nostr-protocol/nips/blob/master/17.md)

Si el asistente cerró la página antes de la confirmación o el envío falló, puede volver a «Mis entradas» y tocar «Enviarme el QR». Si su cliente de Nostr solo muestra el texto, puede abrir el enlace. El mismo QR está disponible en «Mis entradas» aunque el cliente no muestre el chat propio.

**Control de ingreso en la sede física.** Cada inscripción confirmada tiene un QR de entrada único para ese asado. El QR del postnet sirve para pagar y el de entrada identifica la reserva.

En la puerta, Gorila o Naranja elige el asado en la página de gestión, toca «Escanear entrada» y apunta la cámara del celular al QR del asistente. La página consulta la reserva y el pago registrados para ese evento. Si el pago está confirmado, muestra el nombre de la persona o la referencia del invitado y la opción «Registrar ingreso». Si la entrada ya se usó, indica la hora de ingreso. También avisa si falta confirmar el pago, el QR corresponde a otro asado o la reserva es desconocida.

La página de compra, la página de gestión, la pizarra y las comandas consultan los mismos datos del asado en Nostr, donde quedan vinculados el evento, cada inscripción y su comprobante de pago. Las compras confirmadas por la web también suman al contador de la pizarra y generan su comanda. La página de gestión registra quién ingresó y a qué hora. Queda para evaluar más adelante el aviso por mensaje privado a Gorila.

**Validación pendiente.** Comprobar que Primal conserva la referencia única de la reserva en la solicitud incluida en el recibo firmado. El [postnet](../src/zaps.js) admite facturas cuya descripción solo identifica el alias. Al escanear la entrada, gestión debe verificar el pago, el importe y la reserva del asado. Cada pago habilita una sola entrada y los reenvíos reutilizan el mismo QR. El QR queda fuera del recibo público. [Recibos de zaps (NIP-57)](https://github.com/nostr-protocol/nips/blob/master/57.md)

## 5. Pool y metegol competitivos

- **Pool por equipos.** Implementado en el comedor. La inscripción, la confirmación de equipos y el resultado se ven en el marcador de la pared. Las partidas de bola 8 admiten uno o dos jugadores por lado. [Reglas y controles](../MULTIJUGADOR.md#pool-por-equipos)
- **Metegol después.** Convertir la interacción actual en una partida multijugador completa con controles, goles y equipos. Reutilizar la inscripción y el marcador del pool para mostrar en su propia pantalla quién juega, los puntajes y el resultado. Las partidas y los resultados quedan en Nostr.

## 6. Galería paga y patrocinio de banderas

- **Galería del garaje.** Cualquiera puede subir una imagen, pagar para exhibirla y enviar la solicitud a revisión. Si se aprueba, se ve en un cuadro dentro del garaje. Si se rechaza, en gestión aparece la devolución pendiente para que quien modera pueda tramitarla.
- **Banderas de sponsors.** Una persona u organización envía su bandera en JPG o PNG y paga el precio establecido por Gorila o Naranja. La solicitud queda pendiente hasta que uno de ellos revise la imagen y decida si la aprueba. La suscripción es mensual y cubre la exhibición en La Crypta Virtual y en la sede física. La Crypta se ocupa de la colocación física.
- **Gestión desde afuera del juego.** Naranja y Gorila pueden consultar las solicitudes de la galería y de patrocinio, ver la imagen y el estado del pago, aprobar o rechazar y gestionar las devoluciones que correspondan. Los estados de solicitud, pago y aprobación quedan registrados en Nostr.
- **Investigación pendiente.** Definir el cobro mensual de las banderas, las renovaciones, qué pasa con el cobro ante rechazo o vencimiento y cómo se coordina la exhibición física. Los sats son el medio de pago planteado y queda abierta la posibilidad de aceptar otro.

## 7. Avatares, personalización y reparto de ingresos

- Mejorar el modelo genérico para vestirlo y crear más personajes y cuerpos. Agregar gorros, ropa y accesorios, incluidos ítems que puedan usar los animales compatibles.
- Comprar modelos e ítems con sats y equiparlos en el personaje. La Crypta recibe inicialmente el pago. Nostr conserva el registro de la compra y del pago vinculado a la cuenta, de modo que la persona pueda volver a usar lo que compró.
- Los enlaces de ventas usan `lacryptavirtual@rizful.com` con reparto 50/50. Los enlaces nuevos de patrocinio de banderas usan `lacryptabanderas@rizful.com` con 35 % para Naranja y 65 % para La Crypta. El motor conserva la política de cada pedido. La tienda, la aprobación de banderas y las suscripciones mensuales siguen pendientes. [Política de reparto](payments-distribution.md)

## 8. WebXR para Meta Quest

- Entrar a La Crypta desde el navegador del visor, recorrerla en realidad virtual y usar los controles de Quest.
- Hacer que los brazos del avatar imiten los movimientos de la persona y que los demás jugadores puedan verlos. Probar primero con mandos y después con seguimiento de manos sin mandos. Validar el rendimiento en el visor antes de ampliar la experiencia.

## Referencias del proyecto

- [Interacciones, voz, roles y persistencia multijugador](../MULTIJUGADOR.md)
- [Postnet y actividades de la casa](../README.md)
- [Gestos multijugador](gestos-multijugador.md)
