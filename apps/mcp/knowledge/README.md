# Knowledge

Base de conocimiento interno de SAI. Cada entrada es un archivo Markdown con
frontmatter YAML. El servidor MCP lee esta carpeta en tiempo de build y publica
las entradas como herramientas de consulta.

## Estructura

```text
knowledge/
├── _templates/entry.md
├── _templates/hardware.md
├── hardware/       equipos, modelos y periféricos
├── software/       sistemas operativos, aplicaciones y licencias
├── network/        red, wifi, switches, VLANs, proxies y VPN
├── service/        servicios internos, servidores y SaaS
├── procedure/      guías paso a paso e incidencias recurrentes
├── school/         centros, aulas y particularidades
├── glossary/       siglas y términos
├── policy/         normativa, seguridad y buenas prácticas
└── projects/       proyectos internos (type: project)
```

La carpeta de primer nivel debe coincidir con el campo `type`, salvo `projects/`,
que se corresponde con `project`.

## Crear una entrada

1. Copia `_templates/entry.md` (o `_templates/hardware.md` si es un equipo) a la carpeta correspondiente.
2. Renombra el archivo con el `id` en kebab-case: `orj3.md`, `orp9.md`.
3. Rellena el frontmatter y el cuerpo.
4. Ejecuta la validación y consulta local:

```bash
bun run --filter @inelcom/mcp knowledge:check
bun run --filter @inelcom/mcp knowledge:query "ORJ3"
```

## Frontmatter

Campos obligatorios:

| Campo | Descripción |
| --- | --- |
| `id` | Identificador único en kebab-case. Debe coincidir con el nombre del archivo. |
| `title` | Nombre visible de la entrada. |
| `type` | `hardware`, `software`, `network`, `service`, `procedure`, `school`, `glossary`, `policy` o `project`. |
| `summary` | Una o dos frases. Se usa como resumen en los resultados de búsqueda. |
| `updated` | Fecha ISO de la última revisión de contenido (`YYYY-MM-DD`). |
| `owner` | Equipo o persona responsable. |

Campos opcionales:

| Campo | Descripción |
| --- | --- |
| `status` | `draft`, `active` o `deprecated`. Los borradores no se publican. |
| `aliases` | Códigos de ticketing, nombres antiguos, errores frecuentes y variantes. |
| `tags` | Etiquetas en kebab-case para filtrar. |
| `review_by` | Fecha ISO de la próxima revisión. |
| `related` | IDs de entradas relacionadas. Se validan. |
| `references` | Fuentes externas con `title` y `url`. |
| `superseded_by` | ID de la entrada que sustituye a una entrada obsoleta. |
| `family` | Familia de hardware o proyecto, por ejemplo `ORJ`. |
| `form_factor` | `desktop`, `laptop`, `server`, `switch` u `other`. |
| `vendor` | Fabricante, por ejemplo `Dell` o `Huawei`. |

## Reglas de escritura

- Una entrada por concepto. Divide los procedimientos largos.
- Escribe el `summary` como si fuera la respuesta corta: concreto y sin relleno.
- Añade a `aliases` todos los códigos y errores de escritura habituales.
- Enlaza entradas con `[[otro-id]]` o con el campo `related`.
- No guardes contraseñas, tokens, claves privadas ni datos personales.
- Todas las entradas publicadas son internas; no existe un nivel `restricted`.
- El cuerpo principal va en español. Añade alias en valenciano o inglés si ayuda.
- Actualiza `updated` cuando cambie el contenido.
- Si una entrada deja de ser válida, marca `status: deprecated` y usa
  `superseded_by`.

## Ejemplo mínimo

```markdown
---
id: orj3
title: ORJ3
type: hardware
status: active
summary: Código interno para el equipo de sobremesa Dell usado en las aulas.
aliases:
  - ORJ3
  - Dell ORJ3
tags:
  - hardware
  - dell
  - aula
updated: 2026-11-10
review_by: 2027-06-30
owner: SAI
family: ORJ
form_factor: desktop
vendor: Dell
related:
  - lliurex
---

# ORJ3

Contenido en Markdown.
```
