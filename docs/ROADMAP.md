# Hoja de ruta

## Fase 1 — base funcional

- [x] Navegación responsive con cinco destinos.
- [x] Tokens, primitivas UI, tema claro/oscuro/automático y tipografías locales.
- [x] Dashboard interactivo: libertad, tres prioridades, carga, XP, actividad semanal, agenda y entrenamiento.
- [x] Tareas: crear, editar, completar/deshacer, eliminar, categoría, duración, fecha planificada, obligación/opcional, filtros y búsqueda.
- [x] Agenda local día/semana/mes; crear y eliminar eventos.
- [x] Rutina semanal de ejemplo, ejercicios y registro de entrenamientos; descanso sin penalización.
- [x] Foco configurable, regla de 5 minutos, asociación a tareas, pausa y resumen diario persistente.
- [x] Datos locales versionados, errores visibles, ejemplos retirables, exportación y restablecimiento confirmado.
- [x] Módulos futuros identificados y documentados; privacidad de bienestar sin recogida prematura.
- [x] Manifest, iconos, fuentes y caché offline del build.

## Fase 2 — refinamiento visual y experiencia

- [x] Conservar identidad, navegación, datos v1 y funciones existentes.
- [x] Jerarquía y densidad renovadas en las cinco pantallas; temas claro y oscuro coherentes.
- [x] Dashboard compacto, prioridades cerca del inicio, libertad animada, carga pendiente y estado de tiempo libre.
- [x] Creación rápida, filtros combinados, filas con metadatos y aviso para deshacer.
- [x] Nivel y progreso XP derivados, sin puntuación de bienestar ni penalizaciones.
- [x] Agenda con indicadores, salto a fecha, timeline y creación de tarea contextual.
- [x] Navegación interna de gimnasio y constancia real; fotografía y evolución física pendientes explícitas.
- [x] Más por áreas; ajustes y privacidad organizados.
- [x] Foco de cinco minutos contextual, sin botón flotante, modales adaptativos y zonas táctiles.
- [x] Pruebas ampliadas, capturas reproducibles y comprobación offline de producción.
- [ ] Validación complementaria en iPhone físico: instalación Safari, teclado virtual, safe areas reales y VoiceOver.

## Fase 2.5 — persistencia verificada, cuentas opcionales y sincronización

- [x] Exportación verificada `dayflow-backup-v2` con checksum SHA-256 e importación validada que conserva siempre la copia original previa.
- [x] Almacenamiento local por cuenta en IndexedDB (`dayflow.accounts.v2`), cola `outbox` idempotente en la misma transacción y bloqueo entre pestañas (`navigator.locks`).
- [x] Esquema PostgreSQL (`df_*`), RLS estricta por `auth.uid()`, RPC atómica con concurrencia optimista (`df_apply_change`), recibos de operación y bucket privado `dayflow-private`.
- [x] Acceso opcional sin registro público, recuperación de contraseña, indicador de estado en cabecera, resolución explícita de conflictos e importación manual de datos locales v1.
- [x] Pruebas automatizadas de persistencia/outbox, validación contra Supabase local (Docker/CLI) y guía de preparación remota.
- [x] Conexión remota de 2.5 verificada por el usuario antes de iniciar 3.1.

## Fase 3.1 — tareas flexibles

- [x] Creación solo con nombre, fechas independientes, categoría y tiempos opcionales, notas y enlaces.
- [x] Subtareas ordenables con progreso, aviso no bloqueante y sin XP adicional.
- [x] Reprogramación explícita que conserva fecha original y límite, respeta tres prioridades y no penaliza atrasos.
- [x] Aplicación y verificación independiente en remoto (confirmada por el usuario).

## Fase 3.2 — descartada

Sin categorías personalizadas: Personal, Estudios, Trabajo y Bienestar.

## Fase 3.3 — tareas recurrentes

- [x] Recurrencias diarias, semanales y mensuales; inicio y fin opcional, excepciones, pausa, reanudación y cancelación.
- [x] Generación por fecha sin atrasos, historial, copias, conflictos, prioridad con cupo y validación local.
- [x] [Migración 3.3 en remoto](SUPABASE_REMOTE.md) aplicada y validada según el usuario.
- [ ] Comprobación manual de recurrencias desde la aplicación con el proyecto alojado.

## Fase 3.4 — descartada

Sin bandeja independiente: se reutilizan las tareas sin fecha.

## Fase 3.5 — planificación diaria y semanal

- [x] Mi semana en Agenda, acceso desde Mi día, carga comparativa, eventos y resumen de jornada.
- [x] Creación contextual, asignación de pendientes, orden táctil y arrastre en escritorio, prioridades y edición de apariciones.
- [x] Orden persistente por tarea, copias, conflictos y verificación offline con sincronización local.

## Fase 3.6 — libertad y carga pendiente

- [x] Progreso ponderado sin minutos ficticios, desglose accesible y estados separados de día libre y obligaciones completadas.
- [x] Accesos a obligaciones fuera de hoy y progreso derivado de las tareas, también offline y al sincronizar.

## Fase 4 — gimnasio

- [x] Rutinas versionadas, registro reversible, integración en Mi día y Agenda.
- [x] Calendario mensual, rachas por sesión prevista, historial semanal y mensual.
- [x] Peso con gráfica y correcciones; fotos mensuales privadas y comparación.
- [ ] Aplicación y verificación remotas del SQL incremental y comprobación en iPhone físico.

## Siguiente fase funcional — organización y autonomía

- Prioridades más detalladas.
- Edición de eventos y conflictos de agenda interna (sin Google Calendar).
- Historial de concentración completo.
- Objetivos, hitos y proyectos vinculados a tareas; hábitos y Estudios.
- Personalización del dashboard, logros e informes semanales/mensuales.

## Fase posterior — bienestar privado y experiencia iOS

- Ver requisitos detallados en [docs/FUTURE.md](FUTURE.md).
- Mente y Mi porqué: visión/antivisión y reflexión personal sin prometer efectos terapéuticos.
- Check-in matutino (10:15, sueño manual, cansancio, energía) y nocturno (23:00, emoción, estrés, tristeza, cansancio, energía), horarios configurables y notificaciones pendientes, sin penalizaciones.
- Análisis conjunto histórico de sueño y bienestar sin diagnóstico, inferencia causal automática ni puntuación global; recomendación orientativa de siestas.
- Capa nativa iOS (decisión Capacitor/React Native), widgets WidgetKit/App Groups, pruebas en iPhone físico y VoiceOver, firma Apple, TestFlight y App Store. Quedan fuera de requisitos Google Calendar, Apple Health y Apple Watch.

No hay fechas prometidas: cerrar cada fase con verificación de los flujos completos y sin eliminar lo anterior.
