# Portal entre La Crypta y Obelisk Sky

En **Lugares**, elegí **Obelisco de mesa** en el comedor. Apuntá a la miniatura y tocá **Viajar a Obelisk Sky** o presioná **P**. Confirmá para salir de La Crypta y abrir Sky en la misma pestaña. Si cancelás, te quedás en el comedor. La tecla **E** sigue encendiendo u ocultando el Obelisco para todos.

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

- Ida a `/app` de Sky en producción (`/app/` en local) con `#portal=1&from=lacrypta&spawn=lacrypta`.
- Regreso a la casa con `#portal=1&from=obelisk-sky&spawn=obelisco`.
- Cada destino conoce su punto de llegada. El cliente valida y retira el fragmento al iniciar. El comedor usa la vista 79 y, si no está disponible, el hall (8). Una recarga usa la entrada habitual.
- El origen declarado es informativo. El enlace no transmite cuentas, perfiles, claves, invitaciones, autorizaciones, relés, coordenadas ni direcciones de retorno.
- Para mantener el perfil, elegí la misma cuenta en ambos mundos. Cada sitio administra su sesión. La primera vez puede pedir autorización o emparejamiento. Al regresar con una visita de extensión, La Crypta consulta la cuenta antes de publicar presencia. Ante diferencias o falta de respuesta permite elegir otra vez y conserva la visita anterior.
- Continúan vigentes la autorización de juego de cuatro horas, el bloqueo por pestaña, la limpieza de presencia y voz al salir y la persistencia local y en Nostr.

## Publicación

El portal funciona sin configurar variables cuando los dos sitios publican las versiones compatibles en estas direcciones.

| Sitio | Dirección predeterminada | Variable opcional de compilación |
| --- | --- | --- |
| Obelisk Sky | `https://sky.obelisk.ar/app` | `VITE_OBELISK_PORTAL_URL` |
| La Crypta | `https://lacrypta.vercel.app/` | `VITE_CRYPTA_PORTAL_URL` |

La Crypta usa la dirección de Sky como destino y la de la casa para reconocer su propia ubicación. Sky hace el recorrido inverso. Si se muda un sitio, actualizá su variable en los dos proyectos y recompilá. Para cambiar solo el destino de ida, definí `VITE_OBELISK_PORTAL_URL` en La Crypta. Para cambiar solo el regreso, definí `VITE_CRYPTA_PORTAL_URL` en Sky.

Una variable ausente o en blanco conserva el valor predeterminado. Usá direcciones HTTPS completas, sin credenciales, parámetros ni fragmentos. Un destino inválido o del mismo origen desactiva el botón. Las parejas locales tienen prioridad.
