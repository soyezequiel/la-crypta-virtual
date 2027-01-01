# Operar el Director

Consultá [la guía de la sesión](../../../memoria/QUEST.md). Desde la raíz usá `node .agents/skills/crypta-dev/scripts/conectar-quest.mjs` con estas opciones.

| Pedido | Opciones | Efecto |
| --- | --- | --- |
| Comprobar el visor | sin opciones o `--wifi` | Consulta ADB, autenticación local y respuesta HTTP desde Quest. No reinicia ni abre el navegador. |
| Reabrir la pestaña | `--abrir` | Reutiliza la sesión o inicia una si falta. Solicita abrirla en el visor. |
| Abrir por red | `--wifi --abrir` | Requiere una Quest inalámbrica autorizada. Restablece el vínculo del puerto por ese transporte. |
| Probar cambios nuevos | `--wifi --reiniciar` | Cierra la sesión local anterior, recompila y solicita la apertura. Omití `--wifi` si se pidió USB. |
| Habilitar Wi-Fi desde un USB autorizado | `--wifi --abrir --habilitar-wifi` | Activa ADB TCP 5555 en el visor y usa la dirección privada de su propia interfaz inalámbrica. También admite `--reiniciar`. |

Habilitá ADB por red solo si se pidió usarlo y la red es de confianza. Preferí el transporte inalámbrico ya autorizado. Si no hay una conexión autorizada ni cable, pedí despertar el visor o conectar USB. No explores la red ni emparejes otros equipos. Si se desea desactivar el modo TCP al terminar, con USB conectado usá `adb -s SERIAL usb` sobre el visor confirmado. Esto interrumpe el transporte inalámbrico.

El lanzador puede enviar la apertura por USB mientras ambos están conectados. El script vuelve a establecer el puerto sobre el transporte elegido. Para confirmar independencia del cable repetí la comprobación `--wifi` tras retirarlo. Distinguí la respuesta de red, la apertura del navegador y la entrada real a VR. El comando de apertura por sí solo no demuestra que se vea el mundo.
