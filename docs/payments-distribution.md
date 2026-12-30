# Cálculo y conciliación del reparto

`distribution(gross, shares)` recibe msat enteros seguros y partes con dirección y puntos básicos. Rechaza importes no positivos, puntos no enteros, destinatarios repetidos, suma distinta de 10.000 y partes que no cubren su mínimo después de la reserva y la retención.

| Uso | Naranja | La Crypta u otro destino autorizado |
| --- | ---: | ---: |
| Virtual, simulación | 50 % | 50 % |
| Trabajo físico, simulación | 35 % | 65 % |

`shares('virtual')` y `shares('physical', direccionAutorizada)` crean reglas. La dirección de Gorila requiere configuración verificada explícita. Su permiso administrativo no le asigna fondos. En el modo directo, una propina o moneda asigna el 100 % a su receptor y no registra deudas de reparto. Los asados siguen cobrando con Primal y su futura política queda pendiente.

## Aritmética

La multiplicación usa BigInt. Se asigna la parte entera de cada producto dividido por 10.000 y se reparten los msat sobrantes por mayor resto, con desempate por posición en la política. Tres msat al 50 % dan dos y uno. La suma de las partes siempre coincide con el bruto. No se restan costos de producción.

| Campo de una parte | Significado |
| --- | --- |
| assigned | Parte sobre el bruto |
| estimated, reserve | Estimación y reserva de ruta, informativas hasta la ejecución |
| retained | Retención explícita imputada a esa parte, cero por defecto |
| received, fee | Neto recibido y comisión efectiva demostrados por el informe |
| sent | Total consumido en la transferencia, incluido el costo de ruta |
| pending, residual | Pendiente total y porción residual tras una transferencia verificada |

Por parte se cumple `assigned = retained + received + fee + pending`. La reserva no se suma de nuevo como gasto. Si se asignan 35.000 y 65.000 sats y las comisiones son 10 y 15, sin otros saldos ni retención, se reciben 34.990 y 64.985 sats. Una reserva no gastada se conserva como pendiente. COMPLETED identifica transferencias principales verificadas. Un residual distinto de cero todavía debe conciliarse con el proveedor antes de considerar saldada la operación.

## Contrato del proveedor

```mermaid
flowchart LR
  A[Un pago del comprador] --> B[Proveedor externo]
  B --> C[Parte 1]
  B --> D[Parte 2]
  B --> E[Diario del proveedor]
  E --> F[lookup por hash original]
  F --> G[verify por legId y hash derivado]
  G --> H[Estado local y saldos]
```

El proveedor declara porcentajes, múltiples destinos, retención, reservas, consulta por hash, parciales, residuos y notificaciones. `lookup(settlement)` entrega informes. `verify(report, settlement)` comprueba la autoridad externa. Cada informe incluye hash fuente, legId, address y status. COMPLETED exige transferHash, received y fee. Se validan destinatario, identidad de la parte, mínimos, disponibilidad de fondos y unicidad del hash derivado. Un informe repetido no incrementa acumuladores.

En la simulación el diario externo recibe el pago una vez y procesa las partes independientemente. Se corta la conexión, falla la segunda parte, queda incierta y finalmente llega una prueba firmada. La primera se mantiene final durante toda la secuencia. No existe instrucción de envío desde el navegador. En caso de resultados desconocidos solo se consulta. Un proveedor incompatible bloquea la emisión de operaciones que requieren reparto. Un pago directo tiene DISABLED aunque el simulador esté disponible.

La [integración futura](payments-providers.md) debe fijar cómo aplicar saldos de una operación a otra y cómo auditar revisiones antes de habilitar dinero real.
