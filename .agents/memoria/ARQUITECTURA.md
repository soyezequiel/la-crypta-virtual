# Mapa del juego

Rutas relativas a CryptaWeb. Vite compila el sitio y Three.js dibuja la casa. El mundo de la casa usa metros, plano XY y Z vertical. Separá las poses de referencia de WebXR de las transformaciones en el mundo de la casa. Verificá el espacio de cada vector antes de aplicar un desplazamiento.

| Sistema | Punto de entrada y propietarios |
| --- | --- |
| Arranque, render y movimiento | `src/main.js`, `src/renderer.js`, `src/walk.js`, `src/controls.js` |
| Casa y mobiliario | `src/house.js`, `src/room-plan.js`, `src/world-entity.js`, `tools/pack-house.mjs`. Ver [entidades](../../docs/world-entities.md). |
| Sectores y luz | `src/scene-visibility.js`, `src/portal-visibility.js`, `src/visibility-budget.js`, `src/daylight.js`, `src/shadow-regions.js`, `src/mirrors.js` |
| Entrada y resolución | `src/interactions/input.js`, `registry.js`, `resolver.js` y adaptadores del mismo directorio. Ver [contrato](../../src/interactions/AGENTS.md). |
| Objetos | `src/bottles.js`, `src/bottle-physics.js`, `src/bottle-collisions.js`, `src/grip.js`, `src/doors.js`, `src/extinguisher.js`, `src/billiards.js` |
| Quest | `src/xr/session.js` coordina eventos, `tracking.js` sigue poses, `locomotion.js` gestiona movimiento, `performance.js` adapta la carga. Revisá también `multiview.js` y `visibility.js`. |
| Manos locales en VR | `src/xr/tracking.js` resuelve las articulaciones y las puntas de contacto en metros. `glove.js` transforma la malla de `glove-geometry.js` desde milímetros. `glove-material.js` sombrea los guantes y dibuja las esferas de las muñecas. `hand-contacts.js` conserva los contactos con el mundo. |
| Director | `src/director/index.js` coordina. `media.js`, `video.js`, `history-video.js` capturan. `motion.js`, `spatial.js`, `world.js` y `inspection.js` registran contexto. `desktop.js` atiende PC. |
| Datos locales | `tools/director/start.mjs` compila e inicia, `server.mjs` sirve, `store.mjs` administra notas, `notes.mjs` consulta y `replay.mjs` reproduce. |
| Audio | `src/sound.js`, `src/acoustics.js`, `src/room-audio.js`, `src/garage-player.js`, `src/laptop.js` |
| Visitas | `src/multiplayer/session.js`, `visit.js`, `shared.js` y `fixtures.js`. Ver [ciclo de vida](../../docs/multiplayer-lifecycle.md). |
| Exterior | `src/villanueva.js`, `src/street-layout.js`, `src/vehicles.js`, `src/street-actions.js` y las fachadas `src/villa-*.js` |
| Servicios | `src/payments/` y `src/portals/`. Consultá [seguridad de pagos](../../docs/payments-security.md) y [portal](../../docs/portal.md). |

Las instrucciones de desarrollo y memoria viven en `.agents/`, fuera de `public/` y de las importaciones del juego.
