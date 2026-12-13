<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Escribe un agente funcional línea a línea en el navegador — curso práctico e interactivo de agentes para desarrolladores de TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-3_cursos_%2F_105_lecciones-1a4be0" alt="3 cursos / 105 lecciones" />
  <img src="https://img.shields.io/badge/i18n-6_Languages-5a4be0" alt="6 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <strong>Español</strong>
</p>

<p>
  <a href="#resumen-de-cursos">Resumen de cursos</a> ·
  <a href="#vista-previa">Vista previa</a> ·
  <a href="#características-principales">Características principales</a> ·
  <a href="#soporte-multilingüe">Soporte multilingüe</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#comandos-frecuentes">Comandos frecuentes</a> ·
  <a href="#estructura-del-proyecto">Estructura del proyecto</a> ·
  <a href="#documentación-y-registros-de-decisiones">Documentación y registros de decisiones</a>
</p>

<br />

<img src="docs/images/es/home.jpg" alt="Página de inicio de Agent Lab: presentación de cursos y vista previa del espacio de trabajo" width="840" />

</div>

---

## Qué es

**Agent Lab** es un curso interactivo de desarrollo de agentes que se ejecuta íntegramente en el navegador. Cada lección consiste en un ejercicio de TypeScript de un solo archivo (15–40 líneas) centrado en un problema concreto, con un ritmo fijo de tres pasos:

1. **Ejecuta el código inicial**: empieza ejecutando un código que corre pero devuelve un resultado incorrecto, para observar el problema directamente.
2. **Escribe sobre el código guía**: las líneas por escribir aparecen en gris; al acertar recuperan el color y los errores se marcan en rojo. Puedes pulsar `Tab` para completar una línea u ocultar la guía en gris para escribir por tu cuenta.
3. **Envía para validar e inspecciona la traza**: la plataforma llama a tu función exportada con distintas entradas y comprueba el comportamiento caso por caso (sin comparar el estilo del código). Cada ejecución registra turno por turno el `input` completo enviado al modelo, el `output` devuelto, las llamadas a herramientas, los cambios en archivos y los registros de sesión.

> **Límites entre el modelo simulado y las llamadas reales**  
> Las lecciones principales usan por defecto un **modelo simulado** determinista con el mismo esquema de petición y respuesta que la OpenAI Responses API: no hace falta API Key y una misma entrada siempre produce la misma respuesta para que las comprobaciones sean fiables. El modelo simulado solo sigue las reglas del curso y no refleja la capacidad de un modelo real. Si activas «Modelo real» en la barra superior de la lección e introduces una URL base, nombre de modelo y API Key, «Ejecutar» enviará peticiones directamente desde tu navegador a OpenAI, DeepSeek u otro servicio compatible con la Responses API; las comprobaciones de «Enviar» siempre utilizan el modelo simulado.

---

## Resumen de cursos

El sitio incluye actualmente **3 cursos independientes con un total de 105 lecciones** (5–10 minutos cada una, ejecutadas directamente en el sandbox QuickJS del navegador):

| Curso | ID del curso | Obligatorias | Optativas | Resultado principal y entorno de práctica |
| --- | --- | --- | --- | --- |
| **Construye un agente desde cero** | `build-agent` | 9 cap. · 39 lecciones | 8 lecciones (E1–E8) | Desde una única llamada al modelo hasta herramientas, bucles, contexto, salida estructurada, reintentos, límites de seguridad y evaluación; al aprobar la lección final 8.1 puedes descargar `my-mini-agent.zip` (~150 líneas) y ejecutarlo en local con Bun / Node.js 24 |
| **Construye un coding agent desde cero** | `coding-agent` | 8 cap. · 28 lecciones | 3 lecciones (E1–E3) | Inspirado en el proyecto open source `pi` (MIT), ejecuta `npm test` de verdad en el proyecto virtual en memoria `shop`, implementa `read`/`write`/`edit`/`bash`, system prompt, `AGENTS.md`, compactación, hooks de seguridad y árbol de sesiones JSONL hasta ensamblar `mini pi` |
| **Construye un Agent Harness desde cero** | `agent-harness` | 8 cap. · 23 lecciones | 4 lecciones (E1–E4) | Construye la capa de control alrededor de un coding agent con 5 puntos de evento sobre el proyecto multimódulo en memoria `billing`: pipeline de extensiones, compuertas de tests al parar, Plan Mode, Skills, prefijos estables, subagentes en paralelo y fusión a tres vías con Overlay Worktree y revisión hasta ensamblar `mini-harness` |

<details>
<summary>Desplegar el temario completo por capítulos de los tres cursos</summary>

### 1. Construye un agente desde cero (`build-agent`)

| Cap. | Tema | Objetivo | Lecciones |
| :-: | --- | --- | :-: |
| 0 | El modelo es una función | Saber llamar al modelo y entender qué es lo que ve | 4 |
| 1 | Hacer que el modelo pida herramientas | El modelo solicita herramientas, el programa las ejecuta y devuelve el resultado | 6 |
| 2 | El bucle del agente | Meter el ida y vuelta en un bucle acotado y observable | 6 |
| 3 | Contexto | Estimar longitud, recorte por ventana deslizante y compactación por resumen cuando crece la conversación | 5 |
| 4 | Salida estructurada | JSON Schema, validación con Zod, reparación ante fallos y aritmética en código | 4 |
| 5 | Errores y reintentos | Clasificación de errores, retroceso exponencial, idempotencia y bucles resilientes | 4 |
| 6 | Límites de seguridad | Lista blanca de herramientas, confirmación de acciones peligrosas, defensa contra inyección de prompts y mínimo privilegio | 5 |
| 7 | Evaluación | Casos de evaluación de comportamiento, inspección de trazas, LLM Judge y regresión de prompts | 4 |
| 8 | Proyecto final | Solo requisitos y comprobaciones: añadir herramientas propias al agente mínimo y exportar el paquete local | 1 |
| E | Optativas (E1–E8) | Streaming, cliente y servidor MCP, Plan-and-Execute, Sub-Agent, checkpoints, memoria entre sesiones y comparativa con LangGraph / Agents SDK | 8 |

### 2. Construye un coding agent desde cero (`coding-agent`)

| Cap. | Tema | Objetivo | Lecciones |
| :-: | --- | --- | :-: |
| 0 | Del chat al coding agent | Entregar archivos al modelo, dejar que pida más bajo demanda y repetir en bucle hasta terminar | 3 |
| 1 | Leer: inspeccionar el proyecto | Implementar herramientas de solo lectura `ls`, `read` (lectura por rangos), `grep` y un asistente de solo lectura | 4 |
| 2 | Editar: write y edit | Crear archivos nuevos, reemplazo exacto, comprobación de unicidad y múltiples cambios atómicos | 5 |
| 3 | Ejecutar: bash y tests | Ejecutar comandos devolviendo salida y código de salida, truncado final, cancelación por timeout y reparación de tests | 4 |
| 4 | Prompts y contexto | Generar el system prompt a partir de las definiciones de herramientas, buscar `AGENTS.md` hacia arriba y compactar con resúmenes | 4 |
| 5 | Hooks y control | Hooks previos a herramientas, confirmación de comandos peligrosos, rutas protegidas e intervención del usuario en ejecución | 4 |
| 6 | Sesiones | Sesiones JSONL persistentes, recuperación tras desconexiones y cambio de ramas en el árbol de sesiones | 3 |
| 7 | Proyecto final | Solo requisitos y comprobaciones: ensamblar `mini pi` para arreglar todo el proyecto `shop` | 1 |
| E | Optativas (E1–E3) | Eventos de progreso del bucle, diffs solo para humanos y política de confirmación en modo sin interfaz | 3 |

### 3. Construye un Agent Harness desde cero (`agent-harness`)

| Cap. | Tema | Objetivo | Lecciones |
| :-: | --- | --- | :-: |
| 0 | Esqueleto del Harness | Encadenar varios hooks en un pipeline y añadir el estado dinámico al final de cada petición | 2 |
| 1 | Feedback, parada y rollback | Ejecutar tests por módulo tras editar, exigir toda la suite antes de parar, revertir con instantáneas y cortar bucles repetidos | 4 |
| 2 | Modos y listas de tareas | Implementar Plan Mode de solo lectura sin cambiar las herramientas, pedir aprobación antes de editar y seguir planes de varios pasos | 4 |
| 3 | Skills | Dejar solo el índice de frontmatter en el system prompt y cargar cuerpo y referencias bajo demanda | 2 |
| 4 | Presupuesto de contexto y prefijo estable | Medir los bytes de prefijo compartido entre turnos, volcar salidas grandes a `/tmp`, podar por lotes y restaurar el estado tras compactar | 4 |
| 5 | Subagentes | Delegar exploración en contextos independientes, limitar herramientas y profundidad por rol y propagar la cancelación | 3 |
| 6 | Aislamiento, fusión y revisión | Dar overlays copy-on-write a subagentes en paralelo, aplicar fusión a tres vías por archivo y añadir un bucle de revisión independiente | 3 |
| 7 | Proyecto final | Solo requisitos y comprobaciones: ensamblar `mini-harness` y añadir una política propia | 1 |
| E | Optativas (E1–E4) | Tabla de permisos, Tool Search, evaluación de bucle base frente a harness y presupuesto compartido entre subagentes | 4 |

</details>

---

## Vista previa

| Revisa cada comprobación tras enviar | Despliega la traza de ejecución de cada corrida |
| --- | --- |
| <img src="docs/images/es/lesson-checks.jpg" alt="Página de lección: envío tras completar el código guía con las 4 comprobaciones aprobadas" /> | <img src="docs/images/es/lesson-trace.jpg" alt="Panel de traza de la lección: peticiones al modelo, llamada a la herramienta get_weather y resultado" /> |

<img src="docs/images/es/coding-agent.jpg" alt="Página del curso Construye un coding agent desde cero: mini pi corrigiendo los tests fallidos del proyecto shop" width="840" />

---

## Características principales

- **Sandbox QuickJS WASM en el navegador**: elimina los tipos de TypeScript con `ts-blank-space` en un Web Worker y ejecuta el código en un sandbox `quickjs-emscripten`, con interrupción de bucles infinitos, protección por timeout, streaming, traza en tiempo real y diálogos interactivos de `confirm()`.
- **Paneles de observabilidad de extremo a extremo**: el espacio de trabajo integra siete paneles: «Salida», «Traza (con ejecuciones anidadas de subagentes y bytes de prefijo compartido)», «Comprobaciones», «Harness (`harness.state` y estadísticas de prefijo según la lección)», «Archivo de sesión (árbol JSONL)», «Proyecto (árbol de directorios y diff línea a línea)» y «Proporcionado (código fuente de las funciones auxiliares)».
- **Alineado con la OpenAI Responses API**: en las lecciones escribes directamente `client.responses.create(...)`, `input`, `function_call` y `function_call_output`, de modo que el código se puede llevar al SDK oficial sin reescribirlo. Al configurar un modelo real, las peticiones salen directamente del navegador hacia el servicio destino sin pasar por nuestro servidor (véase [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Paquete final descargable y ejecutable en local**: al superar la lección final 8.1 de `build-agent`, puedes descargar `my-mini-agent.zip` (con `mini-agent.ts`, `runtime.ts`, `checks.ts` y `README.md`) en un clic y ejecutarlo localmente con `bun` o `node` (Node.js 24+).
- **Almacenamiento 100 % local y sin registro**: tu progreso, borradores de código, ancho de paneles y estado de pistas se guardan en el `localStorage` del navegador y nunca se suben a ningún servidor.
- **Soporte multilingüe nativo**: basado en [`next-intl`](https://next-intl.dev) (MIT) y `proxy.ts` de Next.js 16, cubre la interfaz del sitio, las 105 lecciones y el runtime simulado del sandbox en 6 idiomas, con negociación automática de idioma, persistencia de selección manual y metadatos `hreflang`.

---

## Soporte multilingüe

El proyecto admite **6 idiomas** y **sigue automáticamente el idioma del navegador del usuario** por defecto (`src/proxy.ts` analiza `Accept-Language` y redirige a `/<locale>`, con `en` como idioma de respaldo si no está en la lista). La preferencia solo se guarda en la cookie `agent-lab-locale` cuando el usuario cambia manualmente de idioma en el selector; abrir directamente un enlace compartido en otro idioma no sobrescribe el idioma predeterminado del navegador.

| Código | Idioma (nombre nativo) | Ejemplo de ruta |
| --- | --- | --- |
| `zh-CN` | 简体中文 | `/zh-CN` |
| `zh-TW` | 繁體中文 | `/zh-TW` |
| `en` | English (respaldo) | `/en` |
| `ja` | 日本語 | `/ja` |
| `ko` | 한국어 | `/ko` |
| `es` | Español | `/es` |

---

## Inicio rápido

### Requisitos

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (véase `packageManager` en [`package.json`](package.json))

### Instalación y arranque

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Una vez iniciado, abre [http://localhost:4000](http://localhost:4000) (redirige automáticamente a `/<locale>` según el idioma del navegador).

> Tanto `pnpm dev` como `pnpm build` ejecutan antes `pnpm prepare:runtime` de forma automática para empaquetar el Web Worker, QuickJS WASM y el runtime de Zod del sandbox en `public/runtime/` y `src/lib/lessons/generated/`.

### Rutas

| Ruta | Descripción |
| --- | --- |
| `/[locale]` | Página de inicio (método de aprendizaje, vistas previas interactivas y acceso a todos los cursos) |
| `/[locale]/courses/[courseId]` | Página de presentación y temario completo del curso (`build-agent` / `coding-agent` / `agent-harness`) |
| `/[locale]/learn/[courseId]` | Catálogo del curso (lista de capítulos y progreso local de lecciones aprobadas) |
| `/[locale]/learn/[courseId]/[lessonId]` | Espacio de trabajo de la lección (enunciado, editor, Ejecutar/Enviar y paneles de inspección) |

Las rutas antiguas (como `/learn/<lessonId>`, `/lessons` o `/curriculum`) conservan redirecciones que dirigen automáticamente a las nuevas URL añadiendo el prefijo de idioma.

---

## Comandos frecuentes

| Comando | Propósito |
| --- | --- |
| `pnpm dev` | Prepara el runtime del sandbox e inicia el servidor de desarrollo en el puerto `4000` |
| `pnpm build` | Prepara el runtime del sandbox y genera el build de producción (incluido el prerrenderizado estático de 6 idiomas) |
| `pnpm start` | Inicia el servidor de producción |
| `pnpm test` | Ejecuta la batería completa de pruebas (sandbox de las 105 lecciones, shell simulada, trazas, sesiones, puente de modelo real, paquete exportado y validación i18n de 6 idiomas) |
| `pnpm lint` | Ejecuta el análisis estático con ESLint |
| `pnpm typecheck` | Genera los tipos de rutas de Next.js y ejecuta comprobación estricta de TypeScript |
| `pnpm format:lessons` | Formatea con Prettier el código inicial y las soluciones de referencia de todas las lecciones |
| `pnpm prepare:runtime` | Vuelve a empaquetar por separado QuickJS WASM y el runtime del Worker |

Ejecutar pruebas específicas bajo demanda:

```sh
# Verificar solo todas las lecciones del curso coding-agent o agent-harness
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts
COURSE=agent-harness pnpm exec tsx --test tests/lessons.test.ts

# Verificar solo los diccionarios, estructura de traducciones y negociación de rutas de los 6 idiomas
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Stack tecnológico

| Categoría | Tecnología |
| --- | --- |
| Framework y enrutamiento | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internacionalización | `next-intl` v4 (rutas en 6 idiomas, carga bajo demanda de diccionarios) |
| Estilos y componentes | Tailwind CSS v4 (`@tailwindcss/turbopack`), componentes Base UI + shadcn, iconos Lucide, `react-resizable-panels` |
| Sandbox y ejecución | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Pruebas y compilación | Ejecutor de tests nativo de Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Estructura del proyecto

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (negociación de idioma con next-intl y redirecciones antiguas)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Inicio y presentación de cursos (root layout independiente)
│   │   │   └── (app)/                # Catálogo y espacio de trabajo (root layout Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Página 404 global de respaldo
│   │   └── globals.css               # Variables semánticas de diseño y tema claro/oscuro
│   ├── components/
│   │   ├── ui/                       # Componentes base de Base UI / shadcn
│   │   ├── site/                     # Navegación del sitio, tarjetas de vista previa y selector de idioma
│   │   └── lessons/                  # Espacio de trabajo, editor, paneles de traza/Harness/proyecto/sesión y ajuste de modelo real
│   ├── i18n/
│   │   ├── config.ts                 # Metadatos de los 6 idiomas
│   │   ├── routing.ts                # Configuración de rutas de next-intl, negociación y generación de hreflang
│   │   ├── request.ts                # Configuración de peticiones en servidor para next-intl
│   │   ├── messages/<locale>.json    # Diccionarios de interfaz y sitio para los 6 idiomas
│   │   ├── lessons/<locale>.json     # Capas de traducción de cursos/capítulos/lecciones para 5 idiomas destino
│   │   └── runtime/<locale>.json     # Packs de runtime simulado y literales de código para 5 idiomas destino
│   └── lib/
│       ├── courses.ts                # Registro de cursos del sitio
│       └── lessons/
│           ├── catalog.ts            # Punto de entrada principal de los datos de lecciones
│           ├── chapters/             # Capítulos 0–8 y optativas E1–E8 de «Construye un agente desde cero»
│           ├── coding/               # Capítulos completos y runtime del proyecto virtual shop de «Construye un coding agent desde cero»
│           ├── harness/              # Capítulos completos, proyecto virtual billing y runtime de «Construye un Agent Harness desde cero»
│           ├── shared-coding-runtime.ts # FS virtual, shell simulada y ejecutor de tests compartidos entre coding-agent y agent-harness
│           ├── export/               # Generador del paquete ZIP final (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Runtime compartido del sandbox y modelo simulado determinista
│           ├── real-model.ts         # Puente directo desde navegador a modelos reales y parser SSE
│           └── runner.ts / worker.ts # Sandbox QuickJS WASM y comunicación con Web Worker
├── scripts/
│   ├── prepare-runtime.mjs           # Empaqueta el Worker, QuickJS WASM y Zod para el sandbox
│   └── format-lessons.mjs            # Formateo por lotes del código de las lecciones
├── tests/                            # Pruebas de lecciones, sandbox, trazas, sesiones, modelo real, exportación e i18n
└── docs/                             # Capturas, guías de flujo para agentes y registros de decisiones de arquitectura (ADR)
```

---

## Contribuir y añadir cursos

- **Modificar o añadir lecciones**:
  1. El contenido de los cursos se encuentra en [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`), [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`) y [`src/lib/lessons/harness/`](src/lib/lessons/harness) (`agent-harness`), registrado en [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) y [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Tras modificar el código inicial o los ejercicios, ejecuta `pnpm format:lessons` para mantener un formato uniforme.
  3. Actualiza en sincronía `src/i18n/lessons/<locale>.json` (o `src/i18n/messages/<locale>.json` para textos de la interfaz).
- **Verificación antes de enviar**: asegúrate de que `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm build` pasen sin errores.
- **Convenciones**: consulta la guía de contribución en [`CONTRIBUTING.md`](CONTRIBUTING.md), notas de seguridad en [`SECURITY.md`](SECURITY.md), terminología en [`GLOSSARY.md`](GLOSSARY.md) y normas de ingeniería y contenido en [`AGENTS.md`](AGENTS.md).

---

## Licencia

Este proyecto se distribuye bajo la licencia [MIT License](LICENSE). Los avisos de derechos de autor de componentes y recursos open source de terceros figuran en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Documentación y registros de decisiones

- **Producto y diseño**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Registros de decisiones de arquitectura (ADR)**:
  - [ADR 0001: Práctica de curso en local](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Práctica de curso en el navegador](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Credenciales temporales de modelo y conexión directa desde navegador](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Decisiones del modelo y validación en código](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Puntos de control duraderos de tareas](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Lecciones interactivas de un solo archivo](docs/adr/0010-single-file-type-along-lessons.md)
  - [ADR 0011: `transformContext` del Harness no sobrescribe el `input` persistente](docs/adr/0011-harness-transform-context-non-mutating.md)
