# Migración de avatares

Base b57e658, árbol limpio en CryptaWeb. Node 24.15.0, Windows y Chrome local. Sin cambios de modelos, cuentas ni relés públicos.

## Diagnóstico

- visit conecta people, shared, admin, appearance y social. Un evento avatar firmado por el dueño elige el ID, incluido el vacío para el visitante. La asignación persiste al restaurar la casa. El rol Tigre del dueño y su modelo inicial tigre son decisiones independientes del catálogo. Los paquetes de color se filtran por ID y cuenta. La posición se interpola en people.
- characters, la tabla de rigs y los patrones de cloth repiten los cinco animales. El nombre visible identifica también la malla y el controlador. El visor offline importa el rig y la ropa directamente. social importa el medidor del mismo archivo. Node importa el catálogo a través de admin, así que debe poder resolver los recursos sin transformaciones de Vite.
- En sala y espejo se clonan esqueletos y se comparte una promesa por URL, geometría, mapas y shader. El último usuario libera el modelo. La cuenta original sube después de esperar y construir, vulnerable a errores o liberación mientras otra solicitud espera. La vista previa carga por separado y usa su propio shader. Las solicitudes de sala y espejo tienen tokens y la vista previa usa AbortSignal.
- El visitante usa máscaras de piel y buzo, rig propio, hasta 32 filas por lote y cápsulas durante la carga. Mantener el lote separado evita perder instancing. La cámara del espejo usa un grupo local transitorio. No hay ciclo estático evidente entre estos módulos.
- Cada cuadro se prueban distancia y esfera contra cámara o espejos. Corte a 32 m, voz por debajo de 18 m, cerca por debajo de 8 m, reposo a 32/95 ms y 450 ms de transición. El rig aplica torso, cuello, cabeza, mandíbula, lados y cola antes de la tela a 90 Hz. Tigre y Pantera tienen 9 segmentos, Gorila ninguno, Oso uno y cuello parcial, Avestruz uno, nuca y párpados laterales sin orejas. Los últimos tres del catálogo usan mapas de detalle.
- El selector ya itera el catálogo y agrega el básico. La cuadrícula fija 6/3/2 columnas. El probador busca una altura que antes no se exponía. Conservar el encuadre observado al exponer dimensiones.

## Plan y verificaciones

- [x] 0. Auditoría y línea base. Pasaron npm test, test:rules, mp-basic, mp-cloth, mp-models y build:multiplayer. Aviso previo de Vite por el chunk principal de 1003,31 kB. Total JS de la compilación multijugador de prueba 1 610 097 bytes.
- [x] 1. Caracterizar poses, tela, asignaciones y ciclo de vida.
- [x] 2. Contratos y comprobación de recursos.
- [x] 3. Registro compatible con Node y Vite.
- [x] 4. Propiedad de recursos y fábrica.
- [x] 5. Composición antes del primer cuadro.
- [x] 6. Piloto Tigre.
- [x] 7. Pantera, Gorila, Oso y Avestruz, uno por vez.
- [x] 8. Patrones de ropa por definición.
- [x] 9. Interfaz, vista previa e integración.
- [x] 10. Extensibilidad y casos inválidos.
- [x] 11. Revisión adversarial.
- [x] 12. Comparación de rendimiento.
- [x] 13. Limpieza y guía local.

## Evidencia por etapa

**1.** mp-avatars pasa en el original. Fija huellas independientes de transformaciones locales a 1e-9 y de UV y bytes de tela durante 420 pasos de 17 ms. Prueba dos clones, disposiciones, reintento, cambio de espejo que termina en orden inverso, firmas y restauración. La decodificación de mapas se simula solo en Node. mp-mirrors pasó. Fallos iniciales sin modificar producción en mp-tiger (línea 87, espera de apertura por voz durante 45 s) y mp-colors (línea 59 desde 92, la imagen del probador no volvió a coincidir a tiempo). No se modificaron sus umbrales.

**2.** Definiciones cotejadas con el catálogo original, los GLB y las huellas mediante mp-avatars. mp-basic, mp-cloth y mp-admin pasan. El contrato deriva los huesos requeridos de las capacidades para evitar dos listas por personaje.

**3.** Registro explícito en characters.js con orden de interfaz y fábrica diferida. Evita la generación y el glob exclusivo de Vite, dos formas de descubrimiento y la evaluación de rutas recibidas. Las cuatro pruebas Node pasan y la captura Vite es idéntica byte por byte. multiplayer-test también pasó en la base.

**4.** resources reserva antes de esperar y elimina entradas fallidas. La fábrica conserva el estado individual, y el shader de sala quedó junto a surface. mp-avatars cubre además liberación repetida y adquisición simultánea con la última salida. Suite Node y PNG sin diferencias. La vista previa se integra en 9.

**5.** Compuse las referencias de cada lado, distribución de cuello, ejes de párpados y segmentos de cola antes de animar. El estado de entrada se reutiliza. El camino antiguo siguió activo en la suite de control. Al repetir la base pasó mp-colors completo y mp-tiger volvió a agotar los 45 s en la línea 87.

**6.** Solo Tigre cambió de rig. Las cuatro pruebas Node y el PNG completo coinciden. En tres series de un Tigre, mediana 18,017 ms, 1 llamada, 1 geometría y 5 texturas incluidas las dos del destino. El diagnóstico de voz registró contexto de audio activo, pista remota silenciada, nivel 0, sin pista emisora y mandíbula en reposo. Se comprobó por separado la respuesta del medidor y la del rig a amplitud controlada.

**6 y 7.** La prueba completa de voz del piloto pasó habilitando loopback en Chrome local. Se aplicó y verificó individualmente Pantera, luego Gorila, Oso y finalmente Avestruz. Tras cada cambio pasaron mp-avatars (incluidas todas las especies), mp-basic, mp-cloth, mp-admin y la comparación exacta de PNG. Se retiró la tabla transitoria de rigs. El cuello segmentado y los párpados laterales se resuelven por separado.

**8.** Medidas extraídas sin redondear. cloth conserva el algoritmo y compila el patrón una vez por configuración con WeakMap. El visitante declara su buzo, malla y URLs por separado, y ya no hace falta interceptar ?url en Node. mp-cloth recorre el catálogo y el visitante a 24/60/120 Hz. Suite Node y captura idénticas.

**9.** El probador comparte el GLB, geometría y mapas de animales con sala y espejo. Conserva su shader y renderer propios y el encuadre efectivo anterior. El básico necesita geometría sin atributos instanciados. Pasaron mp-models, mp-colors y mp-mirrors con relés locales, y la cancelación durante carga concurrente en Node. Se revisó el selector a 390 px. Se detectó import.meta inválido en los visores IIFE. Con salida ES inline ambos visores funcionaron desde archivos locales de prueba.

**10.** El fixture ensayo combina tres segmentos, párpados laterales, cuello parcial y ausencia de animación de orejas sobre el GLB de Tigre. Pasa la misma prueba de instancias y la de selector Vite a 1120/390/320 px sin solicitud de modelos al abrirlo. No se incorpora en producción. Se rechazan duplicados, archivos ausentes, malla o huesos incorrectos y configuraciones inválidas.

**11.** Una petición incompatible que iniciaba una carga compartida hacía fallar también a un usuario válido. Se reprodujo con Tail9 y se separó la validación de malla compartida de la validación de esqueleto por petición. La prueba concurrente ahora conserva al usuario válido. Se rechazan recursos remotos, canales desconocidos y mallas adicionales. El medidor de voz se desacopla del rig y se desconecta al salir. Se verificaron los imports relativos de 53 módulos de origen y 21 chunks de prueba sin ciclos. Pasaron npm test, test:rules, test:avatars, el selector aislado y Vite en modos producción y multiplayer-test.

## 12. Comparación de rendimiento

Windows, Chrome 159.0.8154.113, ANGLE D3D11 y RTX 3080 Ti. Se guardó la escena compilada antes de cambiar producción y se repitió con el código nuevo. Para repetir sobre b57e658, copiá solo `tools/avatar-bench.mjs` y `tools/avatar-scene.js` en una copia separada de esa versión. Ejecutá `npm run bench:avatars` en la versión nueva y `node tools/avatar-bench.mjs` en la anterior. Guardá `work/avatar-audit/bench.json` entre ensayos.

Medianas de tres series por versión, 12 cuadros de calentamiento y 100 cuadros medidos por caso. Se usa una escena aislada de 640 × 360 con los shaders de sala y dos salidas, caminata y voz sintética. Con 1, 25 y 50 se repite Tigre. Con 5 se alternan especies. Con 10 se dibujan dos de cada especie, cinco a 5 m y cinco a 13 m, con otra pasada desde la cámara opuesta. El espejo de la casa se prueba aparte con mp-mirrors. Los modelos se liberan entre casos.

Cada par muestra original / nuevo. Tiempos en ms. Carga incluye importación diferida cuando corresponde, lectura local, preparación e instancias. Actualizar mide las llamadas a update por cuadro. CPU es el tiempo acumulado de tareas del renderer de Chrome por caso completo (CDP TaskDuration). JS es heap usado antes de liberar, en MB. La última columna muestra llamadas de dibujo, geometrías y texturas, iguales para ambas versiones.

| Actores | FPS | Cuadro medio | p95 | p99 | Carga | Actualizar | CPU | JS | GPU |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 56.145 / 56.215 | 17.811 / 17.789 | 18.1 / 18.1 | 18.6 / 18.2 | 21.4 / 18.9 | 0.095 / 0.081 | 91 / 85 | 10.34 / 9.846 | 1 · 1 · 5 |
| 5 | 56.344 / 55.988 | 17.748 / 17.861 | 18.1 / 18.1 | 18.5 / 18.5 | 121.7 / 109.9 | 0.349 / 0.261 | 371 / 298 | 62.77 / 38.749 | 5 · 5 · 23 |
| 10 | 56.221 / 55.919 | 17.787 / 17.883 | 18.1 / 18.1 | 18.5 / 18.2 | 113.7 / 102.9 | 0.427 / 0.32 | 407 / 350 | 51.987 / 61.192 | 20 · 5 · 33 |
| 25 | 55.96 / 55.975 | 17.87 / 17.865 | 18.1 / 18.1 | 18.1 / 18.3 | 29.7 / 29 | 1.185 / 0.99 | 316 / 281 | 19.698 / 18.855 | 25 · 1 · 53 |
| 50 | 55.556 / 55.791 | 18 / 17.924 | 18.1 / 18.1 | 18.2 / 18.2 | 37.6 / 34.6 | 2.216 / 1.841 | 589 / 464 | 15.552 / 13.56 | 50 · 1 · 103 |

- En otra comparación de tres series con recolección forzada tras liberar, la mediana con 50 fue 17,937 / 17,953 ms y actualizar costó 1,896 / 1,867 ms. La diferencia inicial de CPU no se repitió con la misma magnitud. El ritmo de presentación limita los FPS en esta máquina.
- Se investigó el heap transitorio mayor con 10 actores. En la repetición se midieron 51,525 / 53,129 MB durante el dibujo y 4,818 / 4,779 MB tras liberar y recolectar (Runtime.getHeapUsage). Al final de los 15 ciclos quedaron 4,855 / 4,818 MB, cero geometrías y las dos texturas del destino de renderizado. En una pasada adicional con `--gc`, Chrome registró 141 / 127 eventos MinorGC o MajorGC durante 15 casos por versión, excluidas las recolecciones forzadas entre casos.
- JS total de build:multiplayer de 1 610 097 a 1 614 706 bytes (+0,29 %). El archivo principal pasó de 1003,31 a 1003,28 kB. Se compararon los bytes de los 12 GLB y WebP compilados con sus fuentes. Los modelos se siguen solicitando bajo demanda.
- Los conteos de Three.js no miden VRAM en bytes. El ensayo a 50 mide renderizado, no 50 conexiones. No se midieron CPU total del equipo, dispositivos móviles físicos ni latencia en redes públicas. La interfaz móvil se ejercitó con Chrome a varios anchos.

## Referencias visuales

`node tools/avatar-bench.mjs --check` compara el render de sala aislado a los 1204 ms. Cámara ortográfica, giro de 0,22 radianes y semilla 27. De izquierda a derecha aparecen Oso, Avestruz, Pantera, Gorila y Tigre.

![Cinco animales en marcha](avatars/baseline.png)

`node tools/mp-avatar-ui.mjs --check` compara el probador a 240 × 280 por modelo con ropa verde agua y piel marfil. Se cotejó con los archivos originales de b57e658. Ambos PNG coincidieron byte por byte en este equipo. Un cambio de GPU o navegador puede alterar la rasterización.

![Cinco animales y visitante en el probador](avatars/previews.png)

## 13. Cierre

Se retiraron la implementación de animal.js, la tabla de rigs y los patrones por nombre. Se conservan las entradas de characters.js para la sala y de tiger-rig.js para el visor e inspector externos. El inspector local verificó 42 huesos, 13 028 triángulos y cero pesos inválidos. Su empaquetador IIFE advierte sobre import.meta en los accesores de URL que el inspector no ejecuta. Los visores HTML usan módulos ES inline y ambos se probaron en archivos temporales.

Pasaron también la serie WebRTC de los cinco personajes con `--loopback`, mp-models, mp-colors, mp-mirrors y multiplayer-test. Se usaron cuentas de ensayo, Chrome local y relés simulados. La [guía de mantenimiento](../src/multiplayer/avatars/AGENTS.md) explica el contrato, las rutas de carga y la propiedad de cada recurso.
