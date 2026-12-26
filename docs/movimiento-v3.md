# Movimiento compartido de La Crypta

Los animales y el visitante básico usan [gait.js](../src/multiplayer/avatars/capabilities/gait.js). Las demás personas y el espejo ven el mismo sistema de movimiento. El cambio se aplica en tiempo de ejecución y mantiene los GLB originales.

![Los 15 animales en la prueba de marcha](avatars/gait-v3.png)

## Incorporar otro personaje

1. Prepará el esqueleto en la pose de reposo, con Y hacia arriba y Z hacia adelante. Seguí el [contrato de avatares](../src/multiplayer/avatars/AGENTS.md) y registrá la definición en [characters.js](../src/multiplayer/characters.js).
2. El cargador crea un controlador por actor antes de rotar el modelo a los ejes de la casa. La longitud de la pierna limita la zancada. La posición de cada mano respecto del hombro determina cuánto bajar el brazo desde la pose de modelado.
3. Ajustá `locomotion.armSwing` para cambiar el balanceo en radianes. `armRest` fija una corrección mínima de apertura para brazos particularmente separados. Revisá el espacio entre el cuerpo, los codos y la ropa al caminar y al sentarse.
4. Pasá al actor la posición interpolada de los pies en metros, el rumbo en radianes y el instante de presentación en milisegundos mediante `actor.update`. El controlador interno recibe el tiempo en segundos. Los visores que llaman al rig sin posición conservan una marcha de muestra.

## Funcionamiento

La distancia horizontal determina el avance del ciclo. El controlador proyecta el movimiento sobre los ejes del personaje para distinguir avance, retroceso y pasos laterales. Cada pierna alterna apoyo y vuelo. El cálculo de dos segmentos de [crouch.js](../src/multiplayer/avatars/capabilities/crouch.js) usa las longitudes del muslo y de la pierna para orientar rodilla y tobillo. La cadera acompaña el cambio de apoyo y los brazos siguen el paso opuesto con un pequeño retraso.

Al parar, la amplitud decae. Si la posición cambia de golpe o se interrumpe el muestreo, esa distancia queda fuera de la zancada. El sistema usa el suelo que indica el controlador de movimiento. No calcula la altura de cada escalón con rayos independientes por pie.

## Pruebas desde CryptaWeb

- `npm run test:avatars` cubre los modelos, la marcha a 24, 30, 60 y 120 FPS, el visitante, la tela y los permisos.
- `node tools/avatar-bench.mjs --check` compara los 15 modelos en movimiento con `docs/avatars/gait-v3.png`. La escena desplaza las raíces a 1,2 m/s. La referencia se capturó con Chrome y una RTX 3080 Ti. Otro controlador gráfico puede rasterizar de forma distinta.
- `npm run build:multiplayer`, seguido de `node tools/mp-mirrors.mjs --loopback` y `node tools/mp-tiger.mjs --loopback --mapache`, permite revisar el reflejo y la voz en el laboratorio.

La referencia histórica de cinco animales sigue en [la auditoría anterior](avatar-refactor.md).
