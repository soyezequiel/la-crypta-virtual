# Multijugador de La Crypta

Trabajá desde CryptaWeb. Conservá los cambios locales. Para actores y recursos
compartidos consultá también [avatars/AGENTS.md](avatars/AGENTS.md). El mapa de
propietarios y las mediciones están en [la guía del ciclo de vida](../../docs/multiplayer-lifecycle.md).

## Incorporar un sistema

1. Exportá una función síncrona que reciba `lab`. Agregala a la secuencia en
   `visit.js` después de sus dependencias y antes de `lab.shared.restore()`.
   Los laboratorios mínimos llaman una vez a `beginSession(lab)` de `session.js`.
2. Capturá `const life=lab.lifecycle`. Registrá cada limpieza con `life.add(fn)`
   al adquirir el recurso. Las limpiezas se invocan en orden inverso. Usá
   `{signal:life.signal}` para listeners. Si reemplazás un método, guardalo
   y reponelo. Retirá tus referencias de lab. Solo beginSession asigna lab.disconnect.
3. Usá `life.after(fn)` únicamente para dependencias de restauración en orden
   de registro. La salida se anuncia con la identidad vigente. Al cerrar la red,
   shared bloquea traspasos, restaura el mundo y luego environment repone la noche.
   Conservá escena, controles, renderer, audio global y datos persistentes.
4. Tras cada espera comprobá el gestor capturado, la solicitud y el participante
   o ronda vigentes. Liberá resultados obsoletos y evitá actualizar el diálogo
   desde operaciones vencidas. No uses lab.generation como token local.
5. Conservá las firmas, el protocolo, los permisos y las reglas existentes.
   Usá relés de prueba y cuentas efímeras. Evitá tareas del gestor en el render.

## Verificación

- Ejecutá `npm run build:multiplayer` antes de las pruebas de navegador.
- Corré `npm run test:lifecycle`, `npm run test:lifecycle:stress`,
  `npm run test:rules` y `npm run test:stage`. Si cambiaste red o sincronización,
  repetí actions, cross, multiplayer, scale y continuity según la guía.
- Probá el fallo a mitad de inicio, doble cierre y una segunda visita sin recarga.
  Revisá `lab.lifecycle.errors`, los contadores tras GC y los controles en solitario.
