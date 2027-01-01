# Escena, escala y sonido

Usá la vista original del usuario y una segunda vista lateral. Conservá hora, luces y distancia para comparar. Si el problema depende del movimiento, repetí el recorrido y revisá ambos ojos.

- Para parpadeos inspeccioná caras coplanares, profundidad, caras invertidas, límites de visibilidad, sombras y transiciones de detalle. Aislá el objeto antes de cambiar un material compartido. Verificá a ras de superficie y cruzando el umbral.
- Para tiras de geometría o piezas flotantes revisá vértices, grupos, pivote, malla hija y transformación mundial. Comprobá puertas abiertas y cerradas, desde afuera y adentro. Alineá colisión, contacto y apoyo con la geometría visible.
- Conservá escala humana, alcance del mando, lectura de las pantallas y continuidad al caminar o agacharse. Para muebles que se pueden mover seguí `docs/world-entities.md`.
- Para sonido de una fuente del mundo, verificá origen 3D, orientación del oyente, atenuación, pisos y obstáculos. Caminá alrededor, subí al piso superior y volvé. Evitá duplicar fuentes al reingresar. Para el garage probá la laptop, anterior, siguiente, pausa y reproducción desde el sitio estático con recursos disponibles.
- Revisá `test:audio`, `test:garage`, `test:music`, `test:shadows` y `test:quality` según el alcance. Registrá aparte percepción física y resultado automatizado.
