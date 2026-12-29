# Ideas para La Crypta Virtual

La primera entrega propuesta es la **mesa de ideas del patio** con una vista para Naranja en una página de gestión. Es una forma de sumar propuestas de la comunidad desde el juego y de consultarlas desde afuera. El orden siguiente combina valor para el proyecto, esfuerzo relativo y dependencias.

| Orden | Entrega | Esfuerzo relativo | Motivo |
| --- | --- | --- | --- |
| 1 | Mesa de ideas y primera vista de gestión | Bajo a medio | Es la prioridad indicada y aprovecha las interacciones y la identidad Nostr del juego. |
| 2 | Permisos, micrófono, asientos y saludo | Bajo a medio por mejora | Los permisos habilitan las entregas siguientes. Las mejoras de convivencia se pueden abordar por separado. |
| 3 | Sats entre personas y desde el postnet | Medio | Permite probar destinatarios y confirmaciones de pago antes de asociarlas a inscripciones o compras. |
| 4 | Parrilla y asados con inscripción | Medio a alto | Primer uso de los pagos para un evento, con una lista de asistentes confirmados. |
| 5 | Pool competitivo y después metegol | Alto | El pool ya tiene tacadas compartidas. Su inscripción y marcador se pueden reutilizar para el metegol. |
| 6 | Galería paga y después banderas de sponsors | Alto | La galería permite probar la revisión de imágenes y las devoluciones. Las banderas suman cobro mensual y coordinación con la sede física. |
| 7 | Avatares, ropa y accesorios a la venta | Alto | Requiere preparar los modelos y guardar qué compró cada cuenta. |
| 8 | WebXR en Meta Quest | Alto | Exige validar rendimiento en el visor y sincronizar los brazos con mandos y seguimiento de manos. |

## 1. Mesa de ideas del patio

- Cualquiera que visite la mesa puede leer las ideas de los demás. Desde la misma mesa se pueden escribir y enviar propuestas, que quedan guardadas en Nostr.
- Naranja puede consultar las ideas desde una página de gestión separada, sin entrar al mundo 3D. La propuesta para la primera entrega es que el acceso a esa vista sea exclusivo de Naranja.

## 2. Permisos y convivencia

- **Naranja como administrador.** Puede acceder a todas las funciones de gestión y probar todos los flujos como desarrollador.
- **Gorila.** Puede asignar a otra persona un modelo de animal, crear asados y gestionar solicitudes de patrocinio y de la galería. La asignación de un modelo y el permiso para administrar son dos decisiones distintas.
- **Animales asignados.** Todos pueden usar el modo constructor. Hoy la documentación describe su uso con Naranja. Al ampliarlo, queda por definir cómo se guardan los cambios si dos personas construyen a la vez.
- **Micrófono.** Micrófono abierto como modo predeterminado. Una pulsación corta de `B` activa o silencia el micrófono. La interfaz indica si está activo y reacciona al volumen al hablar. Queda pendiente definir si el chat de texto cambia de `Enter` y qué tecla usaría.
- **Asientos.** Poder sentarse y levantarse en todos los sillones y sillas de la casa. Los demás jugadores ven quién está sentado.
- **Saludo.** Mejorar el gesto entre dos avatares para que el acercamiento, las posturas, el contacto y la sincronización se vean naturales.

## 3. Envíos de sats

- **Cara a cara.** Cualquiera puede ponerse frente a otro usuario y mandarle sats directamente.
- **Postnet.** Poder elegir a cualquiera de los animales que tengan una asignación vigente y enviar sats a su cuenta vinculada a Nostr.
- El postnet y los recibos que ya usa el juego sirven de referencia para los flujos siguientes. Antes de usar cobros para eventos, ventas y exhibiciones, queda por definir cómo confirmar y vincular cada pago con lo que pidió la persona.

## 4. Parrilla y eventos de asado

- Una parrilla en el patio con carne asándose y un aspecto realista.
- Gorila y otras cuentas autorizadas pueden anunciar un asado. Para anotarse, la persona se acerca a la parrilla y paga en sats. El pago confirmado la deja inscripta. El evento, la inscripción y el registro del pago quedan vinculados en Nostr.
- Gorila puede ver en el juego quién se anotó y quién pagó. Queda por decidir si el juego avisa con una notificación o alcanza con mostrar la lista. Un mensaje privado queda como posibilidad posterior.

## 5. Pool y metegol competitivos

- **Pool primero.** Una pantalla en la pared muestra quién juega, los equipos y el marcador o resultado. Los jugadores se anotan y eligen equipo a la izquierda o a la derecha de la pantalla. Cuando se confirman los equipos, se acomodan todas las bolas en su posición inicial y arranca la partida con reglas y turnos. En Nostr quedan las partidas, los equipos y los resultados.
- **Metegol después.** Convertir la interacción actual en una partida multijugador completa con controles, goles y equipos. Reutilizar la inscripción y el marcador del pool para mostrar en su propia pantalla quién juega, los puntajes y el resultado. Las partidas y los resultados quedan en Nostr.

## 6. Galería paga y patrocinio de banderas

- **Galería del garaje.** Cualquiera puede subir una imagen, pagar para exhibirla y enviar la solicitud a revisión. Si se aprueba, se ve en un cuadro dentro del garaje. Si se rechaza, en gestión aparece la devolución pendiente para que quien modera pueda tramitarla.
- **Banderas de sponsors.** Una persona u organización envía su bandera en JPG o PNG y paga el precio establecido por Gorila o Naranja. La solicitud queda pendiente hasta que uno de ellos revise la imagen y decida si la aprueba. La suscripción es mensual y cubre la exhibición en La Crypta Virtual y en la sede física. La Crypta se ocupa de la colocación física.
- **Gestión desde afuera del juego.** Naranja y Gorila pueden consultar las solicitudes de la galería y de patrocinio, ver la imagen y el estado del pago, aprobar o rechazar y gestionar las devoluciones que correspondan. Los estados de solicitud, pago y aprobación quedan registrados en Nostr.
- **Investigación pendiente.** Definir el cobro mensual de las banderas, las renovaciones, qué pasa con el cobro ante rechazo o vencimiento y cómo se coordina la exhibición física. Los sats son el medio de pago planteado y queda abierta la posibilidad de aceptar otro.

## 7. Avatares, personalización y reparto de ingresos

- Mejorar el modelo genérico para vestirlo y crear más personajes y cuerpos. Agregar gorros, ropa y accesorios, incluidos ítems que puedan usar los animales compatibles.
- Comprar modelos e ítems con sats y equiparlos en el personaje. La Crypta recibe inicialmente el pago. Nostr conserva el registro de la compra y del pago vinculado a la cuenta, de modo que la persona pueda volver a usar lo que compró.
- Incorporar un porcentaje configurable de ingresos para Naranja en patrocinios y ventas de La Crypta. Definir el reparto antes del primer lanzamiento comercial de la etapa 6. Queda por precisar si se aplica también a la galería y a las inscripciones a asados.

## 8. WebXR para Meta Quest

- Entrar a La Crypta desde el navegador del visor, recorrerla en realidad virtual y usar los controles de Quest.
- Hacer que los brazos del avatar imiten los movimientos de la persona y que los demás jugadores puedan verlos. Probar primero con mandos y después con seguimiento de manos sin mandos. Validar el rendimiento en el visor antes de ampliar la experiencia.

## Referencias del proyecto

- [Interacciones, voz, roles y persistencia multijugador](../MULTIJUGADOR.md)
- [Postnet y actividades de la casa](../README.md)
- [Gestos multijugador](gestos-multijugador.md)
