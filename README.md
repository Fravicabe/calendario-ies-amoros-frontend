# Calendario IES Hermanos Amorós · Frontend

Aplicación web React del calendario interactivo por curso y de Legado (préstamo solidario de material) del IES Hermanos Amorós.

> Estado: arranque del proyecto (fase 1 de las tareas de la especificación 001).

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
```

### Contrato de la API

El backend es la fuente de verdad de la API. Su contrato está copiado en `openapi.json` y de él salen los tipos de `src/api/schema.d.ts`, que usa el cliente de `src/api/client.ts`. Si el backend cambia la API:

```bash
npm run api:sync   # regenera openapi.json desde ../calendario-ies-amoros-backend y los tipos
```

El CI comprueba que los tipos están al día y que el frontend compila contra el contrato de la rama `main` del backend.

Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/) (lo comprueba commitlint) y antes de cada commit se ejecutan lint, tipos y formato.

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
- [002 · Legado](specs/002-legado/spec.md) (pendiente de validar con el profesorado)

## Licencia

Código visible públicamente, pero **todos los derechos reservados**. No se permite copiarlo, reutilizarlo ni desplegarlo sin permiso. Consulta [LICENSE](LICENSE).
