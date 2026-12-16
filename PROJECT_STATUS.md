# PROJECT_STATUS — Vértice Store

_Última atualização: 16/12/2026 · Etapa atual: **2 — Banco de dados** (próxima)_

Plano completo: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md)

## Progresso por etapa

| #   | Etapa                                                               | Status       |
| --- | ------------------------------------------------------------------- | ------------ |
| 0   | Planejamento (arquitetura, pastas, modelo de dados, fluxos, plano)  | ✅ Concluída |
| 1   | Fundação do monorepo (API + web + shared, lint, testes, build, E2E) | ✅ Concluída |
| 2   | Banco de dados (schema, migrations, constraints, seed)              | ⏳ Próxima   |
| 3   | Autenticação e conta (API)                                          | ⏳ Pendente  |
| 4   | Design system e telas de conta                                      | ⏳ Pendente  |
| 5   | Catálogo (busca, filtros, produto, favoritos)                       | ⏳ Pendente  |
| 6   | Carrinho, cupons e preços                                           | ⏳ Pendente  |
| 7   | Checkout, pedidos e Mercado Pago                                    | ⏳ Pendente  |
| 8   | Painel administrativo                                               | ⏳ Pendente  |
| 9   | Qualidade transversal (segurança, acessibilidade, responsividade)   | ⏳ Pendente  |
| 10  | Docker, README e entrega                                            | ⏳ Pendente  |

## Funcionalidades concluídas (verificadas)

**Infraestrutura do monorepo**

- pnpm workspaces: `apps/api`, `apps/web`, `packages/shared`.
- TypeScript 6 estrito (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`), ESLint com regras _type-aware_ (`no-explicit-any`, `no-floating-promises`) e Prettier.
- `pnpm check` roda formatação, lint, typecheck, testes e build de todos os pacotes.

**API (`apps/api`)**

- Variáveis de ambiente validadas com Zod: a API não sobe com configuração inválida e informa qual variável está errada.
- Tratamento global de erros com contrato único `{ error: { code, message, details? }, requestId }`, compartilhado com o front via `@vertice/shared`. Erros inesperados viram 500 genérico, sem vazar a mensagem interna.
- Validação de entrada por schemas Zod nas rotas, com os campos inválidos listados em `details`.
- Segurança: headers do Helmet, CORS restrito à origem do front (com credenciais), rate limit global por IP (o health check fica fora do limite).
- Logs Pino com ocultação de senhas, tokens, cookies e headers de autenticação.
- `x-request-id` gerado pelo servidor em toda resposta.
- Swagger/OpenAPI gerado dos schemas Zod em `/api/docs`, que pode ser desligado por env.
- `GET /api/health`.
- Build de produção com tsup e encerramento gracioso.

**Web (`apps/web`)**

- Vite 8, React 19, React Router 7, TanStack Query e Tailwind 4 com tokens da direção de arte. As cores, fontes, escala e raios padrão do Tailwind foram zerados.
- Fontes da marca hospedadas pela própria aplicação: Bodoni Moda (com eixo de tamanho óptico), Schibsted Grotesk e IBM Plex Mono.
- Cliente HTTP único (`lib/api.ts`): mesma origem, cookies, validação da resposta com Zod e conversão de erros em `ApiError`.
- Política de retry: 4xx não é repetido, falhas de rede e 5xx são repetidas até 2 vezes.
- Layout da loja com marca, link "pular para o conteúdo" e rodapé. Página 404 e página de erro de rota.
- Guia de estilo vivo em `/design`, só em desenvolvimento: paleta, escala tipográfica, preço e status da integração com a API.

**Pacote compartilhado (`packages/shared`)**

- Contrato de erro e de health, além de `formatBRL` (centavos → "R$ 129,90") com validação de inteiro.

## Funcionalidades pendentes

Todas as funcionalidades de negócio do briefing (seções 3 a 9), nas etapas 2 a 10.

Provisório até a Etapa 5: em dev, `/` redireciona para `/design`. Em produção, `/` mostra a página 404 até a home existir.

## Problemas identificados

| #   | Problema                                            | Impacto                                     | Encaminhamento                                                                    |
| --- | --------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------- |
| P1  | Docker Hub bloqueado no ambiente de desenvolvimento | `docker compose up` não roda aqui           | Validar com `docker compose config`; teste completo na máquina do usuário         |
| P2  | API do Mercado Pago bloqueada no ambiente           | Sem teste real no sandbox daqui             | Gateway fake + HMAC real nos testes; sandbox testado pelo usuário                 |
| P3  | Fotos do seed via URL externa (decisão do usuário)  | Fotos não aparecem nos testes visuais daqui | Componente de imagem com estado de falha neutro; no navegador do usuário carregam |
| P4  | Download de browsers do Playwright bloqueado        | —                                           | **Resolvido**: `PLAYWRIGHT_CHROME_PATH` aponta para um Chrome instalado           |
| P5  | Prisma mudou a configuração do projeto (v7+)        | Risco de configuração                       | Conferir a documentação oficial no início da Etapa 2                              |
| P6  | typescript-eslint ainda não suporta TypeScript 7    | —                                           | **Resolvido**: TypeScript fixado em `~6.0.3`                                      |
| P7  | Bundle JS inicial de 422 kB (130 kB gzip)           | Carregamento inicial                        | Rever na Etapa 9 com divisão por rota (admin carregado sob demanda)               |
| P8  | GitHub não conectado à sessão                       | Push pendente                               | Commits locais por etapa; push de todo o histórico quando o repositório existir   |

## Testes executados

| Data       | Escopo                                                                                                                                                   | Resultado                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 16/12/2026 | Ambiente: Node 22.23, pnpm 10.28, PostgreSQL 16.15, Chrome 158, npm                                                                                      | ✅                                                                        |
| 16/12/2026 | Ambiente: Docker Hub, CDN do Playwright, API do Mercado Pago, Unsplash                                                                                   | ❌ Bloqueados (P1–P3)                                                     |
| 16/12/2026 | **API (16)**: env, redação de logs, health, 404, validação, JSON malformado, erro de domínio, 500 sem vazamento, rate limit, CORS, OpenAPI               | ✅ 16/16                                                                  |
| 16/12/2026 | **Web (6)**: cliente HTTP (mesma origem, cookies, contrato de erro, resposta inválida, falha de rede)                                                    | ✅ 6/6                                                                    |
| 16/12/2026 | **Shared (4)**: `formatBRL`, `assertCents`                                                                                                               | ✅ 4/4                                                                    |
| 16/12/2026 | **E2E Playwright** (desktop 1440 px + Pixel 7): guia carrega, fontes locais, API integrada, 404 no layout, sem rolagem horizontal, skip link por teclado | ✅ 5/5 (+1 ignorado de propósito no mobile)                               |
| 16/12/2026 | Smoke do build: `node dist/server.js` → `/api/health` 200 e `/api/docs` 200                                                                              | ✅                                                                        |
| 16/12/2026 | Revisão visual por screenshot (desktop e mobile, `/design` e 404)                                                                                        | ✅ Dois ajustes feitos: fio do link em repouso, swatches baixos no mobile |
| 16/12/2026 | Contraste WCAG da paleta sobre o papel                                                                                                                   | ✅ tinta 16:1, grafite 6:1, óxido 5,5:1                                   |

## Como rodar (desenvolvimento)

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm dev            # API em :3333, web em :5173 (proxy /api)
pnpm check          # formatação, lint, typecheck, testes e build
pnpm test:e2e       # Playwright (use PLAYWRIGHT_CHROME_PATH se não instalar os browsers)
```

## Próximas etapas

1. **Etapa 2**: schema Prisma completo, migrations com constraints (`stock >= 0` etc.) e `pg_trgm`, seed idempotente, health com verificação do banco.
2. Etapa 3: autenticação e conta na API.
3. Push para o GitHub quando o repositório for informado.

## Registro de decisões

| Data       | Decisão                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------ |
| 16/12/2026 | Valores monetários em centavos (`Int`)                                                           |
| 16/12/2026 | JWT de acesso curto + refresh rotativo em cookies httpOnly                                       |
| 16/12/2026 | Estoque reservado na criação do pedido e liberado em recusa ou expiração                         |
| 16/12/2026 | Webhook: corpo ignorado, pagamento consultado na API do Mercado Pago                             |
| 16/12/2026 | Sem camada de repositório sobre o Prisma                                                         |
| 16/12/2026 | Entidades extras: Session, AuthToken, OrderStatusHistory                                         |
| 16/12/2026 | Frete por regra fixa no backend                                                                  |
| 16/12/2026 | Tipografia: Bodoni Moda + Schibsted Grotesk + IBM Plex Mono                                      |
| 16/12/2026 | Código no GitHub, desenvolvimento contínuo sem pausa entre etapas, fotos do seed por URL externa |
| 16/12/2026 | TypeScript 6.0 (compatibilidade com typescript-eslint) e React Router 7 (API estável)            |
| 16/12/2026 | `@vertice/shared` publicado como fonte TS; a API faz o bundle dele com tsup                      |
| 16/12/2026 | Rotas da API sob `/api`, de forma que o proxy (Vite/Nginx) só repassa o caminho                  |
| 16/12/2026 | `require-await` desligado no lint: plugins e handlers do Fastify são async por contrato          |
