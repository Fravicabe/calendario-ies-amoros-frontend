---
description: "Tareas del frontend para la especificación 001"
---

# Tareas (frontend): calendario compartido por curso

**Entrada**: [spec.md](spec.md), [plan.md](plan.md) y, del backend, el [contrato de la API](https://github.com/Fravicabe/calendario-ies-amoros-backend/blob/main/specs/001-calendario-por-curso/contracts/api.md).
**Tests**: obligatorios por la constitución (principio III), escritos antes de implementar. Cada historia lleva un test E2E con comprobación de accesibilidad (axe).
**Formato**: `[ID] [P?] [Historia] Descripción con ruta`. `[P]` = en paralelo. Una rama y un PR pequeño por tarea.
**Recomendación de modelo por tarea**: 🅾 Opus 5.5 razonamiento alto · 🆂 Sonnet 5.5 razonamiento medio · 🅷 Haiku 5.5 razonamiento bajo.
**Orden**: cada fase empieza cuando su fase equivalente del backend está fusionada en `main`. Hasta entonces se trabaja contra la API simulada con MSW.

## Fase 1: Arranque

- [x] T001 🆂 Crear el proyecto con Vite, React 19 y TypeScript estricto (Node 24), con la estructura de carpetas del plan.
- [x] T002 [P] 🆂 ESLint con `jsx-a11y`, Prettier, Husky y commitlint.
- [x] T003 [P] 🆂 Vitest, Testing Library y MSW en `tests/mocks/`, con datos inventados.
- [x] T004 🆂 `.github/workflows/ci.yml` (lint, tipos, tests con cobertura del 80 %, build con presupuesto de 200 KB de JavaScript inicial, `npm audit`), más CodeQL, Dependency Review y Dependabot. Después, el usuario añade el check de CI al ruleset de `main`.
- [x] T005 🅾 `vercel.json`: rewrite de `/api/*` al backend y cabeceras de seguridad (CSP `script-src 'self'`, HSTS, `frame-ancestors 'none'`, `Referrer-Policy`).
- [x] T006 🆂 `src/i18n/`: i18next con `es`, `ca-valencia` y `en`, selector de idioma y una regla de lint que prohíbe texto literal en componentes.
- [x] T007 [P] 🆂 `src/styles/`: variables CSS de la identidad visual sacadas de la web del IES Hermanos Amorós y comprobación automática de contraste 4,5:1.
- [x] T008 🆂 Desplegar a Vercel (proyecto del usuario). **Requiere acciones del usuario.**

## Fase 2: Base común

- [x] T009 [P] 🆂 `src/api/`: tipos generados con `openapi-typescript` desde el `openapi.json` del backend y cliente `fetch` que añade el token CSRF.
- [x] T010 [P] 🅾 Tests de `src/app/` para rutas protegidas por rol y expulsión al caducar la sesión.
- [x] T011 🆂 `src/app/`: React Router, proveedor de TanStack Query, layout accesible con navegación por teclado y enlace "saltar al contenido".
- [x] T012 🆂 `src/components/`: botón, campo de formulario, diálogo, aviso y confirmación con "Deshacer", todos con pruebas de accesibilidad.
- [x] T013 🆂 `src/features/auth/`: inicio de sesión, activación de cuenta desde la invitación y cambio de contraseña. Test E2E con axe.
- [x] T038 🆂 Modo oscuro: automático según el dispositivo, con opción de fijarlo en Preferencias; sin destello al cargar y con contraste comprobado en los dos temas.

## Fase 3: P4 y P7, administración 🎯

**Prueba independiente**: una persona de jefatura, sin ayuda, crea un curso y asigna al tutor; un profesor pega una lista de correos y ve el informe de invitaciones.

- [x] T014 [P] 🆂 [P7] Tests E2E del panel: crear curso con asistente de 3 pasos, cambiar un límite y deshacerlo.
- [x] T015 [P] 🆂 [P4] Tests E2E de admisión de alumnos (pegar lista, correos rechazados, retirar alumno).
- [x] T016 🅾 [P7] `src/features/admin/`: panel con una tarea por pantalla, botones de al menos 48 px, texto de 18 px, asistentes con "Paso 2 de 3" y botón "Deshacer" durante 10 segundos.
- [x] T017 🆂 [P4] `src/features/course-admin/`: alumnos del curso, invitaciones y delegados.
- [ ] T018 🆂 [P7] Prueba de uso con una persona de jefatura y ajustes. **Requiere al usuario.**
- [x] T034 [P] 🆂 [P8] Tests E2E del calendario escolar en el panel: revisar festivos, añadir un día de libre disposición y deshacerlo.
- [x] T035 🆂 [P8] `src/features/admin/school-calendar`: pantalla "Calendario escolar" con la lista de días no lectivos, sus nombres en los tres idiomas y botón "Deshacer".
- [x] T039 🅾 [P7] Portada del panel con estadísticas (`src/features/admin/stats`): cifras clave, mapa de carga por curso y semana, entradas publicadas por semana, antelación de los exámenes, exámenes por asignatura, avisos con enlace y descarga en CSV. Usa `GET /stats` (T045 del backend); tests unitarios con axe y E2E en claro, oscuro y a 360 px.

## Fase 4: P1 y P2, calendario 🎯 MVP

**Prueba independiente**: un alumno ve su próximo examen en menos de 10 segundos desde que inicia sesión.

- [ ] T019 [P] 🆂 [P1] Tests E2E del calendario (mes, semana, lista, filtros) a 360 px de ancho.
- [ ] T020 [P] 🆂 [P2] Tests E2E de crear, editar y borrar un examen.
- [ ] T021 🆂 [P1] `src/features/calendar/`: FullCalendar con vistas de mes, semana y lista, filtros y un icono y texto por tipo de entrada.
- [ ] T022 🆂 [P2] `src/features/entries/`: formulario con React Hook Form y Zod, y vista de detalle con historial.
- [ ] T023 🅾 Auditoría de accesibilidad de FullCalendar con axe y lector de pantalla; si no cumple AA, la vista de lista propia pasa a ser la vista principal en móvil.

## Fase 5: P3, carga del curso

- [ ] T024 [P] 🆂 [P3] Tests E2E del aviso de sobrecarga y de la vista de carga.
- [ ] T025 🆂 [P3] `src/features/workload/`: cuadrícula por semanas con escala de colores y texto alternativo, y diálogo de aviso al guardar un examen.
- [ ] T036 [P] 🆂 [P3][P8] Tests E2E de la etiqueta "Día cargado", de los días no lectivos con su nombre y del aviso `NON_LECTIVE_DAY`.
- [ ] T037 🆂 [P3][P8] Pintar los festivos y vacaciones en el calendario y en la vista de carga, y gestionar los avisos de límite y de día no lectivo con un diálogo "Elegir otra fecha" o "Guardar igualmente".

## Fase 6: P5 y P6, notas

- [ ] T026 [P] 🆂 [P5] Tests E2E de notas personales con rango de días.
- [ ] T027 [P] 🆂 [P6] Tests E2E de notas del grupo y de su visibilidad.
- [ ] T028 🆂 [P5][P6] Formularios y representación diferenciada de nota personal y nota del grupo en el calendario y en la vista de carga.

## Fase 7: Preferencias y cierre

- [x] T029 🆂 `src/features/settings/`: idioma y enlace iCal (crear, copiar, revocar).
- [ ] T030 🅾 Auditoría de accesibilidad completa (WCAG 2.1 AA) con axe y revisión manual con lector de pantalla y teclado.
- [ ] T031 🆂 Rendimiento: carga en menos de 2 s en 4G y Lighthouse de 90 o más.
- [ ] T032 [P] 🅷 Revisión de las traducciones al valenciano y al inglés.
- [ ] T033 [P] 🅷 README y `CHANGELOG`.

## Dependencias

- Fase 1 bloquea todo. Fase 2 bloquea las fases 3 a 7.
- Las fases del frontend siguen a las del backend; entre ambos, el contrato `openapi.json` es el único punto de acuerdo.
- T034 a T037 se hacen en las fases 3 y 5 y dependen de las tareas T041 a T044 del backend.
- Tareas que requieren al usuario: T004, T008, T018.
