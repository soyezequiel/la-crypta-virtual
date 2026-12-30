# Seguridad y confianza

## Evidencias

La validación sigue [NIP-57](https://github.com/nostr-protocol/nips/blob/master/57.md) y los campos relevantes de [BOLT11](https://github.com/lightning/bolts/blob/master/11-payment-encoding.md).

- **Local.** Se exige una preimagen de 32 bytes cuyo SHA-256 sea el hash esperado. Se guarda el resultado de la verificación. La preimagen local nunca se publica ni se escribe en el diario. Ni el escaneo, ni la apertura de una billetera, ni una respuesta genérica habilitan el pago.
- **Proveedor.** El firmante del 9735 debe coincidir con la clave descubierta por HTTPS. Se verifican también la firma, identidad, etiquetas y hash del 9734, la factura, red mainnet, importe, LNURL y descripción. Se rechazan etiquetas singulares duplicadas. Para operaciones propias se exige la misma solicitud y factura. Las operaciones estrictas agregan referencia, recurso, resumen de condiciones y fecha. La excepción de alias está descrita en [proveedores](payments-providers.md). Los zaps públicos de otros clientes se admiten para efectos visuales con sus campos opcionales. Nunca adjudican ventas.
- **Comercial.** Se vuelve a verificar evidencia original y autorización antes de materializar un beneficio. Un estado guardado, un mensaje de juego o un desafío firmado por el comprador no alcanza. Para un servicio real debe existir una fuente independiente y verificable de precios, beneficiarios y condiciones.

Se valida Bech32, unidad entera en msat, longitudes, campos ambiguos, hash, expiración y firma recuperable mediante la biblioteca secp256k1 de noble. Si aparece la clave explícita del nodo se coteja. Una firma recuperable por sí sola no identifica a la empresa. La billetera sigue siendo responsable de interpretar todas las características obligatorias de Lightning y de autorizar el envío.

NIP-57 atestigua lo declarado por el proveedor. Un proveedor deshonesto puede firmar información falsa, omitir recibos o emitir pruebas contradictorias. La preimagen de un tercero incluida en un recibo tampoco demuestra quién compró. La resolución HTTPS y la clave del proveedor son parte de la confianza. EOSE indica fin de la respuesta de un relé. No demuestra consenso ni garantiza historial completo. Se limita el tamaño de tramas y el paginado repite el segundo de corte. Un relé que trunca silenciosamente por debajo del límite puede omitir datos.

## Autoridad

`initialRoles()` concede a las claves públicas de Naranja y Gorila las mismas capacidades iniciales. `permissions({storage, roles})` verifica desafíos privados de un solo uso con dominio, acción, carga exacta y un máximo de 60 segundos. Cada acción comprueba la clave de cuenta y el permiso vigente después de firmar. Las capacidades son `recipients`, `percentages`, `read`, `conflicts`, `approve` y `refund`. Para revocar permisos en una instancia se elimina la capacidad del conjunto del titular. Una revocación distribuida futura requiere reglas firmadas y versionadas y verificación en cada ejecutor externo.

El contrato privado de decisión usa kind experimental 28757, una sola etiqueta p y contenido con version, termsId, paymentHash, fulfillmentId, revision y state. No se publica automáticamente. El consumidor proporciona la cuenta esperada y la función de confianza del emisor. `recoverDecision` vuelve a comprobar las firmas al importar una decisión, conserva la mayor revisión y rechaza contradicciones. El desafío administrativo usa 28758 y tampoco se difunde. Ninguno de estos contratos autoriza transferencias. El registro de devolución es una solicitud de revisión con motivo, hash, importe, administrador y evidencia pendientes. No existe un camino automático de devolución.

## Límites operativos

- El navegador no es una frontera de seguridad contra el dueño del dispositivo, una extensión maliciosa o XSS. Un resumen local detecta corrupción accidental. No autentica un precio que un atacante pueda recalcular. Las claves temporales de juego solo pueden firmar las clases de eventos del protocolo de juego.
- La exclusión transaccional se limita al origen y perfil del navegador. Un usuario con acceso al almacenamiento puede leer o borrar el diario. No incluir secretos, datos privados, enlaces de recuperación ni credenciales en metadatos, eventos, callbacks personalizados o logs. El historial filtrado por cuenta no cifra el disco.
- Una venta simultánea en distintos dispositivos puede superar el cupo. Las reservas mitigadoras y los ingresos firmados se conservan. Sin una autoridad compartida, dos navegadores pueden consolidar decisiones distintas. Las contradicciones requieren revisión humana. Un recibo tardío no revierte un efecto ya reproducido.
- El borrado de datos puede destruir la recuperación local de invitados si se extravió el enlace. Los derechos portables necesitan firmas verificables de un emisor autorizado. La ejecución continua de reparto, avisos programados o conciliación con todos los navegadores cerrados requiere un proveedor externo. No se incorporaron esos servicios.
