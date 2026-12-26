# Portal entre La Crypta y Obelisk Sky

En **Lugares**, elegí **Obelisco de mesa** en el comedor. Apuntá a la miniatura y tocá **Viajar a Obelisk Sky** o presioná **P**. La tecla **E** sigue encendiendo u ocultando el Obelisco para todos. El viaje es personal y se realiza en la misma pestaña.

En Sky, elegí ingresar con Nostr o continuar como invitado. Si Sky ya reconoce la cuenta, usa su sesión local. Hacé clic en la fachada de La Crypta y elegí **Entrar a La Crypta Virtual**. El enlace institucional a lacrypta.ar sigue disponible por separado. Al volver, usá **Continuar** para recuperar los controles.

## Prueba local

Usá dos terminales, una por repositorio, con las dependencias instaladas. Mantené el mismo nombre de host en ambos sitios. Los dos servidores solo deben escuchar en la interfaz local.

| Repositorio | Compilación | Vista previa |
| --- | --- | --- |
| CryptaWeb | `npm run build` | `npm run preview -- --host 127.0.0.1 --port 35187 --strictPort` |
| obelisk-sky | `npm run build` | `node node_modules/vite/bin/vite.js preview client --outDir ../dist/client --host 127.0.0.1 --port 35175 --strictPort` |

Abrí [La Crypta](http://127.0.0.1:35187/) o [Sky](http://127.0.0.1:35175/app/). En desarrollo también se admite la pareja 5187 y 5174 con Vite.

Desde CryptaWeb, `node --test tools/portal.mjs` y `npm run test:interactions` comprueban el contrato, el firmante y la separación de acciones. Con las dos vistas previas y Chromium de Playwright instalado, corré los siguientes recorridos por separado.

| Comando | Cobertura |
| --- | --- |
| `node tools/portal-local.mjs signed` | Autorizar una visita local, viajar, regresar con la misma sesión, volver por teclado y simular una cuenta distinta de la extensión. |
| `node tools/portal-local.mjs guest` | Recorrido individual con invitado en Sky. |
| `node tools/portal-local.mjs touch` | Toques en vista móvil horizontal y movimiento reducido. |
| `node tools/portal-local.mjs refused` | Relé que deniega la admisión a una cuenta válida. |

El ensayo usa un contexto descartable, una clave efímera, una extensión NIP-07 simulada y respuestas de relés en memoria. Las peticiones externas de la página se bloquean. Una sesión normal del navegador sí puede usar los relés que tenga configurados cada mundo.

## Contrato v1

- Ida a `/app/` de Sky con `#portal=1&from=lacrypta&spawn=lacrypta`.
- Regreso a la casa con `#portal=1&from=obelisk-sky&spawn=obelisco`.
- Cada destino conoce su punto de llegada. El cliente valida y retira el fragmento al iniciar. El comedor usa la vista 79 y, si no está disponible, el hall (8). Una recarga usa la entrada habitual.
- El origen declarado es informativo. El enlace no transmite cuentas, perfiles, claves, invitaciones, autorizaciones, relés, coordenadas ni direcciones de retorno.
- Para mantener el perfil, elegí la misma cuenta en ambos mundos. Cada sitio administra su sesión. La primera vez puede pedir autorización o emparejamiento. Al regresar con una visita de extensión, La Crypta consulta la cuenta antes de publicar presencia. Ante diferencias o falta de respuesta permite elegir otra vez y conserva la visita anterior.
- Continúan vigentes la autorización de juego de cuatro horas, el bloqueo por pestaña, la limpieza de presencia y voz al salir y la persistencia local y en Nostr.

## Publicación futura

Fuera de las parejas locales, los botones quedan desactivados hasta definir en ambos builds la variable pública `VITE_CRYPTA_PORTAL_URL` con la URL HTTPS exacta de la casa virtual, incluida la ruta y su barra final cuando corresponda. Debe coincidir con la dirección que queda después de las redirecciones, sin parámetros, credenciales ni fragmentos. El destino de Sky es `https://sky.obelisk.ar/app`. Para desactivar el cruce público, compilar sin esa variable. No se necesita un nuevo servicio.
