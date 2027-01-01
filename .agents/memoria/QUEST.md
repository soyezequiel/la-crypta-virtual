# Sesiones de PC y Quest

Los accesos están en la raíz del juego. `Director PC.cmd` abre la sesión existente o arranca una nueva. `Director Quest.cmd` también solicita abrir el navegador del visor. `Cerrar Director.cmd` cierra la sesión compartida. Al recompilar cambia la clave. Evitá interrumpir grabaciones o envíos activos. Si solo se cerró una pestaña, reutilizá la sesión.

El servidor escucha en 127.0.0.1, puerto 5196. Los dos dispositivos acceden a la misma sesión mediante `adb reverse`. El lanzador busca ADB en `DIRECTOR_ADB`, las platform-tools locales del Director o el SDK de Android. No pegues la URL privada ni registros completos en los informes.

1. Para conexión por Wi-Fi seguí [las opciones del asistente](../skills/crypta-dev/references/quest.md). Si también está el cable, comprobá que los transportes pertenezcan a la misma Quest. El lanzador estándar prioriza USB.
2. Si falta el menú de Meta y solo se ve la cámara, comprobá Inicio en PowerShell con `& '.\Recuperar interfaz Quest.cmd' --comprobar`. Si el usuario pidió recuperar la interfaz usá `& '.\Recuperar interfaz Quest.cmd'`.
3. Una respuesta de red válida confirma acceso al sitio. Para comprobar la apertura, revisá que el proceso y la actividad visible correspondan a Oculus Browser. Verificá con el usuario qué se ve en el visor cuando haga falta una comprobación física.
4. Elegí «Entrar en VR · Director local» y pulsá B. X abre la revisión. Con trazos, B corto deshace y B sostenido 0,75 s descarta. En PC usá Explorar, F8, F9 y F10 para modo, revisión y trayectoria.

Ver [manual de uso](../../docs/modo-director.md). La ubicación del almacén se resuelve por cuenta de Windows. La IP, versión en ejecución y autorizaciones se vuelven a consultar en cada sesión.
