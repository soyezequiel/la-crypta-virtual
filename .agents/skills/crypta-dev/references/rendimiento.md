# Investigar un problema de rendimiento

Leé [mediciones y límites](../../../memoria/RENDIMIENTO.md). Definí la acción, la escena y el tramo que percibe el usuario. Separá arranque, primer cuadro, control disponible, juego sostenido, pausas y retorno del Director.

1. Registrá versión y cambios locales, dispositivo, navegador, modo, escala por ojo, frecuencia, calidad, luz, espejo, posición, población y duración útil. Repetí control y variante con el mismo recorrido. Separá caché fría y caliente. Excluí pausas del sistema y del menú. Reportá medianas y picos si hay muestras.
2. Compará FPS de la aplicación, tiempos de cuadro, cuadros largos, llamadas, triángulos, texturas, geometría y memoria. Mirá CPU de visibilidad, envío, física y GC. Medí GPU solo si hay contadores válidos. Una duración WebGL en CPU puede incluir esperas.
3. Para GPU revisá reflejos, sombras, sobrepintado, luces y lotes visibles. Para CPU verificá selección por sectores, colisiones, asignaciones y actualizaciones de objetos inactivos. Para carga separá red, descompresión, preparación de escena y subida de texturas.
4. Probá una hipótesis por vez. Verificá a ambos ojos, cerca y lejos, bordes al girar, carteles, colisiones y objetos al cruzar sectores. Conservá calidad y comportamiento salvo acuerdo explícito.

Usá `npm run test:xr-round2` para regresiones, `npm run test:stutter` y `npm run test:fps` según sus requisitos de sitio. `tools/quest-measure.mjs` presupone una pestaña de medición en el puerto 5199 y depuración del navegador. Revisá el destino y sus acciones antes de ejecutarlo. Es distinto del Director en 5196.
