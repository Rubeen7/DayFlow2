# Progreso de fase 3.1

- **Última tarea completada:** Interfaz completa de fase 3.1 (`QuickTask.tsx`, `components.tsx`, `TaskEditor.tsx`, `Tasks.tsx`, `Today.tsx`, `App.tsx`, `app.css`).
- **Cambios realizados:**
  - Creación rápida y modal con nombre como único campo obligatorio y valores opcionales claros.
  - Subtareas con barra discreta/contador, alta/edición/reordenación/eliminación, toggle en fila y aviso no bloqueante al completar la tarea principal con subtareas pendientes.
  - Registro opcional de minutos reales empleados desde el aviso de completado y editable posteriormente en `TaskEditor`.
  - Notas con enlaces clicables (`https://`/`http://`), fecha límite independiente e indicador visual de vencimiento.
  - Apartado **Pendientes de reprogramar** en `Tareas` (Hoy, Mañana, Elegir fecha) y aviso sereno en `Mi día` sin penalizar XP ni alterar la libertad de hoy.
- **Pruebas superadas:** Pendiente de compilar, revisar lint/formato y añadir/ejecutar pruebas de fase 3.1.
- **Errores pendientes:** Ninguno conocido; pendiente de validación completa.
- **Siguiente acción concreta:** Ejecutar `build`, `lint`, `format`, escribir pruebas específicas en `tests/phase31.spec.ts` (incluyendo Supabase local con la nueva migración) y validar todo.
