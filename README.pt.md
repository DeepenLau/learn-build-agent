<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Escreva um Agent funcional linha por linha no navegador — curso prático e interativo de Agents para desenvolvedores TypeScript**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_cursos_%2F_78_aulas-1a4be0" alt="2 cursos / 78 aulas" />
  <img src="https://img.shields.io/badge/i18n-20_Languages-5a4be0" alt="20 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <strong>Português</strong> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.nl.md">Nederlands</a> ·
  <a href="README.pl.md">Polski</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#visão-geral-dos-cursos">Visão geral dos cursos</a> ·
  <a href="#prévia-da-interface">Prévia da interface</a> ·
  <a href="#principais-recursos">Principais recursos</a> ·
  <a href="#suporte-multilíngue">Suporte multilíngue</a> ·
  <a href="#início-rápido">Início rápido</a> ·
  <a href="#comandos-comuns">Comandos comuns</a> ·
  <a href="#estrutura-do-projeto">Estrutura do projeto</a> ·
  <a href="#documentação-e-registros-de-decisão">Documentação e registros de decisão</a>
</p>

<br />

<img src="docs/images/pt/home.jpg" alt="Página inicial do Agent Lab: apresentação dos cursos e prévia da página de aula" width="840" />

</div>

---

## O que é

**Agent Lab** é um conjunto de cursos interativos de desenvolvimento de Agents que rodam diretamente no navegador. Cada aula é um exercício TypeScript em arquivo único, com 15 a 40 linhas, focado em um problema concreto e estruturado sempre em três passos:

1. **Execute o código inicial**: rode primeiro um código que funciona, mas produz o resultado errado, para ver na prática onde está o problema.
2. **Digite seguindo o código em cinza**: as linhas que você precisa escrever aparecem como texto-guia em cinza — caracteres certos ganham cor e erros ficam em vermelho. Você pode pressionar `Tab` para completar uma linha ou ocultar o texto em cinza para escrever por conta própria.
3. **Envie para verificar e inspecione o rastro de execução**: a plataforma chama a função exportada com várias entradas e valida o comportamento item por item (sem exigir que o código seja idêntico à referência). Cada execução registra, turno a turno, o `input` completo enviado ao modelo, o `output` retornado, chamadas de ferramentas, alterações em arquivos e registros de sessão.

> **Limite entre modelo simulado e chamadas reais**  
> As aulas principais usam por padrão um **modelo simulado** determinístico com a mesma estrutura de requisição e resposta da OpenAI Responses API: dispensa API Key e devolve sempre a mesma resposta para a mesma entrada, garantindo verificações estáveis. Esse simulador segue apenas as regras do curso e não representa as capacidades de um modelo real. Ao ativar «Modelo real» na barra superior da aula e informar a URL do serviço, o nome do modelo e sua chave, o botão «Executar» envia chamadas diretamente do navegador para OpenAI, DeepSeek ou qualquer serviço compatível com a Responses API; já as verificações de «Enviar» continuam usando sempre o modelo simulado.

---

## Visão geral dos cursos

O site conta atualmente com **2 cursos independentes e 78 aulas no total** (5 a 10 minutos cada, executadas diretamente no sandbox QuickJS do navegador):

| Curso | ID do curso | Obrigatórias | Optativas | Entrega principal e ambiente de prática |
| --- | --- | --- | --- | --- |
| **Escreva um Agent do zero** | `build-agent` | 9 cap. · 39 aulas | 8 aulas (E1–E8) | Da primeira chamada até ferramentas, loop, contexto, saída estruturada, retentativas, limites de segurança e avaliação; ao passar na aula final 8.1, você pode baixar `my-mini-agent.zip` (~150 linhas) para rodar localmente com Bun / Node.js 24 |
| **Escreva um coding agent do zero** | `coding-agent` | 8 cap. · 28 aulas | 3 aulas (E1–E3) | Inspirado no projeto open source `pi` (MIT): executa `npm test` de verdade no projeto virtual em memória `shop` para implementar `read`/`write`/`edit`/`bash`, prompt de sistema, `AGENTS.md`, compactação, hooks de segurança e árvore de sessão em JSONL até montar o `mini pi` |

<details>
<summary>Expandir para ver a ementa completa dos dois cursos</summary>

### 1. Escreva um Agent do zero (`build-agent`)

| Cap. | Tema | Objetivo | Aulas |
| :-: | --- | --- | :-: |
| 0 | O modelo é uma função | Saber chamar o modelo e entender o que ele consegue ver | 4 |
| 1 | Fazer o modelo pedir ferramentas | O modelo pede uma ferramenta, o programa executa e devolve o resultado | 6 |
| 2 | Loop do Agent | Colocar o vai e vem em um loop garantindo parada e observabilidade | 6 |
| 3 | Contexto | Estimar tamanho, cortar com janela deslizante e compactar com resumo quando a conversa cresce | 5 |
| 4 | Saída estruturada | JSON Schema, validação com Zod, reparo de falhas e aritmética no código | 4 |
| 5 | Erros e retentativas | Classificação de erros, backoff exponencial, idempotência e loop resiliente | 4 |
| 6 | Limites de segurança | Allowlist de ferramentas, confirmação para ações perigosas, defesa contra prompt injection e privilégio mínimo | 5 |
| 7 | Avaliação | Casos de avaliação comportamental, inspeção de rastro, LLM Judge e regressão de prompts | 4 |
| 8 | Conclusão | Só requisitos e verificações: conectar ferramentas personalizadas ao Agent mínimo e exportar o pacote local | 1 |
| E | Optativas (E1–E8) | Streaming, cliente e servidor MCP, Plan-and-Execute, Sub-Agent, checkpoints, memória entre sessões e comparação com LangGraph / Agents SDK | 8 |

### 2. Escreva um coding agent do zero (`coding-agent`)

| Cap. | Tema | Objetivo | Aulas |
| :-: | --- | --- | :-: |
| 0 | Do chat ao coding agent | Entregar arquivos ao modelo, ler arquivos sob demanda e repetir o loop até concluir | 3 |
| 1 | Ler: entender o projeto | Implementar as ferramentas somente leitura `ls`, `read` (leitura por trechos) e `grep`, além de um assistente somente leitura | 4 |
| 2 | Editar: write e edit | Criar arquivos, fazer substituições exatas, validar unicidade e aplicar múltiplas edições atômicas | 5 |
| 3 | Executar: bash e testes | Rodar comandos e devolver saída/código de saída, truncamento pelo final, cancelamento por timeout e correção de testes | 4 |
| 4 | Prompts e contexto | Gerar o prompt de sistema a partir das ferramentas, buscar `AGENTS.md` subindo diretórios e compactar com resumo | 4 |
| 5 | Hooks e controle | Hooks antes da execução de ferramentas, confirmação de comandos perigosos, caminhos protegidos e intervenção do usuário em tempo real | 4 |
| 6 | Sessões | Persistência de sessões em JSONL, retomada após interrupção e troca de ramificações na árvore de sessão | 3 |
| 7 | Conclusão | Só requisitos e verificações: montar o `mini pi` para consertar todo o projeto `shop` | 1 |
| E | Optativas (E1–E3) | Eventos de progresso do loop, diff apenas para humanos e estratégias de confirmação sem interface | 3 |

</details>

---

## Prévia da interface

| Verificações detalhadas após o envio | Rastro de execução expansível em cada rodada |
| --- | --- |
| <img src="docs/images/pt/lesson-checks.jpg" alt="Página de aula: após preencher o código em cinza e enviar, todas as 4 verificações passam" /> | <img src="docs/images/pt/lesson-trace.jpg" alt="Painel Rastro da aula: requisição ao modelo, chamada da ferramenta get_weather e resultado" /> |

<img src="docs/images/pt/coding-agent.jpg" alt="Página do curso Escreva um coding agent do zero: mini pi corrigindo testes que falham no projeto shop" width="840" />

---

## Principais recursos

- **Sandbox QuickJS WASM no navegador**: remove os tipos TypeScript em um Web Worker usando `ts-blank-space` e executa o código no sandbox `quickjs-emscripten`, com interrupção de loops infinitos, proteção de timeout, streaming, rastro em tempo real e diálogo interativo `confirm()`.
- **Painéis visuais de ponta a ponta**: a área de trabalho inclui seis painéis de observação — «Saída», «Rastro», «Verificações», «Sessão» (árvore JSONL), «Projeto» (árvore de arquivos e diff linha a linha) e «Fornecido» (código-fonte das funções auxiliares).
- **Alinhado à OpenAI Responses API**: você escreve diretamente `client.responses.create(...)`, `input`, `function_call` e `function_call_output`, reaproveitando o mesmo código no SDK oficial. Ao configurar um modelo real, as chamadas saem direto do navegador para o provedor escolhido, sem passar pelo nosso servidor (veja [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Pacote exportável para rodar localmente**: ao concluir a aula final 8.1 de `build-agent`, baixe com um clique o arquivo `my-mini-agent.zip` (com `mini-agent.ts`, `runtime.ts`, `checks.ts` e `README.md`) e execute-o localmente com `bun` ou `node` (Node.js 24+).
- **Sem cadastro, armazenamento 100% local**: progresso de estudo, rascunhos de código, largura dos painéis e estado das dicas ficam salvos apenas no `localStorage` do navegador, sem envio a servidores.
- **Suporte multilíngue nativo**: construído com [`next-intl`](https://next-intl.dev) (MIT) e o `proxy.ts` do Next.js 16, cobre a interface e todas as 78 aulas em 20 idiomas principais, com negociação automática de idioma, persistência de troca manual, metadados `hreflang` e layout RTL para árabe.

---

## Suporte multilíngue

O projeto oferece suporte a **20 idiomas principais** e segue **automaticamente o idioma do navegador** por padrão (`src/proxy.ts` lê o cabeçalho `Accept-Language` e redireciona para `/<locale>`, usando `en` como fallback caso o idioma não esteja entre os 20 abaixo). A preferência só é gravada no cookie `agent-lab-locale` quando o usuário troca manualmente pelo seletor de idiomas; abrir diretamente um link compartilhado em outro idioma não sobrescreve o padrão do navegador.

<details>
<summary>Ver todos os 20 idiomas suportados e seus prefixos de rota</summary>

| Código | Idioma (nome nativo) | Exemplo de rota | Direção |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (fallback) | `/en` | LTR |
| `ja` | 日本語 | `/ja` | LTR |
| `ko` | 한국어 | `/ko` | LTR |
| `es` | Español | `/es` | LTR |
| `fr` | Français | `/fr` | LTR |
| `de` | Deutsch | `/de` | LTR |
| `pt` | Português | `/pt` | LTR |
| `ru` | Русский | `/ru` | LTR |
| `ar` | العربية | `/ar` | **RTL** |
| `hi` | हिन्दी | `/hi` | LTR |
| `it` | Italiano | `/it` | LTR |
| `nl` | Nederlands | `/nl` | LTR |
| `pl` | Polski | `/pl` | LTR |
| `tr` | Türkçe | `/tr` | LTR |
| `vi` | Tiếng Việt | `/vi` | LTR |
| `th` | ไทย | `/th` | LTR |
| `id` | Bahasa Indonesia | `/id` | LTR |
| `uk` | Українська | `/uk` | LTR |

</details>

---

## Início rápido

### Requisitos

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (consulte `packageManager` em [`package.json`](package.json))

### Instalação e execução

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Após iniciar, acesse [http://localhost:4000](http://localhost:4000) (redireciona automaticamente para `/<locale>` conforme o idioma do navegador).

> `pnpm dev` e `pnpm build` executam automaticamente `pnpm prepare:runtime` antes, empacotando o Web Worker, o QuickJS WASM e o runtime do Zod usado no sandbox em `public/runtime/` e `src/lib/lessons/generated/`.

### Rotas principais

| Rota | Descrição |
| --- | --- |
| `/[locale]` | Página inicial (apresentação do método, demonstração interativa e acesso a todos os cursos) |
| `/[locale]/courses/[courseId]` | Página do curso com ementa completa (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Catálogo do curso (lista de capítulos e progresso salvo localmente) |
| `/[locale]/learn/[courseId]/[lessonId]` | Área de trabalho da aula (texto, editor de código, Executar/Enviar e painéis de observação) |

Rotas antigas (como `/learn/<lessonId>`, `/lessons` e `/curriculum`) mantêm redirecionamento automático para os novos endereços com prefixo de idioma.

---

## Comandos comuns

| Comando | Finalidade |
| --- | --- |
| `pnpm dev` | Prepara o runtime do sandbox e inicia o servidor de desenvolvimento na porta `4000` |
| `pnpm build` | Prepara o runtime do sandbox e gera o build de produção (incluindo pré-renderização estática dos 20 idiomas) |
| `pnpm start` | Inicia o servidor de produção |
| `pnpm test` | Executa toda a suíte de testes (validação em sandbox das 78 aulas, shell simulado, rastro, sessões, ponte de modelo real, pacote exportado e validação i18n dos 20 idiomas) |
| `pnpm lint` | Executa a checagem de código com ESLint |
| `pnpm typecheck` | Gera os tipos de rotas do Next.js e roda a verificação estrita do TypeScript |
| `pnpm format:lessons` | Formata com Prettier o código inicial e a implementação de referência de todas as aulas |
| `pnpm prepare:runtime` | Reempacota isoladamente o QuickJS WASM e o runtime do Web Worker |

Executar testes específicos sob demanda:

```sh
# Validar apenas todas as aulas do curso coding-agent
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Validar apenas os dicionários, a estrutura de traduções das aulas e a negociação de rotas nos 20 idiomas
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Stack técnica

| Categoria | Tecnologias |
| --- | --- |
| Framework e roteamento | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internacionalização | `next-intl` v4 (roteamento em 20 idiomas, carregamento sob demanda de dicionários, suporte a RTL) |
| Estilização e componentes | Tailwind CSS v4 (`@tailwindcss/turbopack`), componentes Base UI + shadcn, ícones Lucide, `react-resizable-panels` |
| Sandbox e execução | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Testes e build | Executor de testes nativo do Node.js (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Estrutura do projeto

```text
.
├── src/
│   ├── proxy.ts                      # Proxy do Next.js 16 (negociação de idioma do next-intl e redirecionamentos legados)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Página inicial e páginas de curso (root layout próprio)
│   │   │   └── (app)/                # Catálogo de cursos e área de trabalho da aula (root layout Tailwind + shadcn)
│   │   ├── global-not-found.tsx      # Página 404 global de fallback
│   │   └── globals.css               # Variáveis semânticas de design e temas claro/escuro
│   ├── components/
│   │   ├── ui/                       # Componentes base Base UI / shadcn
│   │   ├── site/                     # Navegação institucional, cards demonstrativos e seletor de idioma
│   │   └── lessons/                  # Área de trabalho, editor, painéis de Rastro/Projeto/Sessão e configurações de modelo real
│   ├── i18n/
│   │   ├── config.ts                 # Metadados dos 20 idiomas e direção de texto
│   │   ├── routing.ts                # Configuração de rotas do next-intl, negociação e geração de hreflang
│   │   ├── request.ts                # Configuração de requisições no servidor do next-intl
│   │   ├── messages/<locale>.json    # Dicionários de interface e site para os 20 idiomas
│   │   └── lessons/<locale>.json     # Camadas de tradução de cursos/capítulos/aulas para os 19 idiomas de destino
│   └── lib/
│       ├── courses.ts                # Registro de cursos do site
│       └── lessons/
│           ├── catalog.ts            # Ponto de entrada central dos dados dos cursos
│           ├── chapters/             # "Escreva um Agent do zero": capítulos 0–8 e optativas E1–E8
│           ├── coding/               # "Escreva um coding agent do zero": todos os capítulos e runtime do projeto virtual
│           ├── export/               # Geração do pacote final para download (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Runtime comum do sandbox e modelo simulado determinístico
│           ├── real-model.ts         # Ponte direta do navegador para modelos reais e parser SSE
│           └── runner.ts / worker.ts # Sandbox QuickJS WASM e comunicação com o Web Worker
├── scripts/
│   ├── prepare-runtime.mjs           # Empacotamento do Worker, QuickJS WASM e Zod do sandbox
│   └── format-lessons.mjs            # Formatação em lote do código das aulas
├── tests/                            # Testes de aulas, sandbox, rastro, sessões, modelo real, exportação e i18n
└── docs/                             # Capturas de tela, guias de fluxo para agentes e registros de decisão (ADR)
```

---

## Contribuir e adicionar cursos

- **Editar ou adicionar aulas**:
  1. O conteúdo dos cursos fica em [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) e [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), com registro em [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) e [`src/lib/courses.ts`](src/lib/courses.ts).
  2. Após alterar o código inicial ou o código dos exercícios, rode `pnpm format:lessons` para manter a formatação consistente.
  3. Atualize em conjunto `src/i18n/lessons/<locale>.json` (ou `src/i18n/messages/<locale>.json` para textos da interface).
- **Validação antes de enviar**: garanta que `pnpm test`, `pnpm lint`, `pnpm typecheck` e `pnpm build` passem sem erros.
- **Convenções**: consulte [`CONTRIBUTING.md`](CONTRIBUTING.md) para o guia de contribuição, [`SECURITY.md`](SECURITY.md) para políticas de segurança, [`GLOSSARY.md`](GLOSSARY.md) para a terminologia oficial e [`AGENTS.md`](AGENTS.md) para padrões de engenharia e conteúdo.

---

## Licença

Este projeto é distribuído sob a [MIT License](LICENSE). Informações de direitos autorais e atribuições de componentes e ativos de terceiros estão listadas em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Documentação e registros de decisão

- **Produto e design**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Registros de Decisão de Arquitetura (ADR)**:
  - [ADR 0001: Prática local dos cursos](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: Prática dos cursos no navegador](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Credenciais temporárias de modelo e chamadas diretas do navegador](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Decisões do modelo e validação programática](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Checkpoints duráveis de tarefas](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Aulas interativas em arquivo único](docs/adr/0010-single-file-type-along-lessons.md)
