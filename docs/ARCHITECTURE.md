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
- localStorage con esquema v1 y validación de lectura: suficiente para pequeños registros no sensibles. Interfaz de persistencia separada para futura migración a IndexedDB/SQLite.
- vite-plugin-pwa/Workbox: manifest, instalación y caché del shell en producción.
- Playwright, axe-core, Oxlint y Prettier para verificación y mantenimiento.

Se fijan overrides de `glob` y `minimatch` para corregir avisos de seguridad transitivos de Workbox. Revisarlos al actualizar el plugin; verificar siempre la generación del service worker.

## Organización

```text
src/
  App.tsx                 Shell, navegación por hash y modales globales
  core/
    model.ts              Contratos, fechas locales, métricas y ejemplos
    id.ts                 Identificadores compatibles con HTTP LAN
    storage.ts            Validación, carga y guardado v1
    store.tsx             Estado compartido y comandos del dominio
  features/
    today/                Dashboard conectado al estado real
    tasks/                Lista, filtros y editor
    calendar/             Día, semana, mes y eventos locales
    gym/                  Rutina semanal de ejemplo y registro
    focus/                Sesiones y temporizador persistente
    more/                 Registro de módulos futuros, evolución y ajustes
  ui/                     Tarjetas, insignias, filas, diálogos y botones
  styles/                 Tokens semánticos y estilos responsive
tests/                    Pruebas funcionales y accesibilidad
public/                   Identidad e iconos PWA/iOS
docs/                     Arquitectura, diseño, hoja de ruta y verificación
```

El registro `features/more/modules.ts` es el punto de entrada de Mente, Sueño, Objetivos, Hábitos, Estudios y Proyectos. Sus fichas explican su alcance sin simular datos. Se crearán carpetas de dominio cuando haya funcionalidad, evitando directorios vacíos y abstracciones anticipadas.

## Continuidad en fase 2

No se cambia de stack ni se añaden dependencias. Se reutilizan las reglas, el estado compartido y el esquema **v1**; no hay migración ni reinicialización de los datos existentes. Se verifica la igualdad completa de un conjunto v1 (ajustes, tareas, eventos, entrenamientos, sesiones y foco) tras navegar y recargar.

[QuickTask](../src/ui/QuickTask.tsx) encapsula el alta mínima mediante el comando existente. [LevelProgress](../src/ui/LevelProgress.tsx) comparte el nivel y progreso derivado entre dashboard y Evolución. [Modal y TaskRow](../src/ui/components.tsx) centralizan las mejoras de foco, adaptación al viewport, metadatos y zonas táctiles.

La referencia a la última tarea completada es estado transitorio del store: no se persiste ni se altera el contrato. Deshacer limpia `completedAt` y las métricas se recalculan. Los filtros y la sección de gimnasio seleccionada también son estado de interfaz, no nuevos registros.

El formulario global recibe una fecha opcional desde Agenda; los accesos de Mi día y cabecera restablecen su valor a hoy. Abrir la concentración de cinco minutos no reemplaza una sesión ya existente.

## Persistencia y tiempo

Clave `dayflow.local.v1`. Ajustes, tareas, eventos, entrenamientos, sesiones y temporizador activo se guardan tras cambios. Datos independientes por origen, navegador y dispositivo. No hay sincronización entre pestañas; usar una sola pestaña de edición para evitar escrituras concurrentes.

Si una lectura falla, se inicia una vista vacía en memoria y se bloquea la escritura; se puede descargar el original. Si el almacenamiento falla al escribir, se muestra un aviso y se ofrece exportar el estado en memoria. Restablecer requiere confirmación. Exportación JSON sin importación todavía.

Fechas de planificación locales, instantes de completado ISO. Vista diaria refrescada cada 30 segundos. Las tareas anteriores siguen en Pendientes y no se trasladan automáticamente. El temporizador usa `endsAt`, no la suma de ticks: tolera pestañas suspendidas y recargas. La sesión terminada se guarda explícitamente para evitar duplicados. Un cambio manual del reloj puede afectar su duración; no hay servicio de hora externa.

## Privacidad

No backend, cuentas, trackers, secretos ni cargas de datos. El cliente no cifra el almacenamiento: cualquiera con acceso al perfil del navegador puede leerlo. No introducir detalles sensibles en títulos de tareas. Las copias JSON también son texto plano.

Mente, sueño y fotos requieren un diseño de privacidad independiente: almacenamiento cifrado, gestión de claves, desbloqueo, borrado/exportación y consentimiento antes de integraciones. Una PWA local no debe presentarse como bóveda cifrada.

## PWA e iOS

El service worker se genera en producción, no en desarrollo. Tras una primera visita online y caché completada, el shell y las fuentes funcionan offline. HTTPS (o localhost) es obligatorio para service workers; una IP LAN con HTTP solo permite comprobar el frontend. iOS puede suspender pestañas, eliminar almacenamiento bajo presión y no garantiza alarmas web en segundo plano.

Web Push en iOS requiere una app añadida a la pantalla de inicio, versión compatible y permisos, además de servidor de notificaciones. Safari iOS no ofrece Vibration API. No se implementan push, HealthKit, widgets ni sincronización en esta fase.
