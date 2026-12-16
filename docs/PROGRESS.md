# Progreso de fase 3.3 · 16 de diciembre de 2026

**Implementada y verificada en local; pendiente de aplicación y verificación remotas.** Punto de partida: `caa80b6`. La fase 3.2 se descarta: se mantienen Personal, Estudios, Trabajo y Bienestar.

La fase 3.1 ya está integrada y verificada en remoto por ChatGPT según el usuario, incluidas las subtareas entre sesiones. Historial local/remoto: base `20261214082929` / `20261214093528`; fase 3.1 `20261214111500` / `20261216082309`. No repetirlas. Solo probar 3.3 en local; su SQL queda para revisión independiente.

## Estado recuperable de 3.3

- Editor opcional diario, semanal y mensual, límites inclusivos, pausa, reanudación, cancelación y excepciones en Tareas → Mis series y Agenda. Los meses cortos usan su último día. El día se calcula en Europe/Madrid.
- Solo se genera el día abierto; las previsiones de Agenda se guardan al actuar. Las omitidas no se acumulan ni dan XP. Se respetan avances y registros completados. Las bajas persistentes y los identificadores por serie y fecha impiden la regeneración. La cuarta prioridad recurrente se degrada sin bloquear la cola.
- Persistencia, copias, validación y conflictos por cuenta actualizados. La migración 3.3 solo se instaló en Docker (127.0.0.1:54322). Tipos regenerados, seis tareas anteriores compatibles y comprobador de seguridad local sin incidencias.
- [Validación](VERIFICATION.md): 74/74 Playwright, sincronización real local, comprobación offline de producción en ambos motores, build, lint y formato. No se repitió la galería.

**Siguiente paso:** ChatGPT revisará y aplicará solo [20261216083433_phase33_recurring_tasks.sql](../supabase/migrations/20261216083433_phase33_recurring_tasks.sql) y comprobará el proyecto alojado según [SUPABASE_REMOTE.md](SUPABASE_REMOTE.md). No desplegar el cliente con cuenta antes de ese cambio. No se ha iniciado 3.4.

## Histórico · recuperación 3.1

El trabajo de Antigravity estaba sin confirmar en la carpeta principal de `main`, sobre `de68468`. La rama de trabajo partía del mismo commit y no contenía esos cambios. Se preservaron 16 archivos modificados y dos nuevos (SQL y pruebas) en `backup/antigravity-31-3013059c`, commit `3013059c`, y en un bundle externo verificado. La configuración privada queda fuera de Git. El informe previo registraba cuatro fallos.

### Alcance de 3.1

- **Antigravity:** modelo y editor de tareas flexibles, alta rápida, tiempo real opcional, notas y enlaces, subtareas con progreso, aviso no bloqueante, sección de atrasadas y acciones de reprogramación, compatibilidad de copias, primera versión de la migración incremental y pruebas.
- **Continuación:** fecha original duradera al reprogramar o editar, conservación del límite, eliminación de filas duplicadas y filtros coherentes; selector de fecha con confirmación, ajustes móviles y de subtareas. Corrección del test de XP (20 por tarea, cero por pasos) y de las comprobaciones de eliminaciones lógicas. Se reforzó la validación SQL de subtareas, se aisló el entorno de pruebas y se resolvió el conflicto de una cuarta prioridad concurrente sin bloquear la cola.
- **Verificación:** 60/60 Playwright, sincronización contra Supabase local, prueba offline de producción en ambos motores, build, lint y formato. Detalles y límites en [VERIFICATION.md](VERIFICATION.md).
