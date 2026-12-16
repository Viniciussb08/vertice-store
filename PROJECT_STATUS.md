# PROJECT_STATUS — Vértice Store

_Última atualização: 16/12/2026 · Etapa atual: **3 — Autenticação e conta** (próxima)_

Plano completo: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md)

## Progresso por etapa

| #   | Etapa                                                               | Status       |
| --- | ------------------------------------------------------------------- | ------------ |
| 0   | Planejamento (arquitetura, pastas, modelo de dados, fluxos, plano)  | ✅ Concluída |
| 1   | Fundação do monorepo (API + web + shared, lint, testes, build, E2E) | ✅ Concluída |
| 2   | Banco de dados (schema, migrations, constraints, seed)              | ✅ Concluída |
| 3   | Autenticação e conta (API)                                          | ⏳ Próxima   |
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
- `GET /api/health` (liveness) e `GET /api/health/ready` (readiness: testa o banco e responde 503 sem expor detalhes).
- Build de produção com tsup e encerramento gracioso.

**Banco de dados (`apps/api/prisma`)**

- Prisma 7.10 com driver adapter `pg`. O schema tem as 17 entidades do plano, relacionamentos com regras de exclusão explícitas e índices para filtros, ordenações e o job de expiração.
- Migration inicial com regras de integridade no próprio banco: estoque e preços não negativos, totais de pedido e item consistentes, cupom válido, e-mail minúsculo, CEP/UF no formato, um endereço padrão por usuário e busca por nome com índice trigram. Sem divergência entre schema e banco (`prisma migrate diff` vazio).
- Seed idempotente: 6 categorias, 11 produtos, 54 variantes, 340 unidades, 2 cupons, um admin e um cliente de demonstração. Estoque inicial registrado no histórico de movimentações; reexecuções não sobrescrevem ajustes de estoque nem senhas.
- Fotos do seed: Unsplash, só as de licença gratuita, com origem registrada em [`docs/CREDITOS.md`](docs/CREDITOS.md).
- Senhas com Argon2id (`lib/password.ts`).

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

Todas as funcionalidades de negócio do briefing (seções 3 a 9), nas etapas 3 a 10.

Provisório até a Etapa 5: em dev, `/` redireciona para `/design`. Em produção, `/` mostra a página 404 até a home existir.

## Problemas identificados

| #   | Problema                                                                      | Impacto                                     | Encaminhamento                                                                                         |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| P1  | Docker Hub bloqueado no ambiente de desenvolvimento                           | `docker compose up` não roda aqui           | Validar com `docker compose config`; teste completo na máquina do usuário                              |
| P2  | API do Mercado Pago bloqueada no ambiente                                     | Sem teste real no sandbox daqui             | Gateway fake + HMAC real nos testes; sandbox testado pelo usuário                                      |
| P3  | Fotos do seed via URL externa (decisão do usuário)                            | Fotos não aparecem nos testes visuais daqui | Componente de imagem com estado de falha neutro; no navegador do usuário carregam                      |
| P4  | Download de browsers do Playwright bloqueado                                  | —                                           | **Resolvido**: `PLAYWRIGHT_CHROME_PATH` aponta para um Chrome instalado                                |
| P5  | Prisma mudou a configuração (v7/v8); motor de migrations bloqueado            | —                                           | **Resolvido**: Prisma 7.10 conforme a documentação oficial; `binaries.prisma.sh` liberado pelo usuário |
| P6  | typescript-eslint ainda não suporta TypeScript 7                              | —                                           | **Resolvido**: TypeScript fixado em `~6.0.3`                                                           |
| P7  | Bundle JS inicial de 422 kB (130 kB gzip)                                     | Carregamento inicial                        | Rever na Etapa 9 com divisão por rota (admin carregado sob demanda)                                    |
| P9  | `migrate dev` travou no ambiente não interativo depois de aplicar a migration | Só no ambiente de desenvolvimento daqui     | Aqui usamos `migrate deploy`; na máquina do usuário o `migrate dev` é interativo normalmente           |
| P8  | GitHub não conectado à sessão                                                 | —                                           | **Resolvido**: código em github.com/Viniciussb08/vertice-store, push ao fim de cada etapa              |

## Testes executados

| Data       | Escopo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Resultado                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 16/12/2026 | Ambiente: Node 22.23, pnpm 10.28, PostgreSQL 16.15, Chrome 158, npm                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | ✅                                                                                   |
| 16/12/2026 | Ambiente: Docker Hub, CDN do Playwright, API do Mercado Pago, Unsplash                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ❌ Bloqueados (P1–P3)                                                                |
| 16/12/2026 | **API (16)**: env, redação de logs, health, 404, validação, JSON malformado, erro de domínio, 500 sem vazamento, rate limit, CORS, OpenAPI                                                                                                                                                                                                                                                                                                                                                                                                                 | ✅ 16/16                                                                             |
| 16/12/2026 | **Web (6)**: cliente HTTP (mesma origem, cookies, contrato de erro, resposta inválida, falha de rede)                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ✅ 6/6                                                                               |
| 16/12/2026 | **Shared (4)**: `formatBRL`, `assertCents`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | ✅ 4/4                                                                               |
| 16/12/2026 | **E2E Playwright** (desktop 1440 px + Pixel 7): guia carrega, fontes locais, API integrada, 404 no layout, sem rolagem horizontal, skip link por teclado                                                                                                                                                                                                                                                                                                                                                                                                   | ✅ 5/5 (+1 ignorado de propósito no mobile)                                          |
| 16/12/2026 | Smoke do build: `node dist/server.js` → `/api/health` 200 e `/api/docs` 200                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | ✅                                                                                   |
| 16/12/2026 | **Banco (16 testes de integração, PostgreSQL real)**: seed idempotente, estoque e senha preservados na reexecução, histórico de entrada, preço mínimo; tentativas de violar cada constraint (estoque negativo, preço "de", e-mail, endereço padrão duplicado, CEP/UF, total do pedido, desconto, total do item, cupom); sequência do número do pedido; bloqueio de exclusão de variante/produto vendidos e de cliente com pedido; cascata de carrinho/favoritos; **três reservas simultâneas da última unidade: só uma passa**; busca usa o índice trigram | ✅ 16/16                                                                             |
| 16/12/2026 | **API**: readiness com banco no ar (200) e fora do ar (503 sem vazar o host), DATABASE_URL obrigatória                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ✅ (total da API: 40/40)                                                             |
| 16/12/2026 | Seed executado 2× no banco de desenvolvimento sem duplicar dados; build de produção respondendo `/api/health/ready` com o banco                                                                                                                                                                                                                                                                                                                                                                                                                            | ✅                                                                                   |
| 16/12/2026 | `prisma migrate diff` banco × schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | ✅ Vazio, depois de declarar o índice trigram no schema (antes o Prisma o removeria) |
| 16/12/2026 | Revisão visual por screenshot (desktop e mobile, `/design` e 404)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | ✅ Dois ajustes feitos: fio do link em repouso, swatches baixos no mobile            |
| 16/12/2026 | Contraste WCAG da paleta sobre o papel                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ✅ tinta 16:1, grafite 6:1, óxido 5,5:1                                              |

## Como rodar (desenvolvimento)

```bash
pnpm install                       # também gera o cliente Prisma
cp apps/api/.env.example apps/api/.env
# PostgreSQL 16 rodando com o usuário/bancos do .env (o docker compose da Etapa 10 fará isso)
pnpm --filter @vertice/api db:deploy   # aplica as migrations
pnpm --filter @vertice/api db:seed     # dados de demonstração
pnpm dev            # API em :3333, web em :5173 (proxy /api)
pnpm check          # formatação, lint, typecheck, testes e build
pnpm test:e2e       # Playwright (use PLAYWRIGHT_CHROME_PATH se não instalar os browsers)
```

## Próximas etapas

1. **Etapa 3**: cadastro, verificação de e-mail, login com refresh rotativo, logout, recuperação e troca de senha, perfil e endereços, guarda por perfil, rate limit nas rotas sensíveis.
2. Etapa 4: design system e telas de conta.

## Registro de decisões

| Data       | Decisão                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| 16/12/2026 | Valores monetários em centavos (`Int`)                                                                    |
| 16/12/2026 | JWT de acesso curto + refresh rotativo em cookies httpOnly                                                |
| 16/12/2026 | Estoque reservado na criação do pedido e liberado em recusa ou expiração                                  |
| 16/12/2026 | Webhook: corpo ignorado, pagamento consultado na API do Mercado Pago                                      |
| 16/12/2026 | Sem camada de repositório sobre o Prisma                                                                  |
| 16/12/2026 | Entidades extras: Session, AuthToken, OrderStatusHistory                                                  |
| 16/12/2026 | Frete por regra fixa no backend                                                                           |
| 16/12/2026 | Tipografia: Bodoni Moda + Schibsted Grotesk + IBM Plex Mono                                               |
| 16/12/2026 | Código no GitHub, desenvolvimento contínuo sem pausa entre etapas, fotos do seed por URL externa          |
| 16/12/2026 | TypeScript 6.0 (compatibilidade com typescript-eslint) e React Router 7 (API estável)                     |
| 16/12/2026 | `@vertice/shared` publicado como fonte TS; a API faz o bundle dele com tsup                               |
| 16/12/2026 | Rotas da API sob `/api`, de forma que o proxy (Vite/Nginx) só repassa o caminho                           |
| 16/12/2026 | Prisma 7.10 (não 8): v7 tem suporte completo e documentação estável; config em `prisma7.config.ts`        |
| 16/12/2026 | Regras de integridade em SQL na migration, declaradas no schema quando o Prisma as reconhece (índice GIN) |
| 16/12/2026 | Testes de banco aplicam as migrations versionadas num banco cujo nome precisa conter "test"               |
| 16/12/2026 | Seed não sobrescreve estoque nem senhas: o estoque é dado de negócio depois de criado                     |
| 16/12/2026 | `require-await` desligado no lint: plugins e handlers do Fastify são async por contrato                   |
