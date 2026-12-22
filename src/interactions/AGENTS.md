# Interacciones

Trabajá desde CryptaWeb. La [auditoría y matriz](../../docs/interaction-refactor.md) explica prioridades, alcance y mediciones.

## Incorporar una acción

1. Leé el contrato JSDoc de registry.js y el adaptador relacionado en scene.js, hand.js o coffee.js. Para un propietario independiente, agregá su función en el adaptador apropiado o junto a la funcionalidad. Conectala una vez en index.js. Una acción temporal puede usar state.interactions.register y guardar la función de baja.
2. Usá un id único. La intención predeterminada es interact. Menor prioridad numérica va primero y los empates respetan el orden de alta. Elegí la posición comparando con la matriz y agregá un caso cruzado. Si no hay objetivo devolvé un valor falso desde detect. available falso bloquea el resto.
3. La mira usa pointer nulo. Con coordenadas respetá el impacto directo. Detectá y describí sin modificar el mundo ni solicitar reservas. Los resultados del frame son solo para presentar. execute llama al método vigente del propietario, que valida y sincroniza. Si el dueño rechaza devolvé false. Si absorbe la entrada sin ejecutar devolvé 'consumed'. Ninguno de esos resultados prueba la acción siguiente.
4. Un describe puede devolver texto o un objeto con label, pool, precise o keepTip. Omitilo para barras independientes. No escribas en el DOM desde detect ni agregues un bucle de render.
5. Si la acción vive en una visita, leé [multiplayer/AGENTS.md](../multiplayer/AGENTS.md) y registrá inmediatamente la baja con lab.lifecycle.add. Consultá los hooks al actuar, pueden cambiar durante la visita. No guardes eventos o referencias a candidatos de otro frame.
6. Para otro dispositivo traducí sus eventos en input.js y usá las intenciones existentes. Conservá fuente, cancelación y diferencias entre mira y punto. Movimiento, captura y navegación siguen en controls.js.

## Comprobar

- npm run test:interactions cubre prioridades, estados, barras y bajas. Sumá casos en tools/interaction-priorities.mjs o tools/interaction-core.mjs.
- Compilá con npm run build y npm run build:multiplayer antes de npm run test:interaction-scene. El ejemplo real está en tools/interaction-lamp.mjs. Las pruebas usan Headless Shell de Playwright y relés de ensayo. En Windows el helper test-browser.mjs simula Pointer Lock. Usá credenciales efímeras y simulaciones para pagos y mensajes.
- Corré las pruebas del propietario y npm run test:controls. Medí con npm run bench:interactions sin otros ensayos de GPU en paralelo. No cambies verificaciones para enmascarar diferencias.
