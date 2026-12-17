# DayFlow

**Disciplina para ser libre, no para estar siempre ocupado.**

Aplicación personal mobile-first, desarrollada desde Windows como PWA React + TypeScript + Vite. Una base funcional para organizarte con calma, disponible en ordenador y Safari de iPhone.

**Fases 5 y 6: Mente, Mi porqué, sueño y recuperación.** Antes de usar esta versión con una cuenta, revisar y aplicar solo la [migración incremental de bienestar](supabase/migrations/20261217170000_phase56_wellness.sql). [Estado del proyecto](docs/PROGRESS.md) · [Requisitos futuros](docs/FUTURE.md).

## Ejecutar en ordenador

Necesitas Node.js **22.18 o superior** y npm. Desde la carpeta del proyecto:

```powershell
npm ci
npm run dev
```

Abre **http://localhost:5173**. Si las dependencias ya están instaladas, basta con `npm run dev`. Para una compilación de producción con funcionamiento offline:

En Windows, detén los procesos Vite de este proyecto con `Ctrl+C` antes de ejecutar `npm ci`: Rolldown puede mantener su binario abierto y provocar un error `EPERM`. No es necesario reinstalar dependencias para probar esta segunda fase.

```powershell
npm run build
npm run preview
```

Abre **http://localhost:4173**. Desarrollo y preview usan orígenes diferentes: cada uno tiene sus propios datos. No cambies entre ellos esperando que compartan la información.

## Probar en iPhone

### Vista rápida en tu red local

1. Ejecuta `npm run dev` en Windows.
2. Conecta iPhone y ordenador a la misma red. La red debe permitir comunicación entre dispositivos (algunas redes escolares la bloquean).
3. Usa en Safari la dirección **Network** que Vite imprime, por ejemplo `http://192.168.1.25:5173`. No uses `localhost` en el teléfono: apuntaría al propio iPhone.
4. Elige la IP del adaptador de tu red real, no una VPN o WSL. Puedes consultarla con `ipconfig`. Permite Node.js en el firewall únicamente para tu red privada si Windows lo solicita.

Esta opción por HTTP sirve para probar la interfaz y la persistencia, **no para validar la PWA offline**. No requiere Xcode ni cuenta Apple.

### Instalación y offline reales

1. Compila con `npm run build`.
2. Sirve la carpeta `dist` en un hosting estático con **HTTPS** o configura HTTPS local con certificado confiable en iPhone. No se ha publicado automáticamente ninguna web.
3. Abre esa dirección en Safari, deja que cargue una vez y elige **Compartir → Añadir a pantalla de inicio**.
4. Abre desde el icono. Tras la primera carga y caché completa, comprueba el modo avión.

El proyecto incluye manifest, iconos PNG, icono Apple y service worker. Safari puede suspender temporizadores y purgar datos locales bajo presión; exporta copias. Las notificaciones y alarmas de fondo aún no existen.

## Qué puedes usar ya

- **Mi día:** saludo personalizado, prioridades cerca del inicio, obligaciones separadas de opcionales, libertad y carga pendiente, nivel/XP, acceso a cinco minutos, actividad semanal, eventos y entrenamiento del día.
- **Tareas:** basta el nombre. La entrada rápida propone hoy; el editor permite dejar la fecha en blanco, elegir obligación u opcional, añadir categoría, estimación, tiempo real, límite independiente, notas con enlaces y subtareas ordenables. Hasta tres prioridades por fecha. Es posible completar con pasos pendientes, deshacer y anotar el tiempo después. Las atrasadas conservan su fecha en **Pendientes de reprogramar** hasta que elijas hoy, mañana u otra fecha.
- **Recurrencias:** en Nueva tarea o Editar, pulsa **Repetir tarea**. Elige cada día, varios días de la semana o un día del mes y, si quieres, una fecha de fin inclusiva. Si no existe el día, se usa el último del mes. Desde **Tareas → Mis series** puedes cambiar la plantilla, pausar, reanudar o cancelar. Editar o eliminar una aparición afecta solo a esa fecha. Las omitidas no se acumulan ni dan XP; las guardadas siguen en Todas y Agenda.
- **Libertad:** toca el icono de información para ver el [cálculo](docs/ARCHITECTURE.md#fase-36--libertad). «Fuera de hoy» abre las obligaciones sin fecha o atrasadas sin sumarlas al día actual.
- **Agenda:** entra desde Mi día → Mi semana o Agenda → Semana. Selecciona una jornada, navega por semanas o vuelve con Hoy. También hay vistas de día y mes, salto a fecha y eventos con inicio/fin.
- **Planificación:** crea una tarea en el día seleccionado o asígnale una desde Sin fecha o Pendientes de reprogramar. Usa Organizar para cambiar el orden, la prioridad o la fecha; en escritorio también puedes arrastrar a otra fila o jornada. El orden y la prioridad de una repetición solo afectan a esa aparición; para cambiar el calendario utiliza la edición de serie.
- **Carga semanal:** las barras comparan los tiempos conocidos de la semana visible, no un objetivo. Las tareas sin estimación cuentan sin añadir minutos. Los eventos solapados solo ocupan una vez el tiempo compartido.
- **Gimnasio:** rutina semanal editable, sesiones programadas y adicionales, rachas y registro reversible. Peso con gráfica y fotos mensuales con dos modos de comparación. [Privacidad y copias](docs/ARCHITECTURE.md#fase-4--gimnasio).
- **Concentración:** 5/25/50 minutos o duración personalizada, asociación a tareas, pausa/continuación, persistencia al cerrar y recargar, registro de sesión finalizada y resumen diario.
- **Más:** módulos agrupados por área, evolución, niveles y logros pendientes, nombre personalizable, temas claro/oscuro/auto, háptica compatible, Datos y sincronización (cuenta opcional, estado de conexión/pendientes, resolución de conflictos, exportación verificada `dayflow-backup-v2`, importación validada y revisión de datos locales previos) y restablecimiento confirmado.
- **[Mente y Sueño](docs/WELLNESS.md):** desde Más, registros opcionales, preocupaciones, diario, frases y visión personal, sueño manual, orientación local de siesta y gráficas independientes. Recordatorios dentro de la app; no hay push.
- **Módulos preparados:** Objetivos, Hábitos, Estudios y Proyectos, con alcance visible y estado «Próximamente» según [los requisitos futuros](docs/FUTURE.md).

Los ejemplos son exclusivos del espacio local de demostración. **Empezar sin ejemplos** conserva tus entradas. La primera rutina personal sustituye la vista de ejemplo. Las cuentas no cargan el plan de demostración.

## Estructura

- [src/core](src/core): modelos, fechas, reglas, persistencia y estado.
- [src/features](src/features): dominios y pantallas.
- [src/ui](src/ui): componentes compartidos.
- [src/styles](src/styles): tokens y estilos.
- [tests](tests): pruebas funcionales y accesibilidad.
- [docs](docs): documentación y decisiones.
- [AGENTS.md](AGENTS.md): instrucciones permanentes para futuras iteraciones.

## Verificar

```powershell
npm run lint
npm run format:check
npm run build
npx playwright install chromium webkit
npm test
```

Playwright abre su propio servidor en el puerto 5175 sin leer archivos de entorno. Para probar la sincronización, usa Docker con Supabase local actualizado. El script solo admite la API local en 54321, crea usuarios temporales y sirve una compilación aislada en 5176. Ejecuta las compilaciones de Vite en serie.

```powershell
npm run test:supabase
```

Para verificar offline, deja `npm run preview` en otra terminal y ejecuta `node scripts/offline-check.mjs`. Para generar 50 capturas de las cinco pantallas en cinco tamaños y ambos temas, deja el servidor de desarrollo abierto y ejecuta `node scripts/visual-check.mjs`. El resultado es una galería local en `artifacts/phase-2/index.html`; el script no modifica iconos ni datos del navegador habitual.

## Limitaciones importantes

- Sin configuración remota (`.env` ausente o sin proyecto Supabase enlazado), la aplicación funciona en modo local por navegador/origen.
- Las copias verificadas (`crypto.subtle`) y el bloqueo entre pestañas de cuenta (`navigator.locks`) requieren contexto seguro (**HTTPS** o `localhost`); no están disponibles en previsualizaciones HTTP por IP LAN.
- Datos locales y copias sin cifrar en cliente. El JSON contiene textos privados, respuestas, sueño, peso y referencias de fotos, no los archivos: descarga también cada JPEG desde Fotos y conserva su nombre.
- Calendario exclusivamente interno y sueño manual: Google Calendar, Apple Health y Apple Watch quedan fuera de requisitos.
- Notificaciones de fondo y widgets iPhone (WidgetKit) están pendientes de fases posteriores; la futura capa nativa exigirá compilación macOS/Xcode.
- Sin registro de cargas, series ni repeticiones realizadas por ejercicio.
- Proyectos, hábitos, estudios, informes y logros avanzados están pendientes en [docs/FUTURE.md](docs/FUTURE.md).
- Pruebas WebKit con viewport de iPhone no equivalen a pruebas en iPhone físico ni a certificación VoiceOver.

## Documentación

- [Arquitectura y comparación de plataformas](docs/ARCHITECTURE.md)
- [Filosofía, diseño y reglas de experiencia](docs/DESIGN.md)
- [Hoja de ruta](docs/ROADMAP.md)
- [Requisitos futuros](docs/FUTURE.md)
- [Preparación de Supabase remoto](docs/SUPABASE_REMOTE.md)
- [Cambios de la segunda fase](docs/PHASE2.md)
- [Verificación y limitaciones de las pruebas](docs/VERIFICATION.md)
- [Registro de progreso](docs/PROGRESS.md)
