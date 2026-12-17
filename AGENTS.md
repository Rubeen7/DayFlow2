# DayFlow — instrucciones permanentes

## Producto

- «Disciplina para ser libre, no para estar siempre ocupado».
- Interfaz y documentación en español. Tono sereno, directo y sin culpa.
- El descanso no se gana ni pierde. Nunca penalizar inactividad.
- Ánimo, estrés, energía, sueño, peso y fotos están separados de XP y productividad.
- No borrar funcionalidades existentes al incorporar otras.

## Arquitectura

- React + TypeScript estricto + Vite. PWA local-first; desde fase 2.5, Supabase Auth/PostgreSQL/Storage y cuentas opcionales.
- `src/core`: contratos, reglas puras, persistencia versionada y estado compartido.
- `src/features/<dominio>`: pantallas y flujos del dominio.
- `src/ui`: primitivas reutilizables; `src/styles`: tokens y estilos adaptativos.
- Ampliar módulos gradualmente. No introducir contenedores nativos, servidores ni dependencias sin una necesidad real.
- Fechas de planificación en hora local (`YYYY-MM-DD`), no `toISOString().slice(0,10)`.
- Libertad (3.6): solo obligaciones de hoy. Ponderar el progreso por minutos estimados y por número de tareas sin estimar según el tamaño de cada grupo. Reservar 100% para todas hechas; sin obligaciones, mostrar día libre. No persistir el porcentaje. Ver [fórmula](docs/ARCHITECTURE.md#fase-36--libertad).
- Tres prioridades como máximo por fecha. Carga pendiente = minutos estimados de obligaciones sin completar.
- XP derivado, no incrementos acumulativos que puedan duplicarse al marcar/desmarcar. Deshacer o eliminar registros retira su aportación; nunca restar por descansar.
- Concentración basada en fecha límite absoluta. No prometer alarmas ni ejecución de fondo.
- Identificadores deben funcionar en previsualizaciones LAN por HTTP.

## Privacidad y datos

- Sin analítica. Bienestar, peso y fotos solo por decisión del usuario, en IndexedDB separado por propietario y Storage privado para los JPEG de cuentas. Nunca en localStorage, caché pública o XP. Solo conectar al proyecto Supabase configurado; claves publicables en frontend, nunca secret/service_role.
- Fuentes e iconos locales. No añadir CDNs por defecto.
- LocalStorage no está cifrado: no usar para fotografías o registros sensibles.
- Nunca sobrescribir un archivo corrupto automáticamente. Conservarlo y ofrecer descarga/restablecimiento explícito.
- Marcar ejemplos claramente. Quitar ejemplos preserva las entradas reales del usuario.
- Migrar la versión del esquema antes de cambiar contratos persistidos. Añadir importación validada antes de anunciar restauración de copias.
- Calendario exclusivamente interno. Sueño manual: Google Calendar, Apple Health y Apple Watch quedan fuera de requisitos.
- No simular notificaciones ni widgets futuros.
- IndexedDB por cuenta: estado y outbox en una transacción. Operaciones inmutables e idempotentes, confirmación remota antes de retirar una operación, eliminaciones persistentes y conflictos explícitos.
- RLS y grants explícitos; propietario derivado de auth.uid(), nunca de parámetros del cliente. No mover datos entre cuentas ni importar v1 sin copia, validación y confirmación.
- Preservar el original local aunque la importación termine. No confundir sesión almacenada offline con sesión validada remotamente.
- Los backups no se sustituyen por sincronización; archivos Storage necesitan copia independiente. No afirmar cifrado de extremo a extremo.

## Funcionalidades futuras (no implementar en fase 2.5)

- Preservar el gimnasio de fase 4: planes con vigencia, instantáneas de sesión, descanso fuera de rachas, copias de JPEG independientes. Mantener la [privacidad de Mente y Sueño](docs/WELLNESS.md): sin textos personales en logs o informes y sin análisis externo.
- Check-in matutino 10:15 y nocturno 23:00, horarios configurables, avisos solo en la app, registros separados, rápidos y opcionales. Notificaciones de fondo pendientes, sin penalizaciones.
- Energía y cansancio son un solo indicador. Comparaciones históricas de sueño, energía por turno, estrés, tristeza y ánimo sin diagnóstico, inferencia causal automática ni puntuación global de bienestar.

## UI y accesibilidad

- Mobile first, cinco destinos: Mi día, Tareas, Agenda, Gimnasio, Más.
- Tokens centralizados para temas claro, oscuro y automático. Mantener contraste AA.
- Diálogos nativos con nombre accesible, Escape y foco contenido. Controles semánticos, estados anunciados y foco visible.
- Respetar `prefers-reduced-motion`, safe areas y zoom del usuario; inputs móviles >=16 px.
- No ocultar acciones solo tras hover. No decoración que interfiera con el contenido.
- Usar microinteracciones discretas y evitar degradados excesivos.

## Verificación y mantenimiento

- Node >=22.18, npm y lockfile. `npm ci`, `npm run dev`, `npm run build`.
- Antes de entregar: `npm run lint`, `npm run format:check`, `npm run build`, pruebas afectadas con `npm test`.
- Playwright: Chromium escritorio y WebKit iPhone emulado. No equiparar emulación a dispositivo físico.
- Verificar persistencia, ausencia de errores JS, contraste y desbordamientos. Revisar visualmente móvil y ambos temas.
- Prueba offline solo con el build de producción y service worker activo.
- Documentar limitaciones y cualquier integración pendiente en `docs/`.
- Archivos UTF-8. En Windows, leer/escribir con codificación explícita para no corromper tildes.
- No es necesario delegar trabajo a otros agentes.
