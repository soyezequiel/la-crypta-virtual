# Gestos en la visita compartida

Los botones aparecen al entrar en grupo. También podés usar la fila superior del teclado.

| Tecla | Acción |
| --- | --- |
| 1 | Saludar con la mano. |
| 2 | Invitar a chocar las manos o aceptar la invitación que recibiste. |
| 3 | Rechazar o cancelar una invitación. |

Para chocar las manos, párense frente a frente, a un paso de distancia. La invitación dura seis segundos. Si hay más de una persona al alcance, se elige a quien esté más alineada con tu mirada. La invitación muestra su nombre y podés cancelarla. El chat conserva los números mientras escribís.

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
