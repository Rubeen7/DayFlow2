# Filosofía y sistema de diseño

«Disciplina para ser libre, no para estar siempre ocupado».

## Principios

1. **Claridad antes que cantidad:** tres prioridades por fecha y una carga estimada basada solo en obligaciones.
2. **Progreso tangible:** libertad, tareas terminadas, sesiones y días activos, sin inventar historial.
3. **Descanso incondicional:** cero obligaciones equivale a libertad, no a fallo. Los descansos de gimnasio se muestran como recuperación.
4. **Sin puntuación del bienestar:** ánimo, peso o sueño nunca son logros ni requisitos de XP.
5. **Honestidad:** banner inicial de ejemplos, etiquetas y módulos futuros identificados. No hay integraciones falsas.

## Lenguaje visual

Superficies blanco cálido sobre fondo gris lavanda, tipografía Manrope para títulos y DM Sans para lectura, bordes ligeros, radios de 9–18 px y sombras muy contenidas. Un paisaje geométrico discreto en la tarjeta de libertad representa espacio y calma, no una recompensa competitiva.

Paleta semántica definida en `src/styles/tokens.css`: violeta para acciones, verde para libertad, dorado para XP, azul para agenda, melocotón para entrenamiento, rosa para Mente e índigo para Sueño. Los colores tienen equivalentes propios en modo oscuro.

## Interacción

- Desktop: barra lateral persistente; móvil: cinco accesos inferiores con safe area.
- Añadir tarea disponible en cabecera, completar con un toque, editar desde la fila.
- Editor breve: título, fecha planificada, minutos, categoría, obligación y prioridad. No confundir fecha planificada con fecha límite: las fechas límite independientes quedan pendientes.
- Un diálogo nativo evita pérdidas de foco, admite Escape y devuelve el foco al cerrar.
- Temas claro/oscuro/sistema, estado persistido, sin depender de un CDN.
- Movimiento reducido respetado, estados `aria-checked`, `aria-current`, progreso accesible y mensajes `role=status`.
- Feedback háptico opcional únicamente si `navigator.vibrate` existe; sin promesas falsas en iOS.

## Refinamiento de fase 2

- Se conserva el logotipo, las fuentes y el paisaje de libertad. El azul de texto se ajusta ligeramente a `#4b709f` para alcanzar contraste AA sobre el fondo gris claro; no cambia su función semántica.
- Cabecera compacta con fecha; prioridades inmediatamente después de libertad. Obligaciones y opcionales se distinguen con texto, no solo color. Al completar las obligaciones, la tarjeta invita al tiempo personal y no ofrece más tareas.
- Filas con título de 14 px, metadatos de 11–12 px y controles de 44 px. Los metadatos se distribuyen en varias líneas cuando hace falta; no se recortan títulos importantes.
- El borde de los campos utiliza el token `--control-border`, con contraste no textual superior a 3:1. Las celdas de calendario y selector semanal mantienen 44 px en los tamaños de iPhone probados, desde 375 px.
- La creación rápida usa un campo y Enter (obligación personal de 25 minutos, hoy). El editor permite ajustar el resto sin ampliar el modelo de tareas.
- Aviso de completado durante ocho segundos con **Deshacer**. Después puede desmarcarse desde la propia fila. La experiencia siempre se recalcula a partir del estado.
- Barra de libertad y progreso de nivel animados con transición; check discreto; entrada de pantalla por desplazamiento, sin fundido de texto que empeore su contraste. Movimiento reducido desactiva estas transiciones.
- Agenda: azul para eventos con hora y violeta para tareas sin hora; indicadores de ambos en el calendario, selección accesible y salto directo a fecha.
- Gimnasio: acento melocotón, series/repeticiones en etiquetas compactas y descanso identificado con hoja y texto. Constancia utiliza solo registros existentes, nunca historial inventado.
- Más agrupa filas en lugar de grandes tarjetas por módulo. Ajustes sigue accesible y sus operaciones sobre datos están en un desplegable separado.
- Sin botón flotante: concentración vive en la cabecera y tiene acceso contextual de cinco minutos en Mi día.
- Diálogos adaptados a `visualViewport`, desplazamiento interno, foco inicial en título, recorrido Tab contenido, Escape y restauración del foco previo. Inputs móviles de 16 px, áreas seguras y navegación inferior con espacio reservado al final del contenido.

Las capturas de revisión se generan con [el script visual](../scripts/visual-check.mjs). No sustituyen pruebas de teclado virtual o VoiceOver en hardware real.

## XP provisional

20 por tarea completada, 40 por entrenamiento registrado y 10 por sesión finalizada. Un nivel por cada 200 XP. No hay penalización por fechas sin actividad. El cálculo deriva de los registros existentes; deshacer/eliminar un registro retira su contribución. Los ejemplos aportan XP hasta retirarlos y esto se explica en Evolución. No es todavía un sistema histórico de logros permanente.

## Extensión de fase 2.5

- Acceso opcional por cuenta sin registro público; siempre se puede continuar solo en el dispositivo.
- Indicador de cabecera transparente: distingue entre modo local, copia local sin conexión/sin verificar, cambios pendientes, conflictos y cuenta sincronizada.
- Sección **Datos y sincronización** en Ajustes con hechos de cuenta/conexión, exportación verificada, importación con revisión previa de ejemplos y resolución manual de conflictos comparando versión local y remota.

## Extensiones de UX

Dashboard personalizable, planificación en dos minutos, acciones accesibles de reordenación, subtareas progresivas, gráficos históricos, widgets y flujos de privacidad específicos antes de ampliar el número de formularios.
