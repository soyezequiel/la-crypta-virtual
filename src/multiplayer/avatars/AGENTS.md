# Avatares de La Crypta

Rutas relativas a `src/multiplayer/avatars`. Ejecutá las herramientas desde CryptaWeb. Conservá las modificaciones del usuario.

## Agregar un personaje

1. Copiá `characters/pantera.js` o la definición anatómicamente más cercana. Usá URLs locales literales con `new URL(...,import.meta.url)`. El contrato JSDoc y las comprobaciones están en `core/validator.js`.
2. Elegí un `id` estable e inédito. `name` es la etiqueta y `model` el nombre exacto de la única SkinnedMesh del GLB. El ID vacío pertenece a `visitor.js`. La clave `basic` se usa para sus colores guardados. No renombres IDs históricos.
3. Importá la definición y agregala en el orden deseado en `../characters.js`. Es la única lista. El selector, las pruebas generales y el probador la leen directamente. No armes rutas con paquetes externos. Los clientes antiguos descartan IDs desconocidos. Los roles y las decisiones firmadas pertenecen a `../admin.js`.
4. Comprobá el atlas embebido, UV, máscara uv1, color, normales y pesos. Medí `dimensions.eyes` y `height` desde los pies en metros. La fábrica aplica la conversión de ejes después de guardar la pose de reposo.

## Componer movimiento y ropa

- `capabilities/rig.js` conserva el orden torso, cuello y cabeza, mandíbula, lado izquierdo, derecho y cola. `anatomy.js` vincula huesos y resuelve cuello fijo, parcial o segmentado, párpados frontales o laterales y orejas. Los ángulos están en radianes. En el cuello parcial, pitch y yaw son fracciones de rotación. Usá cero segmentos para omitir la cola.
- Para una variación nueva, extendé el contrato y los huesos requeridos, enlazá la función al construir el rig y probala con una definición de ensayo. Evitá búsquedas por nombre, objetos temporales y condiciones por especie en cada cuadro. El rig comunica elevación y zancada a la tela.
- En `clothing` declarás torso y manga en metros, en reposo y con Y vertical. `top` y `bottom` delimitan la prenda, `rx` y `rz` son radios. `shoulder` desplaza la manga y `reach` indica el avance lateral hasta el puño. `../cloth.js` cachea el patrón, asocia las UV a la geometría y simula cada prenda por separado. El buzo del visitante y la remera de animales usan distintas máscaras.

## Ciclo de vida

- `entry.load()` importa `core/factory.js` bajo demanda. `core/resources.js` reserva la promesa por GLB, malla y medidas antes de esperar. El último `release()` libera plantilla, geometría, shader compartido y mapas de `../animal-surface.js`. Las solicitudes fallidas se pueden reintentar.
- Cada actor tiene esqueleto, estado de animación, tinte, simulación y textura de tela propios. `../people.js` y `../mirror-player.js` descartan resultados obsoletos con `dispose()`. El probador usa el mismo recurso animal con material y contexto propios, y libera la reserva al abortar. Nunca liberes la geometría compartida desde un clon.
- El visitante mantiene su lote en `../basic.js`, su rig y el respaldo de cápsulas. Su probador usa una malla sin atributos de instancia. `../tiger-rig.js` es el punto de entrada del visor y del inspector de GLB.

## Verificar

- `npm run test:avatars` prueba contratos, huellas históricas, carreras, visitante, tela y permisos en Node. `node tools/mp-avatar-ui.mjs` prueba el selector en Chrome con el personaje adicional de `tools/avatar-fixture.js`. Con `--check` compara además la imagen de los probadores.
- `npm run build:multiplayer` prepara el laboratorio. Corré `node tools/mp-models.mjs`, `node tools/mp-colors.mjs`, `node tools/mp-mirrors.mjs` y `node tools/mp-tiger.mjs --loopback --avestruz` (sustituí el ID según corresponda). Usá cuentas temporales y relés locales.
- `npm run bench:avatars` mide tres series. `-- --capture` guarda el PNG y `-- --check` exige coincidencia exacta en la misma plataforma gráfica. `-- --gc` activa la traza de Chrome. Revisá `work/avatar-audit`, el coste de actualización, los percentiles y los contadores después de liberar. Para reproducir y comparar resultados consultá [la auditoría](../../../docs/avatar-refactor.md).
