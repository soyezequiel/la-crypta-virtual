# Muebles y objetos del recorrido

El plano de `src/room-plan.js` agrupa las mallas por su identificador de mueble. Cada grupo tiene una entidad de `src/world-entity.js`. El constructor, la caminata y las vistas rápidas consultan esa misma entidad.

## Agregar una pieza

1. Usá un identificador estable. Marcá las mallas con `userData.furniture`, `kit.moveWith(id)` o el tercer argumento de `fixture.build`. Incluí las bases, los carteles y los accesorios que deban acompañar al mueble. Los muebles extraídos de la casa se identifican en `tools/furniture-data.mjs`.
2. Registrá el nombre en el plano si no viene en el catálogo. Una pieza común ya recibe la transformación, los límites de dibujo y la colisión de caminata. Para una huella orientada, declarale `footprint` con centro X e Y, giro inicial en radianes, altura del piso, ancho y profundidad. La tarima admite caminar encima y usa el soporte de `Walker`.
3. En `definitions`, asociá el número de vista solo si el destino es el objeto. Una vista de ambiente como «Salón de billar» sigue mostrando el salón cuando se mueve la mesa. Las vistas del montaje se reconocen por la marca de jardín de sus mallas.
4. Agregá a `components` los sistemas que tengan elementos independientes, como una pantalla de video o una luz. Los detectores de interacción siguen en sus propietarios y usan los puntos de la pieza transformada.

## Cambio de posición

El estado confirmado es `[x, y, giro, piso, oculto]`. Las coordenadas se expresan en metros y el giro en radianes. Para las distribuciones anteriores de tres valores, la entidad conserva el piso original y se muestra.

La distribución inicial se edita en `src/furniture-defaults.js`. El plano toma de ahí la posición de reposición (`defaultPose`) y usa la posición de la malla (`origin`) para las piezas sin cambios. Las transformaciones de geometría y cámara siempre parten de la malla original. Las sillas ocultas conservan su posición de origen para que sus identificadores de Nostr sigan siendo válidos.

Cada componente puede implementar dos métodos. Ambos reciben una matriz de Three.js que transforma las coordenadas originales del mundo, el giro absoluto y el indicador de ocultación. No acumules desplazamientos entre ediciones. Si necesitás guardar la matriz, copiá su valor.

- `move(matrix, angle, hidden)` acompaña el dibujo y la prueba local del constructor. La vista previa repone la posición confirmada al terminar, incluso si falla el dibujo.
- `commit(matrix, angle, hidden, atOrigin)` se ejecuta después de actualizar la geometría y sus límites, una vez por cambio confirmado. Usalo para fuentes de audio y destinos de cámara. La vista previa no lo llama.

El camino de entrada para una distribución completa es `plan.apply(poses, party)`. Las piezas ausentes vuelven a `defaultPose`. La administración multijugador sigue validando los permisos y reconstruyendo las posiciones a partir de los eventos firmados. Las sillas y los objetos que se llevan en la mano conservan sus reservas e historiales.

## Comprobaciones

Desde `CryptaWeb`, ejecutá `npm run build:multiplayer` y luego `npm run test:builder`. La primera parte comprueba los cambios locales y las fuentes de audio. La segunda usa cuentas temporales y relés de prueba para verificar el estado compartido. Para comprobar solo el recorrido local después de compilar, ejecutá `node tools/world-entities.mjs`.
