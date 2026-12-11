# Verificación — fase 2

Entorno: Windows, Node 24.13.1, npm 11.8.0. Fecha: 11 de diciembre de 2026.

## Comprobaciones automatizadas

- Compilación TypeScript estricta y bundle Vite de producción, con manifest y service worker generados.
- Oxlint y formato Prettier.
- **40 casos Playwright aprobados:** los 9 escenarios existentes y 11 nuevos, ejecutados en Chromium de escritorio y WebKit con emulación iPhone 13, zona Europe/Madrid y locale es-ES. Tras el último ajuste CSS, se repitieron los 6 casos afectados de accesibilidad, modales y tamaños táctiles: todos aprobados.
- Tareas: completar/deshacer, libertad que excluye opcionales, persistencia, crear/editar/buscar/eliminar, límite de prioridades y retirada selectiva de ejemplos.
- Agenda: vista mensual, navegación de periodo y creación/persistencia de eventos.
- Ajustes: nombre, tema oscuro persistente, tema automático reactivo al sistema.
- Foco: reloj controlado, pausa, recarga, reanudación, fin y registro único de sesión.
- Gimnasio: registro reversible, conteo sin duplicados y descanso sin obligación.
- Recuperación: datos corruptos producen aviso y no son sobrescritos.
- Dominio: calendario local, cambio de año, libertad sin tareas y rechazo de registros inválidos.
- Fase 2: alta rápida con Enter, aviso Deshacer y XP sin duplicados; filtros por obligación/opcional; acceso directo de cinco minutos sin reemplazar una sesión existente; selección de fecha bisiesta y alta contextual de tarea; secciones de gimnasio e historial honesto; agrupación de Más y logros pendientes.
- Persistencia v1: igualdad íntegra de ajustes, tareas, eventos, entrenamientos, sesiones y foco tras navegar por los cinco destinos y recargar.
- Estado de obligaciones completadas sin llamada a añadir más trabajo; prioridades cerca del inicio en 375 px; controles de tareas y días de calendario/gimnasio de al menos 44 px.
- Diálogo: foco inicial, recorrido Tab contenido, Escape, restauración del foco para navegación por teclado, clic en padding sin cierre y botón de guardar accesible en viewport de 375 × 360 px. Esta reducción de viewport no equivale a un teclado iOS real.
- Preferencia de movimiento reducido comprobada; corregida la transición de navegación para no reducir el contraste del texto durante su entrada.
- Cinco pantallas en claro y oscuro, en ambas plataformas: sin desbordamiento horizontal, sin errores JavaScript observados y sin infracciones reportadas por axe en las reglas WCAG 2 A/AA y 2.1 AA seleccionadas.
- Script de producción offline aprobado en Chromium y WebKit: manifest con `display: standalone`, iconos disponibles, service worker controlador activo, recarga offline, creación/persistencia de tarea y navegación por los cinco destinos sin conexión.
- Sin dependencias nuevas en fase 2. La auditoría de dependencias de fase 1 fue satisfactoria; no se presenta como una auditoría nueva de esta fase.

## Revisión visual

Se revisaron las cinco pantallas antes de cambiarlas. Después se inspeccionaron las cinco pantallas de escritorio y vistas móviles claras/oscuras, manteniendo el paisaje de libertad, el logotipo y la paleta semántica. Se corrigieron contraste insuficiente en las etiquetas de Agenda, bordes de controles, foco de formularios y celdas del calendario en 375 px.

El contraste de bordes de entrada sobre la superficie de los campos es 3,30:1 en claro y 3,38:1 en oscuro. Axe no detecta todas las posibles barreras, por lo que este dato complementa sus comprobaciones, no las convierte en una certificación.

**50 capturas actualizadas** en `artifacts/phase-2/index.html`, con contextos independientes y datos de ejemplo:

| Entorno                  | Tamaño      | Temas          | Pantallas |
| ------------------------ | ----------- | -------------- | --------- |
| WebKit móvil pequeño     | 375 × 667   | Claro y oscuro | Las cinco |
| WebKit iPhone 13 emulado | 390 × 844   | Claro y oscuro | Las cinco |
| WebKit móvil grande      | 430 × 932   | Claro y oscuro | Las cinco |
| Chromium escritorio      | 1280 × 900  | Claro y oscuro | Las cinco |
| Chromium escritorio      | 1440 × 1000 | Claro y oscuro | Las cinco |

El generador comprueba también ausencia de desbordamiento horizontal y errores JavaScript en las 50 combinaciones. Los recursos de identidad, iconos y fuentes siguen alojados localmente. Los datos del navegador habitual no se borran ni se usan para las capturas.

## Cómo reproducir

```powershell
npm ci
npx playwright install chromium webkit
npm run lint
npm run format:check
npm run build
npm test
```

Con `npm run preview` abierto en otra terminal:

```powershell
node scripts/offline-check.mjs
```

Con `npm run dev` abierto en otra terminal:

```powershell
node scripts/visual-check.mjs
```

## Lo que estas pruebas no garantizan

No se ha probado en iPhone físico, instalado mediante Safari real ni auditado manualmente con VoiceOver. WebKit emulado no equivale a iOS. Tampoco se verifican notificaciones de fondo, HealthKit, Apple Watch, Google Calendar, cifrado, sincronización entre dispositivos o recuperación desde una copia JSON: no están implementados. Axe no certifica por sí solo accesibilidad completa. No se realizaron pruebas de carga masiva ni de edición concurrente en múltiples pestañas.
