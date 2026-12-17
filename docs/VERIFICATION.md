# Verificación de DayFlow

## Fases 5 y 6 · Mente y descanso · 17 de diciembre de 2026

Resultado final: **128/128** en 2,5 minutos, 64 Chromium y 64 WebKit con iPhone 13 emulado. Veinte comprobaciones nuevas. Build, lint y formato correctos; persiste el aviso no bloqueante de Vite sobre el tamaño del paquete principal.

- [Pruebas de bienestar](../tests/wellness.spec.ts): escala de energía común, respuestas ausentes, omisión, edición y cambio de fecha, conversión explícita a tarea, diario sin duplicados, frases y visión, sueño, siesta, recordatorios y análisis de datos discontinuos. Se prueban también la compatibilidad con el codec, la restauración de copias privadas, el aislamiento de cuentas y la independencia de XP y libertad.
- Primera pasada completa: 123/124. En WebKit la prueba de búsqueda intentaba escribir antes de cerrar el diálogo y confirmar IndexedDB. Ahora espera el cierre y verifica el valor buscado. En la siguiente pasada, 125/126: al recargar durante una actualización externa de tareas, la hidratación privada podía volver a escribir una versión antigua del espacio local. Se evitó reescribir datos públicos sin cambios. Se añadió una prueba de borrador de check-in abierto al cruzar la medianoche de Madrid.
- `npm run test:supabase`: Docker local, cuentas desechables, dos sesiones independientes por motor, con la migración incremental aplicada solo en local. Chromium y WebKit superaron RLS, rechazo de registros malformados y de acceso anónimo o cruzado, alta offline y recarga, sueño y check-ins por turno, convergencia de respuestas iguales, conflicto explícito cuando difieren, ausencia de duplicados y eliminación sincronizada. Se mantuvieron las comprobaciones de fases anteriores. Solo datos sintéticos.
- Revisión visual puntual y Axe: móvil WebKit en claro a 375 px (también análisis a 320 px), Chromium de escritorio en oscuro a 1250 px. Corregido el contraste de la pestaña activa de Sueño; al repetir, sin desbordamientos ni infracciones detectadas en Mente, check-in nocturno, Mi porqué, Análisis y Sueño. La comprobación de cambio de tema espera a que terminen las transiciones antes de medir contraste.
- PWA de producción aislada con service worker activo en los dos motores: al desconectar, crear el registro de mañana, recargar, comprobar las horas en Sueño y volver a Mi día sin alterar la barra de libertad. Siguen funcionando las rutas, tareas, peso y fotos.
- Sin pruebas en el proyecto alojado ni en iPhone físico. No se implementan push, widgets o integraciones con dispositivos. Límites y fuentes en [WELLNESS.md](WELLNESS.md).

## Fase 4 · Gimnasio · 17 de diciembre de 2026

- Resultado final: `npm test` **108/108** en 2,1 min (54 Chromium y 54 WebKit con iPhone 13 emulado). Compilación, lint y formato correctos. Vite mantiene el aviso no bloqueante de un paquete de más de 500 kB.

- Primera pasada completa: 105/108. Se corrigió una carrera de escritura local al cargar IndexedDB y se evitó añadir listas vacías de gimnasio al importar copias antiguas. No se relajaron las aserciones.
- Nuevas pruebas en [gym.spec.ts](../tests/gym.spec.ts): plan anterior, edición por vigencias, orden, XP, cambio de año, rachas y descansos, extras, corrección, peso, dos meses de fotos, deslizador, archivo inválido y restauración con JPEG separado.
- `npm run test:supabase`: cuentas desechables, solo Docker local, Chromium y WebKit. Se leyeron tres rutinas de prueba de formato anterior y se comprobó que conservaban la versión 1. Dos sesiones sincronizaron plan, entrenamiento, peso y foto creada sin red. Se rechazó el acceso desde otra cuenta y la publicación de una referencia ajena. Dos sustituciones concurrentes produjeron un conflicto; tras elegir la remota solo quedó el archivo elegido. Al eliminar se comprobó que dejaba de estar descargable.
- Revisión visual puntual de las cuatro vistas con datos aislados. WebKit a 375 px en claro y Chromium a 1280 px en oscuro: sin desbordamiento horizontal ni infracciones de los criterios WCAG A/AA analizados por Axe. Se acortaron los meses del comparador móvil para mostrar el año.
- PWA de producción, service worker activo en ambos motores: navegación sin conexión, recarga de tarea y barra de libertad, medición y foto locales recuperadas sin red. Los archivos de prueba son iconos, no imágenes personales.
- No se ha contactado con Supabase alojado. Faltan la aplicación y validación remotas del SQL, y la prueba en iPhone físico con permisos reales de cámara y galería. No se garantiza soporte de originales HEIC: la entrada debe ser JPEG, PNG o WebP.

## Fase 3.6 · 17 de diciembre de 2026

- Resultado final: `npm test` 98/98 en 1,8 min (49 Chromium y 49 WebKit con iPhone 13 emulado). `npm run build`, `npm run lint` y `npm run format:check` correctos.
- Diez comprobaciones nuevas (cinco por motor): duraciones desiguales, solo recuento, grupos mixtos, redondeo extremo, tiempo real, subtareas parciales, serie omitida, opcionales, día libre, finalización, gestión fuera de hoy, edición de minutos, cambio de fecha, eliminación y diálogo explicativo. Se actualizan las expectativas de los ejemplos: 30/105 minutos → 29 %, 75/105 → 71 %.
- Primera pasada: el contador de la pestaña sin fecha incluía opcionales al filtrar obligaciones. Axe detectó contraste insuficiente sobre el paisaje a 320 px en claro y, al repetir, también en oscuro. Se corrigieron los contadores, el color del texto y la opacidad móvil. Pasada específica posterior: 10/10, ambos temas, movimiento reducido y sin desbordamientos. Revisión visual puntual: WebKit a 320 y 375 px y Chromium a 1366 px, sin galería.
- Tras los ajustes, una pasada conjunta con la verificación de sincronización terminó 97/98: WebKit superó 30 segundos durante la recarga de la prueba de pausa y reanudación. Se repitió la suite por separado, sin alterar el tiempo máximo ni las aserciones de esa prueba.
- `npm run test:supabase`: Docker local, cuentas desechables, dos sesiones por motor. Crear sin conexión, completar una subtarea sin mover la barra, completar la tarea offline y comprobar 100 % tras sincronizar la otra sesión. Deshacer en sentido inverso y recuperar 0 %. También pasaron conflictos, RLS, aislamiento, series y orden semanal.
- Build de producción con configuración aislada: service worker activo en Chromium y WebKit, día libre, alta sin red, finalización, recarga y cinco rutas offline. Persiste la tarea y se recalcula la barra. Vite mantiene el aviso no bloqueante del paquete principal superior a 500 kB.
- Sin pruebas sobre Supabase alojado ni en iPhone físico. Sigue pendiente la comprobación manual remota de recurrencias. No hay SQL nuevo.

## Fase 3.5 · 17 de diciembre de 2026

- `npm test`: 88/88 (44 en Chromium de escritorio y 44 en WebKit con iPhone 13 emulado; 14 nuevas en total). `npm run build`, `npm run lint` y `npm run format:check` correctos. Cobertura: cambio de año, navegación, alta en la jornada elegida, eventos solapados y nocturnos, tareas sin duración, reprogramación con fechas independientes, prioridades, orden, copias, edición, XP y apariciones sin duplicados.
- En pasadas intermedias se detectaron dos lecturas prematuras: la previsión de una serie se mostraba antes de terminar el guardado y axe podía medir un color intermedio durante la transición de tema. Las pruebas ahora esperan la escritura y la paleta final, sin excluir comprobaciones. Se verifica también la fecha de la nueva aparición en año bisiesto.
- Revisión puntual en móvil (375 px) y escritorio (1366 px), controles táctiles, teclado y arrastre en escritorio. Pruebas de ambos temas, ancho del documento y axe. Sin repetir la galería. No sustituye una prueba en iPhone físico.
- `npm run test:supabase`: con Docker local, dos sesiones en ambos motores. Ordenar offline, recargar, reconectar, recuperar orden y resolver un conflicto entre edición y ordenación. Reprogramación, límites concurrentes, RLS, aislamiento, recibos, bajas, recurrencias y Storage privado correctos.
- Build de producción con configuración aislada: manifest standalone, iconos, service worker activo, navegación por los cinco destinos sin red y tarea persistida en Chromium y WebKit. Aviso no bloqueante de Vite por el paquete JS de más de 500 kB.
- Ninguna operación contra Supabase alojado. No se requiere SQL adicional.

## Fase 3.3 · 16 de diciembre de 2026

- `npm test`: 74/74 (37 Chromium de escritorio y 37 WebKit con iPhone 13 emulado; 60 anteriores y 14 nuevas). Una ejecución previa dio 73/74 al no reflejar WebKit el cambio a movimiento reducido dentro del plazo. La suite completa pasó al repetirla por separado, sin modificar la aserción. `npm run build`, `npm run lint` y `npm run format:check` correctos. Se mantiene el aviso de Vite sobre el tamaño del bloque principal (>500 kB minificado).

- [Pruebas de recurrencias](../tests/recurrence.spec.ts): fechas de Madrid, cambios de hora, meses cortos y bisiestos, fin inclusivo, cinco días sin uso, progreso y tiempo independientes, conversión, XP, límite de prioridades, edición individual y futura, pausa, reanudación, cancelación, baja anticipada desde Agenda y restauración de copias.
- IndexedDB: simulación aislada de altas simultáneas con respuestas de conflicto, bajas del otro dispositivo, ediciones posteriores, relectura de la cola y protección frente a una vista desactualizada. Se comprueba que un conflicto real de avances requiere elección.
- PostgreSQL local de Docker: solo la migración incremental 3.3; seis tareas anteriores, cero incompatibles con el nuevo CHECK. El comprobador de seguridad de Supabase local no devolvió incidencias. Ninguna interacción de pruebas con el proyecto alojado.
- [Prueba de sincronización](../scripts/supabase-test.mjs) con API local real: sesiones independientes, RLS, aislamiento, rechazo de reglas e identificadores inválidos, repetición de una operación, cuarta prioridad sin bloqueo, alta sin red, recarga tras confirmar IndexedDB, lectura desde otro dispositivo, eliminación offline y cancelación. Se eliminó una navegación duplicada que interfería con el registro del service worker en WebKit.
- Build de producción con configuración aislada: manifest, iconos, las cinco rutas y persistencia sin red en Chromium y WebKit. Revisión visual puntual del editor y gestión de series en móvil claro y escritorio oscuro; sin repetir la galería. WebKit emulado no equivale a iPhone físico.
- Actualización: el usuario confirma [la validación remota de 3.3](SUPABASE_REMOTE.md). Queda el recorrido manual desde la aplicación conectada al proyecto alojado.

## Fase 3.1 · 16 de diciembre de 2026

- El informe recuperado contenía cuatro fallos: dos aserciones de XP incorrectas y dos desbordamientos en WebKit. En 390 px, los cinco filtros llegaban a 410 px. Se corrigieron sin ocultar el desbordamiento.
- `npm test`: 60/60 casos (30 en Chromium de escritorio y 30 en WebKit con iPhone 13 emulado). Incluye conservación del espacio 2.5, copias, outbox, subtareas y XP, tiempo opcional, límite independiente, las tres formas de reprogramar, filtros, fecha original y tope diario. Axe y comprobaciones de ancho en temas claro y oscuro; revisión visual puntual del editor y la lista, sin repetir la galería anterior.
- PostgreSQL local: se ensayó la migración incremental en una transacción revertida y después se aplicó solo `20261214111500` en `127.0.0.1:54322`. Seis filas preexistentes, cero incompatibles, misma huella agregada de filas completas antes y después. No se repitió la inicial.
- `npm run test:supabase`: API local real, usuarios temporales, Auth, RLS, RPC, recibos idempotentes, borrado lógico, Storage privado, registros 2.5 y 3.1 y rechazo de cuerpos inválidos. En Chromium y WebKit: dos contextos, alta/edición/borrado sin red, recarga con service worker, sincronización de pasos, notas, límite y tiempo cero, conflictos de edición y de cupo de prioridades, cierre offline y separación de cuentas.
- `npm run build`, `npm run lint` y `npm run format:check`: superados. Vite avisa del tamaño del bloque principal (>500 kB minificado). `node scripts/offline-check.mjs`: manifest, iconos, cinco rutas y tarea persistida sin conexión en Chromium y WebKit.
- Las pruebas de cuenta usan una compilación aparte y solo admiten la API local. Playwright no reutiliza servidores ni lee archivos de entorno. Para reproducir con un entorno remoto configurado, establecer `$env:DAYFLOW_TEST = '1'` y `$env:VITE_DAYFLOW_LOCAL = '1'` en una terminal de pruebas antes del build y preview sin cuenta. No ejecutar dos builds Vite en paralelo.
- La verificación remota de 3.1 fue confirmada posteriormente por el usuario. Sigue pendiente la prueba en un iPhone físico.

## Histórico: fases 2 y 2.5

Entorno: Windows, Node 24.13.1, npm 11.8.0. Fecha: 14 de diciembre de 2026 (fase 2.5 sobre la base de fase 2).

## Comprobaciones automatizadas

- Compilación TypeScript estricta y bundle Vite de producción, con manifest y service worker generados.
- Oxlint (`0` errores, `0` advertencias) y formato Prettier (`format:check` superado).
- **50 casos Playwright aprobados (`npm test`):** los 40 casos de fases 1 y 2 más 10 casos (5 escenarios × Chromium escritorio y WebKit iPhone 13) de [persistence.spec.ts](../tests/persistence.spec.ts): importación validada e idempotente, exportación `dayflow-backup-v2`, rechazo de copias alteradas o corruptas sin sobrescribir datos, persistencia de `outbox` y reintento tras fallo posterior al commit remoto, resolución de conflictos con eliminaciones y rechazo de importaciones que superen tres prioridades diarias.
- **Pruebas contra Supabase local (`npm run test:supabase`):** ejecutadas contra Docker/Supabase CLI local (`127.0.0.1:54321`):
  - Bloqueo de registro público (`enable_signup: false`), autenticación, aislamiento entre usuarios (`RLS`) y rechazo de escrituras directas fuera de `df_apply_change`.
  - Concurrencia optimista (`CAS`), recibos idempotentes por `operation_id`, tombstones (`deleted`) y bucket privado `dayflow-private` con URLs firmadas.
  - Flujo completo E2E en Chromium y WebKit con dos dispositivos: inicio de sesión, restauración offline, creación/edición/eliminación sin conexión, sincronización y resolución explícita de conflictos, cierre de sesión offline y aislamiento entre cuentas.
- **Script de producción offline (`scripts/offline-check.mjs`):** aprobado en Chromium y WebKit tras compilación limpia de producción.
- **Revisión visual (`scripts/visual-check.mjs`):** 50 capturas en `artifacts/phase-2/index.html` sin desbordamiento horizontal ni errores JavaScript, más capturas de acceso y conflictos en `artifacts/phase-2.5/`.
- Tareas: completar/deshacer, libertad que excluye opcionales, persistencia, crear/editar/buscar/eliminar, límite de prioridades y retirada selectiva de ejemplos.
- Agenda: vista mensual, navegación de periodo y creación/persistencia de eventos.
- Ajustes: nombre, tema oscuro persistente, tema automático reactivo al sistema.
- Foco: reloj controlado, pausa, recarga, reanudación, fin y registro único de sesión.
- Gimnasio: registro reversible, conteo sin duplicados y descanso sin obligación.
- Recuperación: datos corruptos producen aviso y no son sobrescritos.
- Dominio: calendario local, cambio de año, libertad sin tareas y rechazo de registros inválidos.
- Fase 2: alta rápida con Enter, aviso Deshacer y XP sin duplicados; filtros por obligación/opcional; acceso directo de cinco minutos sin reemplazar una sesión existente; selección de fecha bisiesta y alta contextual de tarea; secciones de gimnasio e historial honesto; agrupación de Más y logros pendientes.
- Persistencia v1: igualdad íntegra de ajustes, tareas, eventos, entrenamientos, sesiones y foco tras navegar por los cinco destinos y recargar.
- Estado de obligaciones completadas sin llamada a añadir más trabajo; prioridades cerca del inicio en 375 px; controles de tareas y días de calendario/gimnasio de al menos 44 px.
- Diálogo: foco inicial, recorrido Tab contenido, Escape, restauración del foco para navegación por teclado, clic en padding sin cierre y botón de guardar accesible en viewport de 375 × 360 px. Esta reducción de viewport no equivale a un teclado iOS real.
- Preferencia de movimiento reducido comprobada; corregida la transición de navegación para no reducir el contraste del texto durante su entrada.
- Cinco pantallas en claro y oscuro, en ambas plataformas: sin desbordamiento horizontal, sin errores JavaScript observados y sin infracciones reportadas por axe en las reglas WCAG 2 A/AA y 2.1 AA seleccionadas.
- Script de producción offline aprobado en Chromium y WebKit: manifest con `display: standalone`, iconos disponibles, service worker controlador activo, recarga offline, creación/persistencia de tarea y navegación por los cinco destinos sin conexión.
- Sin dependencias nuevas en fase 2. La auditoría de dependencias de fase 1 fue satisfactoria; no se presenta como una auditoría nueva de esta fase.

## Revisión visual

Se revisaron las cinco pantallas antes de cambiarlas. Después se inspeccionaron las cinco pantallas de escritorio y vistas móviles claras/oscuras, manteniendo el paisaje de libertad, el logotipo y la paleta semántica. Se corrigieron contraste insuficiente en las etiquetas de Agenda, bordes de controles, foco de formularios y celdas del calendario en 375 px.

El contraste de bordes de entrada sobre la superficie de los campos es 3,30:1 en claro y 3,38:1 en oscuro. Axe no detecta todas las posibles barreras, por lo que este dato complementa sus comprobaciones, no las convierte en una certificación.

**50 capturas actualizadas** en `artifacts/phase-2/index.html`, con contextos independientes y datos de ejemplo:

| Entorno                  | Tamaño      | Temas          | Pantallas |
| ------------------------ | ----------- | -------------- | --------- |
| WebKit móvil pequeño     | 375 × 667   | Claro y oscuro | Las cinco |
| WebKit iPhone 13 emulado | 390 × 844   | Claro y oscuro | Las cinco |
| WebKit móvil grande      | 430 × 932   | Claro y oscuro | Las cinco |
| Chromium escritorio      | 1280 × 900  | Claro y oscuro | Las cinco |
| Chromium escritorio      | 1440 × 1000 | Claro y oscuro | Las cinco |

El generador comprueba también ausencia de desbordamiento horizontal y errores JavaScript en las 50 combinaciones. Los recursos de identidad, iconos y fuentes siguen alojados localmente. Los datos del navegador habitual no se borran ni se usan para las capturas.

## Cómo reproducir

```powershell
npm ci
npx playwright install chromium webkit
npm run lint
npm run format:check
npm run build
npm test
```

Con `npm run preview` abierto en otra terminal:

```powershell
node scripts/offline-check.mjs
```

Con `npm run dev` abierto en otra terminal:

```powershell
node scripts/visual-check.mjs
```

## Lo que estas pruebas no garantizan

Estas pruebas locales no certifican el proyecto alojado. Tampoco se ha probado en iPhone físico, instalado mediante Safari real ni auditado manualmente con VoiceOver. WebKit emulado no equivale a iOS. No se verifican notificaciones de fondo ni widgets iOS. El almacenamiento local no está cifrado. Axe no certifica por sí solo accesibilidad completa.
