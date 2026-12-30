# Gestos en la visita compartida

Los botones aparecen al entrar en grupo. También podés usar la fila superior del teclado.

| Tecla | Acción |
| --- | --- |
| 1 | Saludar con la mano. |
| 2 | Invitar a chocar las manos o aceptar la invitación que recibiste. |
| 3 | Rechazar o cancelar una invitación, o guardar la moneda. |
| 4 | Sacar la moneda para enviar un zap o retomar el pago pendiente. |

Para chocar las manos, párense frente a frente, a un paso de distancia. La invitación dura seis segundos. Si hay más de una persona al alcance, se elige a quien esté más alineada con tu mirada. La invitación muestra su nombre y podés cancelarla. El chat conserva los números mientras escribís.

## Enviar un zap

Entrá con Nostr y acercate a menos de 3,5 metros de otra persona. Mirala y presioná **4** o tocá **Zap**. La moneda queda vinculada a esa cuenta. Verificá el nombre y la dirección Lightning del perfil antes de pagar. Para recibir, el perfil necesita una dirección Lightning en `lud16` con soporte de zaps.

Ajustá los sats con la rueda, los botones **−** y **+** o escribiendo sobre el grabado. Elegí la extensión WebLN o el QR y firmá la solicitud de zap público. Podés escanear el QR o tocarlo para abrir la billetera. Si guardás la moneda con una factura pendiente, **4** vuelve a abrirla durante la misma visita.

Cuando la billetera confirma el pago, los sats ya se enviaron. La moneda se vuelve dorada y podés tocarla o elegir **Lanzar moneda**. El receptor comprueba el recibo de su proveedor en Nostr para mostrar el lanzamiento a los demás. Si se desconecta, podés lanzar la moneda al cielo.

## Funcionamiento

Los controles pertenecen a la visita. Se registran en el sistema de interacciones y se eliminan al salir. Los mensajes viajan por los canales de datos de la sesión. No se guardan en el historial. Cada espectador espera una confirmación de ambos jugadores antes de animar la pareja.

Las manos se calculan a partir del hombro, el codo y la muñeca de cada esqueleto. La vista en primera persona dibuja solo el brazo que hace el gesto. Los demás y los espejos muestran el cuerpo completo.

## Pruebas locales

Desde CryptaWeb, ejecutar en orden

```powershell
npm run test:avatars
npm run build:multiplayer
npm run test:gestures
node tools/mp-mirrors.mjs --loopback
```

La prueba de gestos usa cuentas temporales y tres clientes locales. Prueba el teclado, una pantalla táctil emulada, el rechazo, la cancelación y la sincronización del contacto con un espectador. Las capturas quedan en `work/gestos`.
