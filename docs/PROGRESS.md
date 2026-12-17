# Fases 5 y 6 · Mente y descanso

Base `1a8cd96`. El usuario confirma el funcionamiento básico del gimnasio y la migración remota `20261217124027`. Pruebas exclusivamente en entornos aislados. Una sola escala de energía; nunca sumar XP ni crear rachas por bienestar.

**5.1 · `6fa2291`.** Modelo privado por registro, check-ins parciales por fecha y turno, omisión, historial y sueño independiente por despertar. Migración [fase 5/6](../supabase/migrations/20261217170000_phase56_wellness.sql) aplicada únicamente en Docker local. 4/4 pruebas específicas, TypeScript y lint correctos. En WebKit se espera la transacción antes de cerrar.

**5.2 · `9f44655`.** Mente ligera, revisiones y conversión explícita a actividad opcional sin copiar la preocupación. Diario buscable que edita la misma reflexión nocturna. 2/2 pruebas específicas.

**5.3 · `82b8b9c`.** Siete frases y dos textos iniciales editables. Bajas persistentes de frases base, favoritas, fijación y rotación. Mi día consume un selector independiente para reutilización futura. 2/2 pruebas específicas.

**6.1 · `ca358e4`.** Sueño manual por fecha de despertar, energía de los dos turnos, historial, gráfica y [orientación local de siesta](WELLNESS.md). 4/4 pruebas específicas.

**6.2.** Seis indicadores, periodos de 7/30/90 días e historial completo, recordatorios en Mi día y horarios configurables. Los borradores abiertos a medianoche conservan su fecha. La hidratación privada no reescribe tareas sin cambios.

**[Validación local](VERIFICATION.md):** 128/128 Playwright, Supabase local con dos sesiones en ambos motores, PWA offline, revisión visual, build, lint y formato. [Modelo y límites](WELLNESS.md).

**Despliegue pendiente:** revisar y aplicar solo la [migración de fases 5 y 6](../supabase/migrations/20261217170000_phase56_wellness.sql) antes de usar este cliente con Supabase alojado. Verificar en remoto y en iPhone físico. No se ha iniciado la fase 7. Las notificaciones de fondo quedan para la fase 11.

# Fase 4 · Gimnasio

Base `92a3ea1`. Verificación exclusivamente local. No se ha tocado el proyecto alojado ni se deben volver a insertar `routine-1`, `routine-2` o `routine-4`.

**4.1 · `a841dc2`.** Rutinas reales por fecha de vigencia, sin reescribir filas iniciales. Historial con instantánea en `df_workouts`, días extra, configuración, Mi día y Agenda.

**4.2 · `e3fdca8`.** Calendario, rachas sobre sesiones previstas, historial por semana y corrección de registros. 4/4 pruebas iniciales en Chromium y WebKit.

**4.3 · `0c3a28f`.** Peso, gráfica, variaciones y correcciones sin XP. 2/2 pruebas específicas. IndexedDB privado también para el modo local. [Migración incremental](../supabase/migrations/20261217143000_phase4_gym.sql) para peso y metadatos de fotos aplicada solo en PostgreSQL de Docker local.

**4.4.** Cámara/galería, almacenamiento privado por cuenta, compresión JPEG, comparador y [copias separadas](ARCHITECTURE.md#copia-y-restauración). Integración real con Supabase de Docker superada en Chromium y WebKit: dos sesiones, plan legado, cambios offline, peso, conflicto de sustituciones, eliminación de objetos, aislamiento RLS y deshacer entrenamiento.

**[Validación local](VERIFICATION.md):** 108/108 pruebas Playwright, build, lint, formato y PWA offline. Corregidas la inicialización de datos locales y la compatibilidad de las copias anteriores.

**Actualización:** migración de gimnasio y uso básico confirmados por el usuario. No repetir el SQL de fase 4.

## Progreso de fase 3.6 · libertad y carga pendiente

**Implementada sobre `1c6a327`.** Las obligaciones visibles de hoy alimentan la [barra ponderada](ARCHITECTURE.md#fase-36--libertad). Se distinguen pendientes, minutos previstos restantes y obligaciones sin estimación. El icono de información explica el cálculo con datos del día. Día libre y obligaciones completadas tienen estados distintos.

- «Fuera de hoy» abre Tareas con el filtro de obligaciones sin fecha o el listado de pendientes con las atrasadas en primer lugar. No se asignan tareas automáticamente.
- Corregidos el recuento por tipo en Tareas y el contraste de la tarjeta en móvil estrecho en los dos temas. [Validación](VERIFICATION.md): 98/98 Playwright (10 nuevas), build, lint, formato, PWA offline y sincronización local en dos motores.
- No se almacena el progreso ni se modifican XP, esquemas, RLS o Supabase remoto. No hay migración SQL. No se ha iniciado la fase 4.

## Fase 3.5 · planificación diaria y semanal

**Implementada sobre `e0d1928`.** Mi semana se abre desde Mi día y Agenda. Selección de lunes a domingo, vuelta a hoy, alta contextual desde la cabecera y la jornada, estimaciones por tipo y eventos sin tiempos duplicados. Las tareas sin estimación no reciben minutos inventados.

- Orden por arrastre en escritorio y controles táctiles o de teclado. Asignación directa de tareas sin fecha o atrasadas. Mover conserva el primer día previsto y el vencimiento; la serie solo cambia al editarla explícitamente.
- El orden opcional viaja en cada tarea; se conserva en copias y sincronización. Sin cambios en RLS ni migración SQL. El cupo de tres prioridades incluye previsiones y excepciones guardadas aunque la serie esté pausada.
- Validación final: 88/88 pruebas Playwright (74 anteriores y 14 específicas), sincronización contra Supabase local en dos motores, PWA offline de producción, build, lint y formato. Se comprobó el conflicto entre ordenar y editar la misma tarea desde dos sesiones.
- Descartadas 3.2 (se conservan Personal, Estudios, Trabajo y Bienestar) y 3.4 (sin bandeja separada). La barra de libertad no cambia; no se inicia 3.6.

[Resultados y límites](VERIFICATION.md) · [Historial de migraciones](SUPABASE_REMOTE.md). No repetir migraciones. Las pruebas de desarrollo son locales.

## Estado recuperable de 3.3

- Editor opcional diario, semanal y mensual, límites inclusivos, pausa, reanudación, cancelación y excepciones en Tareas → Mis series y Agenda. Los meses cortos usan su último día. El día se calcula en Europe/Madrid.
- Solo se genera el día abierto; las previsiones de Agenda se guardan al actuar. Las omitidas no se acumulan ni dan XP. Se respetan avances y registros completados. Las bajas persistentes y los identificadores por serie y fecha impiden la regeneración. La cuarta prioridad recurrente se degrada sin bloquear la cola.
- Persistencia, copias, validación y conflictos por cuenta actualizados. Durante el desarrollo, la migración 3.3 solo se instaló en Docker (127.0.0.1:54322). Tipos regenerados, seis tareas anteriores compatibles y comprobador de seguridad local sin incidencias.
- [Validación](VERIFICATION.md): 74/74 Playwright, sincronización real local, comprobación offline de producción en ambos motores, build, lint y formato. No se repitió la galería.

Según el usuario, ChatGPT ya aplicó y validó la migración 3.3 en remoto como `20261216125809`. No repetirla. Pendiente la comprobación manual de recurrencias en la aplicación conectada al proyecto alojado. Las pruebas de desarrollo son solo locales.

## Histórico · recuperación 3.1

El trabajo de Antigravity estaba sin confirmar en la carpeta principal de `main`, sobre `de68468`. La rama de trabajo partía del mismo commit y no contenía esos cambios. Se preservaron 16 archivos modificados y dos nuevos (SQL y pruebas) en `backup/antigravity-31-3013059c`, commit `3013059c`, y en un bundle externo verificado. La configuración privada queda fuera de Git. El informe previo registraba cuatro fallos.

### Alcance de 3.1

- **Antigravity:** modelo y editor de tareas flexibles, alta rápida, tiempo real opcional, notas y enlaces, subtareas con progreso, aviso no bloqueante, sección de atrasadas y acciones de reprogramación, compatibilidad de copias, primera versión de la migración incremental y pruebas.
- **Continuación:** fecha original duradera al reprogramar o editar, conservación del límite, eliminación de filas duplicadas y filtros coherentes; selector de fecha con confirmación, ajustes móviles y de subtareas. Corrección del test de XP (20 por tarea, cero por pasos) y de las comprobaciones de eliminaciones lógicas. Se reforzó la validación SQL de subtareas, se aisló el entorno de pruebas y se resolvió el conflicto de una cuarta prioridad concurrente sin bloquear la cola.
- **Verificación:** 60/60 Playwright, sincronización contra Supabase local, prueba offline de producción en ambos motores, build, lint y formato. Detalles y límites en [VERIFICATION.md](VERIFICATION.md).
