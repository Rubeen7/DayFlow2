# Requisitos futuros de DayFlow

Este documento recoge las funcionalidades acordadas para fases posteriores a la fase 2.5. **No deben implementarse ni simularse** antes de su fase correspondiente.

## Principios transversales

- Calendario exclusivamente interno de DayFlow.
- **Sin integración con Google Calendar.**
- **Sin integración con Apple Health** ni Apple Watch.
- El descanso no se gana ni se pierde; ningún registro de bienestar ni inactividad genera penalizaciones.
- Ánimo, estrés, tristeza, energía, sueño, peso y fotografías permanecen separados de XP y productividad.

## Gimnasio y evolución física · implementado en fase 4

- Rutinas personalizables (editor de días, ejercicios, series y repeticiones previstas). No se registran cargas ni series o repeticiones realizadas por ejercicio.
- Rachas y constancia/adherencia real que excluyan los días de descanso de penalizaciones.
- Registro semanal de peso.
- Fotografías mensuales privadas almacenadas de forma segura (bucket privado `dayflow-private` en Supabase Storage, con copia independiente y borrado verificable; nunca en `localStorage`).

## Bienestar, Mente y Sueño · fases 5 y 6

[Implementación y límites](WELLNESS.md). Energía y cansancio son un único indicador.

- **Mente y Mi porqué:** espacio de reflexión personal, visión/antivisión y registro de preocupaciones orientadas a acciones, sin prometer efectos terapéuticos.
- **Check-in matutino (10:15, horario configurable):** sueño introducido manualmente, energía.
- **Check-in nocturno (23:00, horario configurable):** estado emocional, estrés, tristeza, energía.
- Registros separados, rápidos y opcionales para ambos check-ins, sin penalizaciones por omitirlos.
- **Notificaciones:** avisos internos disponibles y push pendiente para ambos registros horarios (10:15 y 23:00); no prometer alarmas ni ejecución en segundo plano hasta disponer de soporte fiable.
- **Análisis conjunto de bienestar:** comparaciones históricas de sueño, energía, estrés, tristeza y ánimo, sin diagnóstico médico, sin inferencia causal automática y sin puntuación global de bienestar.
- **Siestas:** recomendación orientativa (no médica) según energía y horario habitual, dando prioridad al descanso nocturno.

## Plataforma y organización

- **Widgets de iPhone:** WidgetKit / App Groups cuando se aborde la capa nativa en macOS/Xcode.
- **Organización:** edición de eventos, objetivos, hábitos, estudios, proyectos, logros e informes. Las subtareas y la fecha límite independiente corresponden a la fase 3.1.
