# Arquitectura y decisiones

## Objetivo de fase 1

Un producto local funcional, no un escaparate: tareas, agenda, registro de entrenamiento y foco pueden usarse de verdad. Los ámbitos sensibles se preparan sin guardar datos prematuramente.

## Comparación de plataformas

| Alternativa               | Windows / ordenador                                                 | iPhone                                              | Integraciones Apple                                                   | Decisión                                                    |
| ------------------------- | ------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| SwiftUI                   | No se compila localmente en Windows; cliente de escritorio separado | Excelente integración nativa                        | HealthKit, WidgetKit y WatchKit nativos                               | No para esta primera fase                                   |
| React Native / Expo + web | Desarrollo en Windows; EAS puede compilar en la nube                | UI nativa; pruebas limitadas de plugins con Expo Go | HealthKit, extensiones y Watch requieren código/compilaciones nativas | Candidata si Apple pasa a ser requisito inmediato           |
| Flutter                   | Desarrollo en Windows; compilación iOS necesita macOS               | Buena UI nativa                                     | Plugins y extensiones nativas                                         | Menor reutilización web y coste inicial no justificado aquí |
| React + Vite PWA          | Desarrollo Windows; misma app en navegador de escritorio            | Safari e instalación en pantalla de inicio          | Sin HealthKit/WatchKit/WidgetKit directos                             | **Elegida para validar UX y dominio rápidamente**           |

La elección no garantiza que toda la interfaz sea reutilizable en React Native. Las reglas TypeScript, modelos y tokens sí pueden portarse. Capacitor podría conservar el frontend web e incorporar puentes nativos, pero HealthKit, widgets y Watch aún necesitan implementación específica, permisos, firma y compilación con macOS/Xcode o infraestructura macOS en la nube. Una aplicación Watch es un objetivo de plataforma propio.

## Tecnologías

- React 19, TypeScript, Vite 8: frontend tipado y rápido, sin SSR innecesario para una aplicación privada local.
- CSS nativo con variables semánticas: diseño propio sin biblioteca UI pesada.
- Lucide React: lenguaje de iconos coherente.
- DM Sans Variable y Manrope Variable locales (Fontsource/OFL): sin solicitudes a Google.
- Context + hooks: estado pequeño compartido; no Redux ni servidor especulativo.
- localStorage con esquema v1 y validación de lectura en modo solo local; IndexedDB (`dayflow.accounts.v2`) por cuenta con estado, `outbox` y copias de respaldo en una transacción.
- Supabase (`@supabase/supabase-js` y Supabase CLI en desarrollo) para autenticación opcional sin registro público, PostgreSQL con RLS + concurrencia optimista (`df_apply_change`) y Storage privado (`dayflow-private`) preparado para fases futuras.
- vite-plugin-pwa/Workbox: manifest, instalación y caché del shell en producción.
- Playwright, axe-core, Oxlint y Prettier para verificación y mantenimiento.

Se fijan overrides de `glob` y `minimatch` para corregir avisos de seguridad transitivos de Workbox. Revisarlos al actualizar el plugin; verificar siempre la generación del service worker.

## Organización

```text
src/
  App.tsx                 Shell, navegación por hash, estado de sincronización y modales
  core/
    model.ts              Contratos, fechas locales, métricas y ejemplos
    id.ts                 Identificadores compatibles con HTTP LAN
    storage.ts            Validación, carga y guardado v1
    store.tsx             Estado compartido, comandos y puente con AccountRepository
    sync/                 IndexedDB por cuenta, outbox, codec, copias v2 y cliente Supabase
  features/
    account/              Acceso, recuperación, bloqueo multipestaña y Datos y sincronización
    today/                Dashboard conectado al estado real
    tasks/                Lista, filtros y editor
    calendar/             Día, semana, mes y eventos internos
    gym/                  Rutina semanal de ejemplo y registro
    focus/                Sesiones y temporizador persistente
    more/                 Registro de módulos futuros, evolución y ajustes
  ui/                     Tarjetas, insignias, filas, diálogos y botones
  styles/                 Tokens semánticos y estilos responsive
supabase/                 Configuración local y migración SQL (tablas, RLS, RPC y Storage)
tests/                    Pruebas funcionales, persistencia/outbox y accesibilidad
public/                   Identidad e iconos PWA/iOS
docs/                     Arquitectura, diseño, hoja de ruta, requisitos futuros y guías
```

El registro `features/more/modules.ts` es el punto de entrada de Mente, Sueño, Objetivos, Hábitos, Estudios y Proyectos. Mente y Sueño son rutas bajo Más; el resto conserva fichas informativas.

## Continuidad en fase 2

No se cambia de stack ni se añaden dependencias. Se reutilizan las reglas, el estado compartido y el esquema **v1**; no hay migración ni reinicialización de los datos existentes. Se verifica la igualdad completa de un conjunto v1 (ajustes, tareas, eventos, entrenamientos, sesiones y foco) tras navegar y recargar.

[QuickTask](../src/ui/QuickTask.tsx) encapsula el alta mínima mediante el comando existente. [LevelProgress](../src/ui/LevelProgress.tsx) comparte el nivel y progreso derivado entre dashboard y Evolución. [Modal y TaskRow](../src/ui/components.tsx) centralizan las mejoras de foco, adaptación al viewport, metadatos y zonas táctiles.

La referencia a la última tarea completada es estado transitorio del store: no se persiste ni se altera el contrato. Deshacer limpia `completedAt` y las métricas se recalculan. Los filtros y la sección de gimnasio seleccionada también son estado de interfaz, no nuevos registros.

El formulario global recibe una fecha opcional desde Agenda; los accesos de Mi día y cabecera restablecen su valor a hoy. Abrir la concentración de cinco minutos no reemplaza una sesión ya existente.

## Persistencia y tiempo

Clave `dayflow.local.v1`. Ajustes, tareas, eventos, entrenamientos, sesiones y temporizador activo se guardan tras cambios. Datos independientes por origen, navegador y dispositivo. No hay sincronización entre pestañas; usar una sola pestaña de edición para evitar escrituras concurrentes.

Si una lectura falla, se inicia una vista vacía en memoria y se bloquea la escritura; se puede descargar el original. Si el almacenamiento falla al escribir, se muestra un aviso y se ofrece exportar el estado en memoria. Restablecer requiere confirmación. Desde 2.5 hay importación validada.

Fechas civiles de planificación (Madrid desde 3.3), instantes de completado ISO. Vista diaria refrescada cada 30 segundos. Las tareas normales anteriores siguen en Pendientes y no se trasladan automáticamente. El temporizador usa `endsAt`, no la suma de ticks: tolera pestañas suspendidas y recargas. La sesión terminada se guarda explícitamente para evitar duplicados. Un cambio manual del reloj puede afectar su duración; no hay servicio de hora externa.

## Fase 2.5 — persistencia, copias v2 y Supabase

- **Separación local/cuenta:** el espacio local v1 (`dayflow.local.v1`) permanece separado de cualquier cuenta. Al iniciar sesión, el usuario puede revisar e importar explícitamente datos locales anteriores o copias JSON sin sobrescribir ni mover datos entre cuentas automáticamente.
- **Copias verificadas (`dayflow-backup-v2`):** exportación con resumen SHA-256 e importación validada que preserva primero el archivo original en el store `backups` de IndexedDB antes de analizar o confirmar cambios.
- **Cola offline idempotente:** `AccountRepository` guarda estado, `outbox` y conflictos en IndexedDB (`dayflow.accounts.v2`) en transacciones atómicas y protege la edición multi-pestaña mediante `navigator.locks`. Las escrituras remotas pasan por `public.df_apply_change` (`dayflow_private.apply_change`), que deriva el propietario de `auth.uid()`, valida cuerpo/prioridades, aplica CAS por versión y guarda recibos por `operation_id`.
- **Conflictos explícitos:** las divergencias de versión devuelven `status: 'conflict'` y exigen elección manual en **Datos y sincronización**.
- **Alcance estricto:** el calendario es exclusivamente interno (sin Google Calendar) y el registro de sueño es manual (sin Apple Health ni Apple Watch). La guía de despliegue remoto está en [SUPABASE_REMOTE.md](SUPABASE_REMOTE.md).

## Fase 3.1 — contrato de tarea

El contenedor local v1, la cuenta IndexedDB v2 y el formato de copia v2 no cambian. Las tareas anteriores sin `taskVersion` se leen tal cual. Al crear o editar, el nuevo cuerpo indica `taskVersion: 2`. No se transforman en bloque los registros, recibos ni operaciones pendientes de 2.5. Las subtareas conservan su propio identificador y su orden dentro de la tarea: la unidad de conflicto sigue siendo la tarea completa.

- `date` es el plan local; `dueDate` es el límite independiente. Al cambiar de plan se conserva la primera fecha en `originalDate`, incluso tras volver a editar. Una fecha límite vencida no planifica la tarea. Solo se ofrecen para reprogramar las no completadas con fecha prevista anterior a hoy.
- Las estimaciones ausentes no suman minutos. `actualMinutes` admite cero o ausencia y no cambia la carga. Los pasos no añaden XP ni bloquean el completado. Solo el registro principal completado aporta 20 XP.
- Sin fecha no hay prioridad. Si ya hay tres en el destino se mueve la tarea sin prioridad y se avisa. Si otro dispositivo completa el cupo mientras no hay conexión, la operación se conserva como conflicto explícito; se puede guardar sin prioridad, cambiar de fecha o descartar el cambio. Los demás registros siguen sincronizándose.
- La [migración incremental](../supabase/migrations/20261214111500_phase31_tasks.sql) valida fechas, minutos, notas y hasta 50 pasos con identificadores únicos. No cambia la interfaz pública de PostgreSQL ni requiere regenerar tipos de tabla.

## Fase 3.3 — recurrencias

- [Motor de calendario](../src/core/recurrence.ts): fechas civiles YYYY-MM-DD. Todos los dispositivos determinan hoy con Europe/Madrid; se comparan días de calendario, no intervalos de 24 horas. Inicio y fin inclusivos, sin fin si se omite. Semana de lunes (0) a domingo (6). El día 31 cae el 28 o 29 en febrero, el 30 en abril y vuelve al 31 cuando existe.
- El contenedor conserva compatibilidad con 2.5 y 3.1. Listas opcionales `series` (plantillas v1) y `omitted` (identificadores eliminados) en datos y copias. Las apariciones usan `taskVersion: 3`, con ID `repeat:<UUID de serie>:<día>`; cada tarea normal mantiene el contrato anterior. La plantilla excluye cierre, límite individual y tiempo real, y reinicia pasos. Convertir una tarea abierta conserva su avance en la primera aparición; si ya está hecha, no se modifica y se propone empezar mañana.
- Se materializa hoy al abrir, recuperar el foco o cambiar de día. Agenda proyecta solo fechas consultadas y guarda excepciones al actuar. Ningún barrido de días ausentes. Las apariciones anteriores se ven en Todas e historial de Agenda, no en Pendientes ni en reprogramación. Las omitidas no aportan XP. La prioridad es una preferencia de la plantilla, no una reserva; al agotarse el cupo, la aparición se conserva sin prioridad tanto localmente como en el servidor.
- Las ediciones de plantilla no sustituyen registros guardados. La fecha del cambio conserva la aparición actual al pausar o cancelar, y excluye del plan las excepciones futuras no completadas que ya no correspondan. Una baja de aparición queda guardada aunque la fecha solo existiera como previsión.
- Cada serie y cada aparición tienen versión de sincronización propia. La generación automática lleva `generated: true` hasta la primera edición. Ante otro dispositivo que ya creó la misma fecha, se acepta su registro confirmado o su baja, nunca se suman dos veces los XP. Los cambios manuales incompatibles exigen elección explícita. El orden de claves JSON no determina conflictos; el orden de subtareas sí. Ver [despliegue de la migración](SUPABASE_REMOTE.md).

## Fase 3.5 — planificación

Agenda calcula de lunes a domingo con fechas civiles. Cada jornada consulta las tareas y previsiones existentes sin materializar la semana. El selector escala sus barras con el máximo de minutos conocidos de la semana visible, sin cuota diaria. Distingue pendientes obligatorias y opcionales, minutos ya completados y eventos. Los totales por tipo incluyen las completadas. No se asignan minutos a tareas sin estimación. Los eventos se recortan a cada jornada y se unen sus intervalos solapados para sumar tiempo, sin duplicar registros.

El campo opcional `planOrder: { version: 1, rank: number }` pertenece a la tarea con fecha, no a la serie. Solo admite enteros seguros. Las copias anteriores sin el campo conservan el orden inicial. Al organizar se espacian posiciones de 1024 en 1024; los movimientos siguientes aprovechan huecos o redistribuyen si se agotan. Las posiciones iguales se desempatan por identificador. Se evita guardar previsiones finales que no necesitan posición.

El rango viaja con la tarea por la cola, la RPC y las copias existentes, sin migración SQL. Si dos dispositivos editan la misma tarea, se mantiene la resolución explícita por versión del registro completo, no una fusión silenciosa de atributos. Cambiar de jornada retira la posición, no la fecha original ni el vencimiento. Las apariciones mantienen su identidad por serie y fecha: se organizan individualmente y los cambios de calendario requieren editar expresamente la serie.

## Fase 3.6 — libertad

Mi día calcula la libertad en cada renderizado con las obligaciones previstas para hoy (Europe/Madrid) de `tasksOn`. No se guarda ni sincroniza un porcentaje. La fuente sigue siendo la tarea, incluidas las apariciones visibles de series. No influyen las opcionales, las omitidas, las subtareas, los eventos, los minutos reales, el vencimiento ni el XP.

- **E** obligaciones con estimación positiva, **M** minutos estimados totales, **C** minutos estimados de las completadas.
- **S** obligaciones sin estimación, **D** de ellas completadas.
- **Progreso = 100 × (E × C/M + D) / (E + S)**. Si no hay estimaciones, el primer sumando es cero. Cada grupo pesa según su número de obligaciones. Dentro del primero se avanza por duración y dentro del segundo por unidades. No se asignan minutos a una tarea sin estimar.
- Ejemplo: 60 min hechos, 20 min pendientes y otra obligación pendiente sin estimación. El primer grupo pesa 2/3 y lleva 60/80; el segundo pesa 1/3 y lleva 0/1. La barra indica **50 %**, con **20 min** y **1 sin estimación** pendientes.
- Se redondea al entero más cercano; si hay avance parcial se limita a 1–99 %. Cero completadas da 0 % y todas completadas dan 100 %. Sin obligaciones se conserva la disponibilidad total de versiones anteriores, pero se muestra y anuncia **Día libre** en lugar de una cifra de rendimiento.
- Los minutos restantes son M − C; faltan S − D obligaciones sin estimar. Los accesos «Fuera de hoy» cuentan solo obligaciones abiertas sin fecha o pendientes de reprogramar. Solo entran en la barra si se planifican para hoy.

## Privacidad

Sin analítica, trackers ni recopilación prematura de datos de salud. Las variables del frontend (`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`) usan únicamente claves publicables; nunca se exponen claves `secret` ni `service_role`. El cliente no cifra el almacenamiento local ni las copias JSON: no afirmar cifrado de extremo a extremo.

## Fases 5 y 6 — bienestar privado

[Modelo, privacidad y reglas](WELLNESS.md). Los datos sensibles de Mente y Sueño se almacenan en IndexedDB, separados por propietario. El codec incorpora `wellness` al protocolo de sincronización por registro y al formato de copia existente. Las escalas no se combinan con XP o libertad.

## Fase 4 — gimnasio

- Los registros de gimnasio nuevos usan `gymVersion: 1`. Se mantienen la envoltura local anterior y las copias v2. Los campos nuevos son opcionales para leer versiones previas. En cuentas no hay rutinas de muestra. El día semanal es el de JS (domingo 0); la semana visual empieza el lunes.
- `df_routines` conserva los registros iniciales sin sobrescribir. Sin `since`, su vigencia empieza en la fecha de creación en Europe/Madrid. El editor guarda una versión por día semanal y vigencia (`plan:<weekday>:<since>`), también para descanso explícito. Rige desde hoy o desde mañana si ya se registró la sesión de hoy. Para cada fecha se escoge la última versión aplicable, con preferencia sobre la original en empates.
- `df_workouts` mantiene un registro por fecha. La instantánea `routine` contiene la sesión prevista al registrar o `null` si fue extra. Para filas antiguas con solo fecha se consulta el plan vigente si existe. El historial no presupone entrenamientos previos a la vigencia del plan. La agenda no crea tareas ni eventos duplicados.
- La racha cuenta sesiones programadas consecutivas. Solo se corta al terminar un día programado sin registro. La constancia del mes es el porcentaje redondeado de previstas realizadas sobre previstas hasta hoy inclusive; sin denominador se muestra «Sin datos». Los extras cuentan como sesiones, no para el porcentaje o la racha. Cada fecha registrada aporta 40 XP derivados, reversibles; peso y fotos no intervienen.
- `df_weights`: identificación independiente por medición, fecha y kg. `df_photos`: una referencia por `AAAA-MM:front|side|back`. Los bytes se guardan en IndexedDB por propietario y nombre, nunca en JSON ni en localStorage. En el espacio sin cuenta, también mediciones y referencias viven en IndexedDB. No hay cifrado local: cerrar sesión no borra el dispositivo. Evitar equipos compartidos.
- La app decodifica JPEG/PNG/WebP (hasta 20 MB, 55 MP), dibuja los píxeles sin copiar EXIF y codifica JPEG al 88 %, lado máximo 1920 px, hasta 10 MB. En cuenta usa `dayflow-private/<uid>/gym/<uuid>.jpg` mediante el cliente autenticado y URL de objeto temporal en memoria. Para ver una foto offline en otro dispositivo hay que haberla abierto allí con conexión.
- Primero se guarda el archivo local, después se encola la referencia; se sube sin sobrescritura antes de la RPC. Esta verifica el objeto JPEG del propietario. Las bajas y sustituciones conservan el archivo anterior hasta confirmación; la limpieza se reintenta tras comprobar referencias activas. Conflictos por versión requieren elección. Storage y PostgreSQL no forman una transacción única: no purgar la cola ni borrar archivos a mano ante interrupciones. Las bajas lógicas y recibos conservan metadatos; no equivalen a borrado forense.

### Copia y restauración

1. En Más → Datos y sincronización, exportar la copia verificada. Incluye mediciones y referencias, **no los JPEG**. En Gimnasio → Fotos, abrir cada perspectiva de cada mes y elegir «Descargar copia». Mantener cada nombre UUID original junto al JSON, en un lugar protegido.
2. Desde la misma cuenta (o desde una copia local que se decida importar), seleccionar el JSON, revisar el destino y adjuntar los JPEG por nombre si faltan. Confirmar solo tras revisar el resumen. No se publica una referencia sin archivo. Revisar conflictos y sincronización antes de descartar cualquier copia. Las copias anteriores sin propietario siguen siendo legibles.
3. La copia no está cifrada. La suma de verificación detecta alteraciones accidentales, no acredita autoría. Revisar datos locales anteriores solo lee el formato antiguo; para incluir peso y fotos exportar desde el espacio local.

## PWA e iOS

El service worker se genera en producción, no en desarrollo. Tras una primera visita online y caché completada, el shell y las fuentes funcionan offline. HTTPS (o `localhost`) es obligatorio para service workers, `crypto.subtle` y `navigator.locks`; una IP LAN con HTTP solo permite comprobar la interfaz local básica. iOS puede suspender pestañas, eliminar almacenamiento bajo presión y no garantiza alarmas web en segundo plano.

Web Push en iOS requiere una app añadida a la pantalla de inicio, versión compatible y permisos, además de servidor de notificaciones. No se implementan push ni widgets en esta fase.
