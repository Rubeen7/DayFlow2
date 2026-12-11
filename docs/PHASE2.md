# Fase 2 — una experiencia más cuidada

## Revisión inicial

Se revisaron las instrucciones permanentes, arquitectura, reglas de persistencia, componentes compartidos y las cinco pantallas con datos de demostración. La base React/TypeScript/PWA era adecuada: no se ha sustituido ni se han añadido dependencias.

Los principales problemas eran la baja jerarquía de prioridades en móvil, el buscador desalineado, metadatos poco legibles, acciones de edición demasiado pequeñas, concentración flotante sobre el contenido y tarjetas de módulos con demasiado espacio. La intervención mantiene el logotipo, las tipografías, los colores semánticos y la tarjeta de libertad.

## Cambios realizados

| Área       | Resultado                                                                                                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mi día     | Fecha y saludo por nombre, prioridades más arriba, obligaciones y opcionales separadas, carga pendiente, nivel/XP y progreso, creación rápida, concentración de cinco minutos, entrenamiento y próximos eventos. |
| Tareas     | Buscador alineado, filtros combinados con conteos, creación con Enter, metadatos legibles, acciones de 44 px y aviso para deshacer.                                                                              |
| Agenda     | Día/semana/mes refinados, leyenda e indicadores de contenido, selector directo de fecha, timeline compacto, eventos frente a tareas sin hora y alta en la fecha seleccionada.                                    |
| Gimnasio   | Identidad melocotón, semana con entrenamiento/descanso/completado, series/repeticiones, registro reversible, cuatro secciones internas y calendario de constancia basado en registros reales.                    |
| Más        | Bienestar, desarrollo personal, responsabilidades y proyectos, progreso y configuración; filas compactas y módulos pendientes identificados.                                                                     |
| Compartido | Temas, tamaños táctiles, safe areas, movimiento reducido, transición de navegación, avisos y formularios con gestión de foco y viewport.                                                                         |

## Conservación de datos y alcance

La clave `dayflow.local.v1`, sus contratos y las reglas de cálculo permanecen intactos. Se prueban navegación y recarga con todos los tipos de registro de fase 1, además de la protección de datos corruptos y la retirada selectiva de ejemplos. Las pruebas utilizan contextos de navegador independientes, no los datos de la pestaña del usuario.

No se implementan Google Calendar, integraciones Apple, módulos de bienestar, peso ni fotografías. Constancia visualiza entrenamientos ya registrados; no genera entrenamientos ficticios. El nivel es funcional; los logros aún se identifican como pendientes. Deshacer retira la aportación del registro, sin penalizar el descanso o la inactividad.

## Evidencia y reproducción

- [Informe de verificación](VERIFICATION.md).
- [Pruebas de los comportamientos nuevos](../tests/refinement.spec.ts).
- [Generador de capturas](../scripts/visual-check.mjs): produce una galería en `artifacts/phase-2/index.html` con 50 capturas (cinco pantallas × cinco tamaños × dos temas), verificando también desbordamientos y errores JavaScript.
- [Prueba offline](../scripts/offline-check.mjs): utiliza el build de producción, no el servidor de desarrollo.

Los artefactos generados se excluyen de Git y se pueden regenerar. WebKit emulado no equivale a Safari instalado en un iPhone físico: la instalación real, el teclado de iOS, VoiceOver y las áreas seguras de hardware quedan como validación complementaria.
