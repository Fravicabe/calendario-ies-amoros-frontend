# Plan de implementación: calendario compartido por curso (frontend)

**Rama**: `001-calendario-por-curso` | **Fecha**: 2026-12-05 | **Especificación**: [spec.md](spec.md)
**Plan del backend** (arquitectura general, seguridad, modelo de datos y contrato de la API): [calendario-ies-amoros-backend · plan.md](https://github.com/Fravicabe/calendario-ies-amoros-backend/blob/001-calendario-por-curso/specs/001-calendario-por-curso/plan.md)

## Resumen

Aplicación de una sola página en React 19 con Vite y TypeScript estricto, desplegada como sitio estático en Vercel. Reenvía `/api/*` al backend para que web y API compartan dominio. Es mobile-first, cumple WCAG 2.1 AA y está traducida a castellano, valenciano e inglés. El panel de administración sigue reglas de diseño propias para personas poco habituadas a la tecnología.

## Contexto técnico

**Lenguaje/versión**: TypeScript en modo `strict`, Node.js 24 LTS para construir.
**Dependencias principales**:

| Necesidad | Elección | Motivo |
| --- | --- | --- |
| Interfaz | React 19 y Vite 8 | Estándar actual, arranque rápido y build pequeño. |
| Rutas | React Router 8 | Rutas por rol y carga de datos por ruta. |
| Datos del servidor | TanStack Query 5 | Caché, reintentos y actualización tras crear o editar una entrada. |
| Calendario | FullCalendar 7 (paquetes estándar, licencia MIT) | Vistas de mes, semana y lista ya resueltas. Su accesibilidad se comprueba con axe y lector de pantalla en la fase 4; si no llega a AA, la vista de lista propia sirve como alternativa accesible. |
| Formularios | React Hook Form y Zod | Validación en el cliente con los mismos límites que la API. |
| Traducciones | i18next y react-i18next | Castellano (`es`), valenciano (`ca-valencia`) e inglés (`en`); ningún texto escrito en el código. |
| Tipos de la API | `openapi-typescript` | Genera los tipos desde el `openapi.json` del backend; si el contrato cambia, el build falla. |

**Tests**: Vitest y Testing Library para componentes; MSW para simular la API; Playwright para flujos completos; `@axe-core/playwright` para accesibilidad.
**Plataforma**: navegadores actuales de móvil y escritorio (Safari iOS, Chrome Android, Chrome, Firefox, Edge).
**Objetivos de rendimiento**: carga en menos de 2 s en 4G (criterio de éxito de la especificación); JavaScript inicial por debajo de 200 KB comprimido; Lighthouse de rendimiento y accesibilidad de 90 o más.
**Restricciones**: sin datos sensibles en `localStorage`; la sesión vive solo en la cookie `HttpOnly` que gestiona el backend.

## Comprobación de la constitución

| Principio | Cómo lo cumple este plan | Estado |
| --- | --- | --- |
| I. Seguridad | CSP estricta (`script-src 'self'`), HSTS, `frame-ancestors 'none'` y `Referrer-Policy` en `vercel.json`; sin `dangerouslySetInnerHTML`; token CSRF en cada petición que modifica datos; sin tokens en el almacenamiento del navegador. | Cumple |
| II. Privacidad | No hay analítica de terceros. Datos inventados en tests y capturas. | Cumple |
| III. Tests y CI | Tests de componentes y E2E por historia; cobertura mínima del 80 %; CI obligatorio en `main`. | Cumple |
| IV. Calidad | TypeScript estricto, ESLint (con reglas de accesibilidad de `jsx-a11y`), Prettier y Conventional Commits. | Cumple |
| V. Accesibilidad | WCAG 2.1 AA comprobado con axe en cada E2E; navegación completa por teclado; cada tipo de entrada se distingue por icono y texto, no solo por color. | Cumple |
| VI. Coste cero | Sitio estático en Vercel Hobby. | Cumple |
| VII. La especificación manda | Cada escenario de aceptación tiene un test E2E que lo nombra. | Cumple |

## Pantallas

| Pantalla | Quién | Historias |
| --- | --- | --- |
| Iniciar sesión, activar cuenta, cambiar contraseña | Todos | P4 |
| Calendario (mes, semana, lista) con filtros y notas personales | Todos | P1, P5 |
| Crear o editar entrada, con aviso de sobrecarga | Profesorado, delegados | P2, P3, P6 |
| Carga del curso por semanas | Profesorado | P3 |
| Mi curso: alumnos, invitaciones, delegados | Profesorado, tutores | P4, P6 |
| Panel de administración: cursos, asignaturas, profesores, límites | Administración | P7 |
| Preferencias: idioma, enlace iCal | Todos | RF-06, RF-07 |
| Calendario escolar: revisar festivos, vacaciones y días de libre disposición | Administración | P8, RF-08 |

## Festivos y carga por día

- Los días no lectivos se pintan con su nombre escrito ("Inmaculada Concepción", "Vacaciones de Navidad") y un fondo distinto, nunca solo con color.
- Un día con 2 exámenes, o con 3 elementos entre exámenes y entregas, lleva la etiqueta "Día cargado".
- Al guardar un examen o una entrega, la interfaz gestiona los avisos `WORKLOAD_LIMIT_EXCEEDED` y `NON_LECTIVE_DAY` con un diálogo que ofrece "Elegir otra fecha" o "Guardar igualmente".

## Panel de administración para personas no técnicas (P7)

- Una tarea por pantalla, con un título que dice qué se hace ("Añadir un curso").
- Botones de al menos 48 × 48 px, texto de 18 px como mínimo y etiquetas siempre visibles, nunca solo iconos.
- Asistentes paso a paso para tareas largas, con un indicador "Paso 2 de 3".
- Confirmación en lenguaje llano antes de cambios importantes y botón "Deshacer" visible durante 10 segundos después.
- Se probará con al menos una persona de jefatura antes de cerrar la fase.

## Identidad visual

Inspirada en la web oficial del [IES Hermanos Amorós](https://portal.edu.gva.es/ieshermanosamoros/) (colores, tipografía y tono). En la fase de arranque se extraen sus colores a variables CSS y se comprueba que todos los pares de texto y fondo cumplen un contraste de 4,5:1. No se usa el logotipo del centro sin permiso.

La web del centro no tiene modo oscuro, pero la aplicación sí (T038): sigue la preferencia del dispositivo (`prefers-color-scheme`) y se puede fijar en Preferencias (Automático, Claro u Oscuro; se guarda en `localStorage`). Los colores oscuros redefinen las mismas variables CSS y pasan la misma comprobación de contraste. Para que no haya destello claro al cargar, `public/theme.js` fija el tema antes de pintar; es un archivo aparte porque la CSP no permite scripts en línea.

## Estructura del proyecto

```text
src/
├── main.tsx
├── app/                 # rutas, proveedores, protección por rol
├── api/                 # cliente fetch con CSRF y tipos generados del OpenAPI
├── features/
│   ├── auth/
│   ├── calendar/
│   ├── entries/
│   ├── workload/
│   ├── course-admin/    # alumnos, invitaciones, delegados
│   ├── admin/           # panel de jefatura
│   └── settings/        # idioma, iCal
├── components/          # botones, diálogos, formularios accesibles
├── i18n/
│   ├── es.json
│   ├── ca-valencia.json
│   └── en.json
└── styles/              # variables CSS de la identidad visual
tests/
├── unit/
├── e2e/                 # Playwright + axe
└── mocks/               # manejadores MSW y datos inventados
vercel.json              # rewrite /api/* y cabeceras de seguridad
```

## Integración continua

- **`ci.yml`** en cada PR: `npm ci`, lint, tipos, tests con cobertura, build con presupuesto de tamaño, E2E con Playwright y axe contra la API simulada con MSW, y `npm audit --audit-level=high`.
- **E2E completo** (manual y nocturno): levanta el backend de la rama `main` con MongoDB en memoria y ejecuta los flujos principales contra la API real.
- **Contrato**: el CI descarga el `openapi.json` de la última versión del backend y regenera los tipos; si no compila, el PR no se fusiona.
- **CodeQL**, **Dependency Review**, **Dependabot** y ruleset de `main` igual que en el backend.

## Fases de implementación

Siguen las del backend: cada fase del frontend empieza cuando la API correspondiente está fusionada en `main`.

1. Arranque: proyecto, CI, cabeceras de seguridad, i18n y estilos base.
2. Inicio de sesión y activación de cuenta.
3. Panel de administración y gestión de alumnos del curso.
4. Calendario y creación de entradas.
5. Vista de carga y aviso de sobrecarga.
6. Notas personales y del grupo.
7. Preferencias, iCal, auditoría de accesibilidad y rendimiento.
