# Calendario IES Hermanos Amorós · Frontend

Aplicación web React del calendario interactivo por curso y de Legado (préstamo solidario de material) del IES Hermanos Amorós.

> Estado: el calendario por curso (especificación 001) está completo salvo lo que necesita correo (recordatorios, avisos de cambio de fecha y recuperar contraseña). Legado (especificación 002) está implementado y pendiente de validar con el profesorado. Mira el [CHANGELOG](CHANGELOG.md).

## Qué incluye

- **Calendario por curso** en vistas de mes, semana y lista: exámenes, entregas, eventos y notas (personales y del grupo), con filtros, búsqueda por título, «próximos 7 días», enlace a Aules/Moodle, marcar entregas como hechas, duplicar a otro curso, arrastrar para cambiar la fecha e imprimir o guardar en PDF.
- **Carga del curso**: semanas con exámenes y entregas acumulados, con avisos de límite y de días no lectivos.
- **Cuentas**: invitación, activación, preferencias (idioma, tema claro/oscuro) y enlace iCal personal.
- **Legado**: el alumnado propone material con fotos (el navegador las reduce), lo pide en préstamo o cesión y sigue sus cosas; quien gestiona recibe, aprueba, entrega y recoge, con cola, límites, plazos y cifras agregadas. Aviso de objetos y devoluciones en el calendario y ranking de promociones (solo las primeras).
- **Mi curso**: el profesorado admite alumnado, nombra delegados y el tutor les deja publicar exámenes y entregas.
- **Administración y jefatura de estudios**: cursos, asignaturas, profesorado, calendario escolar, límites, estadísticas agregadas y administradores, con listas en bloques plegables y buscador.
- **Accesibilidad**: WCAG 2.1 AA (axe en cada prueba, en claro y oscuro), teclado completo y pantallas de 360 px. Idiomas: castellano, valenciano e inglés.

## Puesta en marcha

Necesitas Node.js 24 (`nvm use` lee `.nvmrc`).

```bash
npm ci
npm run dev        # http://localhost:5173, reenvía /api/* al backend en http://localhost:3000
npm run typecheck  # tipos
npm run lint       # ESLint (con reglas de accesibilidad jsx-a11y)
npm run test       # Vitest y Testing Library, con la API simulada por MSW
npm run test:cov   # tests con cobertura (mínimo 80 %)
npm run e2e        # Playwright y axe en Chromium (escritorio y móvil de 360 px)
npm run build      # build de producción en dist/
npm run size       # presupuesto de JavaScript inicial (200 KB comprimido)
```

### Contrato de la API

El backend es la fuente de verdad de la API. Su contrato está copiado en `openapi.json` y de él salen los tipos de `src/api/schema.d.ts`, que usa el cliente de `src/api/client.ts`. Si el backend cambia la API:

```bash
npm run api:sync   # regenera openapi.json desde ../calendario-ies-amoros-backend y los tipos
```

El CI comprueba que los tipos están al día y que el frontend compila contra el contrato de la rama `main` del backend.

Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/) (lo comprueba commitlint) y antes de cada commit se ejecutan lint, tipos y formato.

### Estructura

```text
src/api/           cliente de la API (tipos generados del contrato OpenAPI)
src/app/           rutas, cabecera y menús
src/components/    componentes comunes (botones, diálogos, listas plegables...)
src/features/      una carpeta por funcionalidad: calendar, workload, admin, course...
src/i18n/          textos en es, ca-valencia y en
tests/             unitarias (Vitest + MSW + axe) y E2E (Playwright + axe)
```

Todo texto visible va por `t()` (lo exige el lint) y todo color nuevo necesita valor en el tema claro y en el oscuro.

### Despliegue

El frontend se despliega en Vercel desde `main`. `vercel.json` reenvía `/api/*` al backend, de modo que las cookies son de primera parte, y fija una CSP sin `unsafe-inline`. Los datos de las pruebas son siempre inventados.

## Repositorios

| Repositorio                                                                                   | Contenido                                                            |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [calendario-ies-amoros-backend](https://github.com/Fravicabe/calendario-ies-amoros-backend)   | API Node.js, MongoDB y contrato OpenAPI (fuente de verdad de la API) |
| [calendario-ies-amoros-frontend](https://github.com/Fravicabe/calendario-ies-amoros-frontend) | Aplicación web React                                                 |

## Cómo trabajamos: spec-driven development

Usamos [GitHub Spec Kit](https://github.com/github/spec-kit). Antes de programar se escribe y aprueba un documento por paso:

1. **Constitución** (`.specify/memory/constitution.md`): principios no negociables.
2. **Especificación** (`specs/NNN-nombre/spec.md`): qué hace la aplicación y por qué.
3. **Aclaración**: se resuelven las dudas de la especificación.
4. **Plan técnico** (`specs/NNN-nombre/plan.md`): arquitectura, datos y despliegue.
5. **Tareas** (`specs/NNN-nombre/tasks.md`): el plan en tareas pequeñas, tests primero.
6. **Implementación**: una rama y un PR por tarea, con CI obligatorio.

Con Claude Code, cada paso es una skill: `/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement`.

La constitución y las especificaciones son idénticas en los dos repositorios; un cambio en ellas se hace en ambos con PRs enlazados.

## Especificaciones

- [001 · Calendario compartido por curso](specs/001-calendario-por-curso/spec.md)
- [002 · Legado](specs/002-legado/spec.md) (implementada; pendiente de validar con el profesorado)

## Licencia

Código visible públicamente, pero **todos los derechos reservados**. No se permite copiarlo, reutilizarlo ni desplegarlo sin permiso. Consulta [LICENSE](LICENSE).
