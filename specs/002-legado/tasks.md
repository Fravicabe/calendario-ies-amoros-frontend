---
description: "Tareas del frontend para la especificación 002"
---

# Tareas (frontend): Legado

**Entrada**: [spec.md](spec.md), [plan.md](plan.md) y el contrato del backend.
**Tests**: unitarios con MSW y axe para cada pantalla; E2E de los flujos principales en claro y oscuro.
**Orden**: cada bloque va después del bloque del backend que usa.
**Modelo recomendado**: 🅾 Opus 5.5 alto · 🆂 Sonnet 5.5 medio.

## Bloque 1: catálogo y proponer (L1, L2)

- [x] LF01 🆂 Ruta diferida `/legado`, pestaña en la cabecera y catálogo con buscador y filtros (el ranking pasa a LF07: su ruta llega con el bloque 3 del backend).
- [x] LF02 🅾 Proponer un objeto con fotos reducidas en el navegador; CSP con `blob:` en `img-src`.
- [x] LF03 🆂 Detalle del objeto; aprobar, rechazar, corregir y retirar para quien gestiona; responsables de Legado en Profesorado.

## Bloque 2: pedir, entregar y recoger (L3, L4, RF-L03)

- [x] LF04 🆂 Pedir y cancelar; «Mis cosas» con la posición en la cola y los préstamos.
- [x] LF05 🆂 Cola de espera, entregar (con motivo si se salta el orden) y recoger (bien o deteriorado).
- [x] LF06 🆂 Pantalla de gestión: pendientes, préstamos activos y vencidos, historial de un alumno; límite de préstamos en Límites.

## Bloque 3: calendario y panel (L5, RF-L04, RF-L05, RF-L06)

- [x] LF07 🆂 Aviso de objetos disponibles en el calendario, aviso de devoluciones pendientes y ranking de promociones en el catálogo.
- [x] LF08 🆂 Cifras del panel y E2E de todo el flujo; README y CHANGELOG.

## Registrar objetos entregados en persona

- [x] LF09 🆂 Pestaña «Registrar objeto» para quien gestiona: el formulario de donar con curso, asignatura, donante (alumno del curso o «Sin donante»), ubicación y valor; queda disponible al momento. «Donado al centro» cuando no hay promoción.
- [x] LF10 🆂 Catálogo y pendientes de Gestión en bloques plegables por curso (como Asignaturas), con buscador; un objeto de una asignatura común sale en cada curso y los que no tienen curso, en «Otros».
