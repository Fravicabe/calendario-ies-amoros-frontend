# Plan de implementación: Legado (frontend)

**Rama**: `002-legado` | **Fecha**: 2026-12-08 | **Especificación**: [spec.md](spec.md)
**Plan del backend** (modelo de datos, contrato y seguridad): [calendario-ies-amoros-backend · specs/002-legado/plan.md](https://github.com/Fravicabe/calendario-ies-amoros-backend/blob/main/specs/002-legado/plan.md)

## Resumen

Nueva sección `src/features/legacy`, cargada de forma diferida (no cuenta en los 200 KB iniciales), con las mismas reglas que el resto: todo texto por `t()` en los 3 idiomas, WCAG 2.1 AA comprobado con axe en claro y oscuro, móvil primero y sin dependencias nuevas.

## Pantallas

| Ruta | Quién | Contenido |
| --- | --- | --- |
| `/legado` | Todos | Catálogo de objetos disponibles con buscador y filtros por curso y asignatura; tarjetas con foto, tipo, estado y promoción donante. Ranking de promociones. |
| `/legado/nuevo` | Alumnado | Proponer un objeto: datos, asignatura de sus cursos, fotos (máx. 3) y la casilla «en las fotos no salen personas». |
| `/legado/mis-cosas` | Alumnado | Mis propuestas, mis peticiones con su posición en la cola y mis préstamos con la fecha de devolución. |
| `/legado/:id` | Todos | Detalle con fotos. El alumnado pide o cancela; quien gestiona aprueba, rechaza, corrige, entrega, recoge o retira, y ve la cola y el historial. |
| `/legado/gestion` | Gestión | Pendientes de aprobar, préstamos activos y vencidos, cifras del panel (RF-L04) y búsqueda del historial de un alumno (RF-L03). |
| `/admin/profesorado` | Administración, jefatura | Botón para nombrar o quitar responsables de Legado, como la jefatura. |
| `/admin/limites` | Administración, jefatura | Campo «préstamos activos por alumno». |

En el calendario (L5) aparece un aviso discreto con enlace: «Hay 2 libros de IPE II disponibles en Legado». Desde 30 días antes de la fecha de devolución, o si hay algún préstamo vencido, el alumnado ve un aviso con sus devoluciones pendientes (RF-L05).

## Decisiones

- **Fotos sin dependencias.** El navegador reduce cada foto a 1280 px con `createImageBitmap` y un `canvas`, y la vuelve a codificar en JPEG; eso ya quita los metadatos antes de subirla (el servidor los borra otra vez). La vista previa usa `URL.createObjectURL`, así que la CSP de `vercel.json` añade `blob:` a `img-src`.
- **Textos alternativos.** Cada foto usa el nombre del objeto como `alt` («Foto 1 de Libro de IPE II»).
- **Privacidad en la interfaz.** El alumnado nunca recibe nombres de otros alumnos de la API, así que la interfaz no tiene que ocultarlos; las pantallas de gestión sí los muestran.
- **Navegación.** Pestaña «Legado» en la cabecera para todo el mundo. La gestión es una pestaña dentro de Legado para quien gestiona.

## Comprobación de la constitución

Seguridad (CSP sin `unsafe-inline`, solo se añade `blob:` a imágenes), privacidad (sin nombres de alumnos para el alumnado), tests (unitarios con MSW y axe, E2E de los flujos principales), accesibilidad AA y coste cero: cumple.
