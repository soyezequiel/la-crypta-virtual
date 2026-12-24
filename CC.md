# La Crypta Digital · Community Call del 15 de diciembre

## Publicar los cambios en la direccion original

Cuando uses la cuenta de Codex que tiene acceso a Sites, ejecutá [Publicar CC en La Crypta.bat](<tools/windows/Publicar CC en La Crypta.bat>). El publicador comprueba que la cuenta apunta al sitio publico original antes de subir archivos. Si Sites no esta disponible, informa el problema y termina. Al completar el despliegue, verifica que el paquete este servido en la-crypta-recorrido.nativegrackle128.chatgpt.site.

## Antes de salir al aire

Usá una sola ventana de servidor. Abrí el recorrido en Chrome con aceleración gráfica. Dejá la consola abierta durante la presentación y cerrala cuando termines.

- **Con público remoto**, ejecutá [CC por Internet.cmd](<tools/windows/CC por Internet.cmd>) en Windows x64. Comparte el recorrido y el muro con cualquiera que tenga el enlace. El servidor local se abre en un puerto libre y espera el enlace público antes de abrir el navegador predeterminado. Si tu navegador predeterminado es otro, copiá la dirección local de la consola en Chrome. La primera vez que se usa en una PC nueva se descarga la versión fijada de cloudflared y se comprueba el SHA-256. El [enlace temporal de Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) está pensado para demostraciones y cambia en cada arranque. Cerrá la consola para cortar el acceso. Los dibujos ya publicados en Nostr pueden permanecer en los relays.
- **En la misma red**, ejecutá [Abrir recorrido individual.cmd](<tools/windows/Abrir recorrido individual.cmd>). El QR usa la IP privada de la PC. El celular necesita acceso a ella y el firewall debe permitir la conexión a Node en esa red. Si hay varias interfaces podés seleccionar la dirección mediante la variable de entorno `CRYPTA_LAN_IP`. Para limitar el servidor al equipo usá `CRYPTA_PRIVATE=1`. En ese modo no hay QR de red.
- **En alojamiento estático**, publicá el contenido completo de `dist`. La app usa el dominio desde donde se abre. Para apuntar el QR de la copia local a ese sitio, definí `CRYPTA_PUBLIC_URL` con su URL completa terminada en barra. La versión estática depende de los relays y la caché del navegador, sin el archivo compartido de Node.

## Durante la demo

1. Elegí **Muro de firmas** en el selector. Dejá el QR lateral visible para ver cómo se dibujan las firmas. Tocá el propio QR para ampliarlo. Mostrá el QR actual del recorrido, porque las capturas de ensayo tienen una dirección de prueba.
2. El invitado abre `firma.html` sin cargar la casa, dibuja con el dedo, elige un lugar y confirma. Puede usar una extensión NIP-07, una app compatible con Nostr Connect o una identidad de invitado creada en ese navegador. Nadie necesita ingresar una clave privada. El dibujo, el alias y la clave pública serán públicos. El alias es de libre elección y la identidad se distingue por su clave. Cada clave tiene una firma. El modo invitado depende del almacenamiento del navegador y no evita que una persona use varias claves.
3. Al terminar, el visitante puede ver su firma o apoyar a Naranja o a La Crypta en el postnet. La invitación a café para Naranja activa la cafetera cuando llega el recibo del muro. En una firma nueva podés abrir la ficha, el perfil y la opción de zap. Para visitantes se abre Primal y el pago depende de que tengan una dirección Lightning configurada.
4. Para el cielo seleccioná **Cielo de zaps**. Activa la noche y mira hacia arriba desde el jardín. Con N podés cambiar la hora durante la visita. Si entra un zap de día o bajo techo, pulsá **Ver el cielo** o elegí ese ambiente más tarde en la misma sesión. Las estrellas pendientes esperan hasta que estés al aire libre de noche.
5. Para el ensayo usá un dibujo que quieras conservar. La publicación es real. Las pruebas automáticas de desarrollo usan datos aislados.

## Firmar desde el celular

Durante la exploración, acercate a 2 metros o menos y apuntá al muro. Tocá **Interactuar con el muro** y elegí **Dejar mi firma**. También podés entrar desde el QR o elegir **Muro de firmas** en el menú. Dibujá, elegí un lugar y tocá **Firmar con Nostr**. Si el navegador ya tiene un firmante, podés usarlo o elegir **Conectar otra app Nostr**.

En la computadora, mantené **E** durante 0,6 segundos para abrir la barra. Si soltás la tecla o dejás de apuntar, se cancela. Con la barra abierta podés tocar una firma para ver su ficha. **Salir** te devuelve al recorrido donde estabas.

Tocá **Abrir Primal o Amethyst**. Si el teléfono no abre tu app, copiá el enlace Nostr Connect y pegalo en la sección de firma remota de una app compatible. Aprobá la conexión y la firma solicitada para el muro. Volvé a la pestaña del recorrido y esperá a ver tu dibujo en la pared. Si cancelás o se vence el enlace, podés iniciar otro intento con el mismo dibujo.

Si el teléfono recarga la pestaña durante la firma, el editor puede recuperar el dibujo, el alias y la posición por hasta 15 minutos. Para continuar hay que volver a tocar **Firmar con Nostr**. El borrador se guarda en la sesión de esa pestaña y no incluye las claves de conexión.

## Archivo y moderación

Las firmas originales se dibujan encima de la capa nueva. Hay 18 lugares por página. Si dos personas eligen el mismo espacio, los eventos se ordenan por fecha e identificador y se reasigna el lugar libre. **Ver firmas** permite recorrer páginas con el año o la edición inaugural. La estrella dorada corresponde al 15 de diciembre de 2026 completo, hora de Buenos Aires. El archivo local `muro.ndjson` queda junto al lanzador y contiene eventos firmados. Guardá una copia si cambiás de PC.

Para ocultar un dibujo durante la transmisión, tocalo y elegí **Ocultar en esta pantalla**. Con una extensión de Nostr, **Moderar con Nostr** permite que Naranja o La Crypta firmen la ocultación para todas las copias que reciban el evento. Esto no elimina los datos ya publicados.

## Alcance técnico

El recorrido lee recibos públicos 9735 de los proveedores Lightning de ambos destinatarios en Primal y nos.lol. Verifica el firmante del proveedor, el pedido, el destinatario y el importe, y deduplica por hash de pago. El ranking conserva las reglas del postnet. Un pago privado sin recibo visible puede no llegar a las demás pantallas. WebLN también puede confirmar el pago local con su preimagen.

El radio tiene un mínimo visible y crece linealmente hasta 2.100 sats. Por encima de esa cifra se suaviza el crecimiento para evitar que tape todo el cielo. Se muestran hasta cuatro estrellas simultáneas y el resto queda en espera. El material y la estela se simulan en el shader de posprocesado. La luz exterior usa normales y profundidad con una máscara aproximada de exteriores.

Para desarrollo, ejecutá `npm run build`, `npm test` y `npm run test:wall`. La última prueba requiere Chrome, una IPv4 de red privada y el puerto 5204 disponible. Usa dos navegadores, publicación simulada en relays, un servidor de prueba con archivo temporal y recibos firmados con claves efímeras.
