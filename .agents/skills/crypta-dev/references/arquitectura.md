# Cómo localizar y verificar un cambio

Consultá el [mapa del código](../../../memoria/ARQUITECTURA.md) y las [decisiones](../../../memoria/DECISIONES.md). Buscá el recorrido desde el evento hasta el dueño del estado. Usá el nombre del objeto, su ID estable y su zona. El título que sugiere el Director puede corresponder a una superficie vecina.

- Partí de `src/main.js` para entender inicialización, actualización por cuadro y cambios de modo. Ubicá la intención en `src/controls.js` o `src/xr/session.js` y comprobá el efecto en la escena y la física.
- Consultá `package.json` para ver los comandos vigentes. Si una prueba de navegador usa `work/multiplayer/site` o `dist` comprobá primero qué versión abrió. Guardá pruebas experimentales en `work/` o en un directorio temporal único.
- Si cambia la carga, un recurso o un import condicionado por modo, corré el verificador con `--estatico`. Comprueba módulos de Director y rastros privados conocidos en una compilación Vite de producción. El puerto local también aparece en `src/portals/route.js`. Una coincidencia de puerto aislada no prueba que el Director esté incluido.
- Para revisar diferencias entre PC, táctil y Quest, comprobá el primer cuadro jugable, apertura de menú, foco al volver y acción específica. Una prueba DOM no cubre el render estéreo.
- Consultá `docs/payments-security.md` y `docs/payments-testing.md` ante cambios de pagos. Usá pruebas aisladas, sin operaciones ni credenciales reales. El sitio público y el Director local tienen capacidades de red distintas.
