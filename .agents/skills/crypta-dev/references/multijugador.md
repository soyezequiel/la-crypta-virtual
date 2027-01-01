# Visitas y objetos compartidos

Leé `src/multiplayer/AGENTS.md` y, para actores o recursos compartidos, `src/multiplayer/avatars/AGENTS.md`. Consultá `docs/multiplayer-lifecycle.md` y `MULTIJUGADOR.md`.

- Identificá al propietario del estado y el ID estable. Buscá cómo se reserva, serializa, restaura y libera en `shared.js`, `fixtures.js` o `inventory.js` del módulo multijugador. Conservá la ruta de juego en solitario.
- Capturá `lab.lifecycle` al instalar cada sistema. Registrá la baja junto a la adquisición. Evitá referencias de sesiones anteriores y limpiá listeners, temporizadores, audio y reservas al salir.
- Probá dos clientes con un agarre simultáneo, transferencia, desconexión y reingreso. Agregá un tercero que llegue tarde para verificar el estado inicial. Al volver a jugar solo, revisá duplicados, posiciones y controles.
- Elegí `npm run test:rules`, `npm run test:actions`, `npm run test:lifecycle` o `npm run test:multiplayer` según el cambio. Para gestos y avatares revisá `test:gestures` y `test:avatars`. Verificá con laboratorios locales aislados, sin relés ni pagos reales. El Director corre en solitario.
