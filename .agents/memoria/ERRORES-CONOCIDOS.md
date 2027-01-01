# Problemas conocidos y cómo distinguirlos

| Síntoma | Diagnóstico y comprobación |
| --- | --- |
| B parece no responder | Verificá que la pantalla diga «Entrar en VR · Director local», que el visor tenga foco y que la página use la sesión nueva. En PC se entra en Explorar y después F8. |
| «Sin conexión al local» | Diferenciá servidor apagado, enlace de una sesión vieja y puerto ADB sin vínculo. Autenticación local y HTTP desde el visor son pruebas distintas. Ver [Quest](QUEST.md). |
| Solo aparece la cámara | Verificá Inicio de Meta con el comando de recuperación. Es un problema de interfaz del visor que puede ocurrir antes de abrir el juego. |
| Tras compilar sigo viendo lo anterior | Los accesos reutilizan la sesión. Reiniciá cuando corresponda y abrí el enlace nuevo. Un replay compila en otra carpeta. |
| Falta la voz | Comprobá pista de video y `audioFromVideo`. Una cabecera WebM sin audio útil no alcanza. El almacén puede recuperar la voz desde el video. Conservá los originales. |
| La confirmación tarda mucho | Medí hasta que aparezca el número de nota. Separá captura, codificación, subida y respuesta. Revisá el estado antes de repetir y crear un duplicado. |
| Se suelta el vaso al entrar o el agarre interrumpe el trazo | Regresión #130. Probá lateral, gatillo y A con manos distintas. Revisá la liberación por fuente y botón en `src/xr/session.js` y `src/director/index.js`. |
| La nota parece referirse a otra sala | Contrastá captura, objeto enfocado, trayectoria y voz. El ancla puede haber impactado una superficie del fondo. |
| El visor indica 90 Hz pero hay tirones | Contrastá FPS de aplicación, duración de cuadros y carga real. Ver [rendimiento](RENDIMIENTO.md). |

Registrá casos reproducibles con su condición de aparición y cómo comprobar la solución. Evitá convertir un síntoma en una causa confirmada sin evidencia.
