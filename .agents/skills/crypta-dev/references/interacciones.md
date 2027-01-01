# Controles y física

Antes de editar leé `src/interactions/AGENTS.md` y `docs/interaction-refactor.md`. En el registro, menor número equivale a mayor prioridad. Conservá la distinción entre detectar, describir y ejecutar. Una detección no reserva objetos. Un candidato bloqueado puede impedir las acciones que le siguen.

Para agarres seguí el mando y botón de origen, propiedad del objeto, contacto, cambio de mano, liberación y pérdida de seguimiento. Probá ambos lados, manos simultáneas y traspaso en el mismo cuadro. Separá la mano que sostiene de la que apunta. Al abrir/cerrar un menú o grabar, una liberación debe llegar una sola vez a su dueño. Evitá que dibujar dispare además un objeto o active un artefacto cercano.

- Probá alcanzar a escala humana, tomar de un soporte, pasar de mano, apoyar sin impulso, soltar en movimiento y volver a tomar. Revisá objetos detrás de superficies y muebles movidos.
- Probá clic con mira y puntero libre, tacto y XR según corresponda. Cubrí controles normales y Director por separado.
- `npm run test:interactions` y `npm run test:xr-round2` cubren prioridades y física. Elegí además pruebas específicas de `package.json`, como `test:bottles`, `test:cup` o `test:chairs`. Para la regresión de agarre del Director usá `verificar-cambios.mjs --navegador`.
