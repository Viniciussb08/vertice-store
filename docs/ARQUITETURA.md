# Vértice Store — Arquitetura e Plano de Implementação

> Etapa 0 · Planejamento. Este documento é a referência técnica do projeto. Decisões que mudarem durante a implementação são registradas aqui e em `PROJECT_STATUS.md`.

---

## 1. Arquitetura proposta

### 1.1 Visão geral

```
┌──────────────────────────┐        ┌───────────────────────────────┐
│  apps/web  (SPA React)   │  HTTPS │  apps/api  (Fastify)          │
│  Vite · TS · Tailwind    │───────▶│  módulos por domínio          │
│  TanStack Query · Zustand│ /api/* │  Zod · JWT em cookie httpOnly │
└──────────────────────────┘        │  Swagger em /docs             │
            ▲                       └──────┬───────────────┬────────┘
            │ redirect (back_urls)         │ Prisma        │ HTTPS
            │                              ▼               ▼
┌───────────┴──────────────┐        ┌──────────────┐  ┌──────────────────┐
│  Mercado Pago            │──────▶ │ PostgreSQL 16│  │ Mercado Pago API │
│  Checkout Pro (sandbox)  │webhook │              │  │ (consulta do     │
└──────────────────────────┘        └──────────────┘  │  pagamento)      │
                                                      └──────────────────┘
```

- **Monorepo com pnpm workspaces**: `apps/api`, `apps/web` e `packages/shared` (schemas Zod e tipos compartilhados entre front e back: um único contrato, sem duplicação).
- **Mesma origem em produção**: um Nginx serve o build do front e faz proxy de `/api` para a API. Isso permite cookies `SameSite=Strict`/`Lax` sem CORS aberto. Em desenvolvimento o Vite faz o mesmo proxy.
- **API modular por domínio** (monólito modular). Cada módulo tem `routes.ts` (HTTP + schemas), `service.ts` (regras de negócio) e testes. **Sem camada de repositório genérica**: o Prisma já é a camada de acesso a dados, e um repositório por cima dele seria abstração sem ganho.
- **Abstrações que existem por motivo concreto**:
  - `PaymentGateway`: interface com implementação Mercado Pago e uma implementação fake para testes. Permite testar o fluxo de pedido sem rede.
  - `Mailer`: SMTP (Mailpit no Docker, provedor real em produção) e transporte em memória para testes.
  - `Storage` de imagens: disco local (volume Docker) agora; S3 pode entrar depois sem mexer nos módulos.

### 1.2 Decisões técnicas

| Tema                | Decisão                                                                                                                                                                                                       | Motivo                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Dinheiro            | Inteiros em **centavos** (`Int`), campos com sufixo `Cents`                                                                                                                                                   | Elimina ponto flutuante. Conversão para decimal só na borda (exibição e payload do Mercado Pago).                             |
| Preço no checkout   | O backend **recalcula tudo** a partir do banco: preço da variante, cupom, frete, total                                                                                                                        | O front envia apenas `variantId` + `quantity` + `addressId` + `couponCode`. Nenhum valor monetário vindo do cliente é aceito. |
| Autenticação        | Access token JWT (15 min) + refresh token opaco (30 dias) com **rotação e detecção de reuso**, ambos em cookies `httpOnly`, `Secure`, `SameSite=Lax`                                                          | Tokens fora do alcance de JavaScript (mitiga XSS). Refresh guardado como hash no banco, revogável por sessão.                 |
| CSRF                | `SameSite=Lax` + verificação de `Origin` em métodos mutáveis                                                                                                                                                  | Mesma origem; dispensa token CSRF dedicado.                                                                                   |
| Senhas              | **Argon2id**                                                                                                                                                                                                  | Recomendação atual da OWASP.                                                                                                  |
| Tokens de e-mail    | Aleatórios (32 bytes), guardados como **hash SHA-256**, uso único, expiração (verificação 24 h, reset 30 min)                                                                                                 | Vazamento do banco não expõe tokens válidos.                                                                                  |
| Estoque             | Reservado na **criação do pedido**, dentro de transação com `UPDATE ... WHERE stock >= qty`. Liberado se o pagamento for recusado ou o pedido expirar                                                         | Evita vender a mesma última unidade duas vezes. `CHECK (stock >= 0)` no banco como última barreira.                           |
| Webhook             | Valida assinatura `x-signature` (HMAC-SHA256), **ignora o corpo** e consulta o pagamento na API do Mercado Pago; confere `external_reference`, valor e moeda; aplica transição de status de forma idempotente | O corpo do webhook nunca é tratado como verdade.                                                                              |
| Status do pedido    | Máquina de estados explícita (transições permitidas centralizadas em um só lugar)                                                                                                                             | Admin e webhook não conseguem produzir estados inválidos.                                                                     |
| Busca               | `ILIKE` + índice **pg_trgm** em nome; filtros e ordenação sempre no SQL                                                                                                                                       | Adequado ao volume de um catálogo; sem serviço externo de busca.                                                              |
| Ordenação           | Preço: `Product.minPriceCents` (mantido pelo serviço). Popularidade: `Product.soldCount` (incrementado na aprovação). Lançamento: `publishedAt`                                                               | Ordenações indexáveis, sem agregações caras por requisição.                                                                   |
| Paginação           | Por página (`page`, `pageSize` ≤ 48) no catálogo e no admin                                                                                                                                                   | Catálogo precisa de "página N de M" e contagem total.                                                                         |
| Frete               | Regra fixa calculada no backend (valor fixo, grátis acima de um limite, configurável por env)                                                                                                                 | O briefing não pede integração com transportadora. Fica registrado como evolução.                                             |
| Exclusão de produto | Hard delete só se nunca vendido; caso contrário, **arquivamento**                                                                                                                                             | Pedidos antigos precisam continuar íntegros.                                                                                  |
| Imagens             | Upload pelo admin (`@fastify/multipart`), validação de tipo e tamanho, conversão para WebP com `sharp`                                                                                                        | Fotos reais servidas pela própria aplicação.                                                                                  |
| Logs                | Pino com `redact` para `authorization`, `cookie`, `password`, tokens e dados de pagamento                                                                                                                     | Requisito de segurança 7.                                                                                                     |

---

## 2. Estrutura de pastas

```
vertice-store/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── app.ts                 # buildApp(): registra plugins e módulos (usado em testes)
│   │   │   ├── server.ts              # bootstrap HTTP
│   │   │   ├── config/env.ts          # variáveis de ambiente validadas com Zod
│   │   │   ├── plugins/               # prisma, auth, cookies, cors, rate-limit, swagger, error-handler, helmet
│   │   │   ├── lib/                   # money, errors, pagination, tokens, password, mailer, storage, logger
│   │   │   ├── modules/
│   │   │   │   ├── auth/              # cadastro, login, refresh, logout, verificação, reset
│   │   │   │   ├── account/           # perfil, troca de senha, endereços
│   │   │   │   ├── catalog/           # categorias, listagem, busca, detalhe
│   │   │   │   ├── favorites/
│   │   │   │   ├── cart/
│   │   │   │   ├── coupons/
│   │   │   │   ├── pricing/           # cálculo único de subtotal, desconto, frete e total
│   │   │   │   ├── orders/            # criação (checkout), histórico, acompanhamento, máquina de estados
│   │   │   │   ├── payments/          # PaymentGateway, Mercado Pago, webhook, retorno
│   │   │   │   ├── inventory/         # reservas, liberações, ajustes, histórico
│   │   │   │   └── admin/             # dashboard, produtos, categorias, pedidos, cupons, usuários, relatórios
│   │   │   └── jobs/                  # expiração de pedidos pendentes
│   │   └── test/                      # helpers de integração (banco isolado por suíte, factories)
│   └── web/
│       ├── e2e/                       # Playwright
│       ├── public/
│       └── src/
│           ├── app/                   # router, providers, layouts (loja, conta, admin)
│           ├── design/                # tokens, tipografia e componentes próprios (Button, Field, Drawer…)
│           ├── features/
│           │   ├── auth/  account/  catalog/  product/  favorites/
│           │   ├── cart/  checkout/  orders/
│           │   └── admin/
│           ├── lib/                   # cliente HTTP, query keys, formatação de moeda e datas
│           └── styles/
├── packages/
│   └── shared/                        # schemas Zod, enums e tipos de DTO
├── docker/                            # nginx.conf
├── docker-compose.yml                 # postgres, api, web (nginx), mailpit
├── .env.example
├── docs/
├── PROJECT_STATUS.md
└── README.md
```

---

## 3. Modelo do banco de dados

### 3.1 Diagrama

```mermaid
erDiagram
  User ||--o{ Address : possui
  User ||--o{ Session : "sessões (refresh)"
  User ||--o{ AuthToken : "verificação / reset"
  User ||--o| Cart : tem
  User ||--o{ Order : faz
  User ||--o{ Favorite : marca
  Category ||--o{ Category : subcategorias
  Category ||--o{ Product : agrupa
  Product ||--o{ ProductVariant : variações
  Product ||--o{ ProductImage : galeria
  Product ||--o{ Favorite : ""
  Cart ||--o{ CartItem : contém
  ProductVariant ||--o{ CartItem : ""
  Order ||--o{ OrderItem : contém
  Order ||--o{ Payment : tentativas
  Order ||--o{ OrderStatusHistory : linha_do_tempo
  Coupon ||--o{ Order : aplicado_em
  ProductVariant ||--o{ OrderItem : ""
  ProductVariant ||--o{ InventoryMovement : movimentações
```

### 3.2 Entidades

As 14 entidades do briefing, mais três de suporte justificadas: **Session** (refresh tokens rotativos e revogáveis), **AuthToken** (verificação de e-mail e reset de senha) e **OrderStatusHistory** (linha do tempo do acompanhamento do pedido e auditoria do admin).

Resumo do schema Prisma. A versão completa e migrada está em [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma) (Etapa 2).

```prisma
enum Role          { CUSTOMER ADMIN }
enum ProductStatus { DRAFT ACTIVE ARCHIVED }
enum OrderStatus   { PENDING_PAYMENT PAID PREPARING SHIPPED DELIVERED CANCELED }
enum PaymentStatus { PENDING IN_PROCESS APPROVED REJECTED CANCELED REFUNDED }
enum CouponType    { PERCENTAGE FIXED }
enum TokenPurpose  { EMAIL_VERIFICATION PASSWORD_RESET }
enum InventoryMovementType { RESERVATION RELEASE ADJUSTMENT RETURN }

model User {
  id              String    @id @default(uuid())
  email           String    @unique            // normalizado em minúsculas
  name            String
  passwordHash    String
  role            Role      @default(CUSTOMER)
  emailVerifiedAt DateTime?
  isActive        Boolean   @default(true)     // admin pode bloquear
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}

model Session {                                // refresh token rotativo
  id          String    @id @default(uuid())
  userId      String
  familyId    String                            // reuso de token antigo revoga a família inteira
  tokenHash   String    @unique
  expiresAt   DateTime
  revokedAt   DateTime?
  userAgent   String?
  createdAt   DateTime  @default(now())
  @@index([userId])
  @@index([familyId])
}

model AuthToken {
  id        String       @id @default(uuid())
  userId    String
  purpose   TokenPurpose
  tokenHash String       @unique
  expiresAt DateTime
  usedAt    DateTime?
  @@index([userId, purpose])
}

model Address {
  id            String  @id @default(uuid())
  userId        String
  label         String                          // "Casa", "Trabalho"
  recipientName String
  zipCode       String  @db.Char(8)
  street        String
  number        String
  complement    String?
  district      String
  city          String
  state         String  @db.Char(2)
  phone         String?
  isDefault     Boolean @default(false)
  @@index([userId])
}

model Category {
  id          String   @id @default(uuid())
  name        String
  slug        String   @unique
  description String?
  parentId    String?
  position    Int      @default(0)
  isActive    Boolean  @default(true)
}

model Product {
  id            String        @id @default(uuid())
  name          String
  slug          String        @unique
  description   String
  details       String?                         // composição, modelagem, cuidados
  categoryId    String
  status        ProductStatus @default(DRAFT)
  minPriceCents Int           @default(0)       // menor preço entre variantes ativas
  soldCount     Int           @default(0)
  publishedAt   DateTime?
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt
  @@index([status, publishedAt])
  @@index([categoryId, status])
  @@index([minPriceCents])
  @@index([soldCount])
  // + índice GIN pg_trgm em name (migration SQL)
}

model ProductVariant {
  id                  String  @id @default(uuid())
  productId           String
  sku                 String  @unique
  size                String
  color               String
  colorHex            String  @db.Char(7)
  priceCents          Int
  compareAtPriceCents Int?                      // preço "de" para remarcação
  stock               Int     @default(0)       // CHECK (stock >= 0)
  isActive            Boolean @default(true)
  @@unique([productId, size, color])
}

model ProductImage {
  id        String  @id @default(uuid())
  productId String
  url       String
  alt       String
  position  Int
  color     String?                             // galeria muda conforme a cor escolhida
  @@index([productId, position])
}

model Cart     { id String @id @default(uuid())  userId String @unique  updatedAt DateTime @updatedAt }
model CartItem {
  id        String @id @default(uuid())
  cartId    String
  variantId String
  quantity  Int                                 // CHECK (quantity > 0)
  @@unique([cartId, variantId])
}

model Coupon {
  id               String     @id @default(uuid())
  code             String     @unique           // maiúsculas
  type             CouponType
  value            Int                          // % (1–100) ou centavos
  minSubtotalCents Int?
  maxDiscountCents Int?
  startsAt         DateTime?
  endsAt           DateTime?
  usageLimit       Int?
  usageCount       Int        @default(0)       // incremento condicional na aprovação
  perUserLimit     Int?
  isActive         Boolean    @default(true)
}

model Order {
  id             String      @id @default(uuid())
  number         Int         @unique @default(autoincrement())   // exibido como VX-000123
  userId         String
  status         OrderStatus @default(PENDING_PAYMENT)
  subtotalCents  Int
  discountCents  Int         @default(0)
  shippingCents  Int
  totalCents     Int
  couponId       String?
  couponCode     String?                        // snapshot
  // snapshot do endereço: alterar o endereço depois não altera o pedido
  shipRecipient  String
  shipZipCode    String  @db.Char(8)
  shipStreet     String
  shipNumber     String
  shipComplement String?
  shipDistrict   String
  shipCity       String
  shipState      String  @db.Char(2)
  trackingCode   String?
  expiresAt      DateTime                       // pendentes expiram e liberam estoque
  paidAt         DateTime?
  createdAt      DateTime    @default(now())
  updatedAt      DateTime    @updatedAt
  @@index([userId, createdAt])
  @@index([status, createdAt])
}

model OrderItem {                               // snapshot do que foi comprado
  id             String @id @default(uuid())
  orderId        String
  variantId      String
  productId      String
  productName    String
  variantLabel   String                         // "M · Areia"
  sku            String
  imageUrl       String?
  unitPriceCents Int
  quantity       Int
  totalCents     Int
}

model OrderStatusHistory {
  id        String       @id @default(uuid())
  orderId   String
  from      OrderStatus?
  to        OrderStatus
  note      String?
  actorId   String?                             // null = sistema / webhook
  createdAt DateTime     @default(now())
  @@index([orderId, createdAt])
}

model Payment {
  id                   String        @id @default(uuid())
  orderId              String
  provider             String        @default("MERCADO_PAGO")
  providerPreferenceId String?
  providerPaymentId    String?       @unique
  status               PaymentStatus @default(PENDING)
  statusDetail         String?
  method               String?
  amountCents          Int
  createdAt            DateTime      @default(now())
  updatedAt            DateTime      @updatedAt
  @@index([orderId])
}

model Favorite {
  userId    String
  productId String
  createdAt DateTime @default(now())
  @@id([userId, productId])
}

model InventoryMovement {
  id         String                @id @default(uuid())
  variantId  String
  type       InventoryMovementType
  quantity   Int                                // delta com sinal
  stockAfter Int
  reason     String?
  orderId    String?
  actorId    String?
  createdAt  DateTime              @default(now())
  @@index([variantId, createdAt])
}
```

Constraints adicionais na migration inicial (`apps/api/prisma/migrations/*_init/migration.sql`), cada uma coberta por teste de integração em `apps/api/test/database.test.ts`:

- `CHECK` de estoque e preço não negativos, preço "de" maior que o atual, cor em hexadecimal.
- E-mail sempre minúsculo, CEP com 8 dígitos e UF com 2 letras maiúsculas.
- Pedido: `total = subtotal − desconto + frete` e desconto ≤ subtotal. Item: `total = unitário × quantidade`.
- Cupom: percentual entre 1 e 100, código em maiúsculas, uso dentro do limite e período coerente.
- Índice único parcial: no máximo um endereço padrão por usuário.
- Extensão `pg_trgm` com índice GIN em `Product.name` (declarado também no schema, para o Prisma não removê-lo em migrations futuras).

O Prisma ignora `CHECK` e índices parciais ao comparar schema e banco: eles não somem em migrations futuras. Isso foi conferido com `prisma migrate diff` (diferença vazia).

---

## 4. Fluxos principais

**4.1 Cadastro e verificação de e-mail**

1. `POST /auth/register` valida com Zod, normaliza o e-mail, grava hash Argon2id e cria um `AuthToken(EMAIL_VERIFICATION)`.
2. O e-mail leva o link `/verificar-email?token=…`. O front chama `POST /auth/verify-email`, o token é marcado como usado e `emailVerifiedAt` é preenchido.
3. O checkout exige e-mail verificado. Navegar, favoritar e montar carrinho não exigem.

**4.2 Login e sessão**

1. `POST /auth/login` (rate limit agressivo por IP + e-mail, mensagem genérica de erro) define os cookies `access` e `refresh`.
2. Access expirado: o cliente HTTP chama `POST /auth/refresh` uma vez e repete a requisição. O refresh é rotacionado; se um refresh já usado reaparecer, a família inteira de sessões é revogada.
3. Troca e reset de senha revogam todas as sessões.

**4.3 Compra**

1. Visitante monta o carrinho em `localStorage`. No login, os itens são mesclados ao carrinho do servidor, respeitando o estoque.
2. `POST /checkout/preview` recalcula itens, cupom, frete e total a partir do banco.
3. `POST /orders` abre uma transação: revalida preços e estoque, reserva estoque (`InventoryMovement RESERVATION`), grava o pedido com snapshots, cria `Payment(PENDING)` e a preferência no Mercado Pago (`external_reference = order.id`, itens com preço do banco, `notification_url`, `back_urls`). Responde com `init_point`.
4. O cliente paga no Checkout Pro e volta para `/checkout/retorno`. Essa página **não confia na query string**: consulta `GET /orders/:id`, que pode sincronizar o status com o Mercado Pago, e mostra aprovado, pendente ou recusado.

**4.4 Webhook do Mercado Pago**

1. `POST /payments/webhook/mercadopago` valida `x-signature` com o segredo (manifest `id:…;request-id:…;ts:…;`) e rejeita timestamps antigos.
2. Consulta `GET /v1/payments/{id}` com o access token e confere `external_reference`, `transaction_amount === totalCents/100` e `currency_id === "BRL"`.
3. Numa transação, aplica a transição: aprovado → pedido `PAID`, `soldCount++`, uso do cupom contabilizado, carrinho limpo. Recusado ou cancelado → libera estoque (`RELEASE`) e cancela o pedido. Pendente → nada muda. Eventos repetidos não produzem efeito (idempotência pela máquina de estados).
4. Responde 200 rápido. Falhas de consulta respondem 5xx para o Mercado Pago reenviar.

**4.5 Expiração de pendentes**: um job periódico cancela pedidos `PENDING_PAYMENT` com `expiresAt` vencido, libera o estoque e registra histórico. Usa `pg_try_advisory_lock` para não rodar em duplicidade com mais de uma instância.

**4.6 Admin**: rotas `/admin/*` exigem `role = ADMIN` (verificado no servidor a cada requisição). Ajustes de estoque geram `InventoryMovement(ADJUSTMENT)` com autor e motivo. Mudanças de status seguem a máquina de estados e geram `OrderStatusHistory`.

**4.7 Isolamento entre usuários**: toda consulta de recurso do cliente (endereço, pedido, carrinho, favorito) filtra por `userId` da sessão. Recurso de outro usuário responde **404** (não 403), para não revelar a existência do recurso. Isso tem testes de integração dedicados.

---

## 5. Direção de arte

**Conceito.** A Vértice é uma marca brasileira de roupas essenciais: peças de corte preciso, tecidos naturais, paleta mineral. A interface se comporta como uma **publicação impressa**: papel, tinta, fios finos e fotografia grande. O nome sugere o ponto onde duas linhas se encontram, e isso vira linguagem: cantos retos, fios de 1 px, um pequeno vértice (▲ recortado) como marca.

**Paleta**

| Papel     | Tinta     | Grafite   | Fio       | Óxido (acento) |
| --------- | --------- | --------- | --------- | -------------- |
| `#F2EFE8` | `#151412` | `#5E5A53` | `#D9D4C8` | `#A4401C`      |

O óxido é usado com parcimônia: preço remarcado, estado ativo da navegação, poucos destaques editoriais. Nada de gradientes.

Contraste medido sobre o papel: tinta 16,0:1, grafite 6,0:1, óxido 5,5:1 (todos AA para texto). O fio (1,3:1) serve **só como separador decorativo**. Bordas de campos e controles usam grafite, para atender o mínimo de 3:1 exigido em componentes de interface.

**Tipografia** (hospedada localmente via Fontsource)

- **Bodoni Moda** (display): títulos editoriais, nomes de coleção. Alto contraste, registro de revista de moda.
- **Schibsted Grotesk** (texto e interface): legível, com personalidade, longe do padrão Inter/Roboto.
- **IBM Plex Mono** (metadados): SKU, número de pedido, rótulos em caixa alta, valores no admin.
- Escala: 72 / 52 / 36 / 24 / 18 / 15 / 12. Rótulos em mono 11–12 px, caixa alta, tracking 0,08em.

**Grid e composição**: 12 colunas, margens generosas, alinhamento à esquerda como regra e centralização como exceção. O grid de produtos alterna ritmo: blocos editoriais de largura dupla entre os produtos, em vez de uma malha uniforme de cards. Separação por **fios e espaço**, não por caixas com sombra. Raio de borda 0 como padrão.

**Fotografia**: proporção 4:5 para produto, fundo neutro quente e consistente, recortes amplos e detalhes de tecido em close. No hover a imagem troca para a segunda foto com crossfade de 300 ms.

**Movimento**: discreto e funcional. Sublinhado que se desenha nos links, drawer do carrinho deslizando, revelação suave das imagens ao carregar. Tudo respeita `prefers-reduced-motion`.

**Referências de estrutura, sem copiar**: Arket e COS (catálogo e PDP), Aesop (tom editorial e ritmo de texto), Totême (contenção e tipografia), Linear e Stripe Dashboard (densidade e clareza do admin).

**O que fica de fora**: gradientes, glassmorphism, hero centralizado sobre fundo degradê, grid de cards arredondados com sombra, fileira de três ícones com benefícios, carrossel de depoimentos, emojis e ilustrações genéricas.

**Admin**: mesmo sistema tipográfico em registro utilitário. Tabelas com fios, números em mono, indicadores como linha tipográfica (número grande, variação, rótulo) em vez de cards coloridos, gráficos de linha simples desenhados com a paleta.

Cada tela recebe, no início da sua etapa, uma especificação curta: hierarquia, componentes e estados (vazio, carregando, erro).

### Mapa de telas

Loja: Home editorial · Listagem por categoria e busca (filtros em painel lateral, ordenação, paginação) · Produto (galeria, cor e tamanho, estoque, favoritar) · Carrinho (drawer e página) · Checkout (endereço → revisão → pagamento) · Retorno do pagamento.
Conta: Entrar · Criar conta · Verificar e-mail · Esqueci a senha · Redefinir senha · Perfil · Senha · Endereços · Pedidos · Detalhe e acompanhamento do pedido · Favoritos.
Admin: Visão geral · Produtos (lista e editor com variações e imagens) · Categorias · Estoque e movimentações · Pedidos (lista e detalhe com mudança de status) · Cupons · Usuários · Relatórios.

---

## 6. Plano de implementação

Cada etapa só termina com lint, typecheck, testes e build passando, `PROJECT_STATUS.md` atualizado e um resumo das alterações.

| #   | Etapa                              | Entregas                                                                                                                                                                                                 | Verificação                                                                                                                                                       |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | **Planejamento**                   | Este documento, `PROJECT_STATUS.md`                                                                                                                                                                      | Revisão                                                                                                                                                           |
| 1   | **Fundação**                       | Monorepo pnpm, TS estrito, ESLint/Prettier, `packages/shared`, API com env validado, tratamento global de erros, `/health`, Swagger, Pino com redaction; web com Vite, Tailwind, router, tokens e fontes | `lint`, `typecheck`, `test`, `build`; `/health` respondendo; página base renderizando                                                                             |
| 2   | **Banco de dados**                 | Schema Prisma completo, migrations com constraints e pg_trgm, seed idempotente (categorias, produtos, variantes, admin, cupons)                                                                          | Migração do zero, seed rodando duas vezes, testes de constraint                                                                                                   |
| 3   | **Autenticação e conta (API)**     | Cadastro, verificação, login, refresh com rotação, logout, reset, troca de senha, perfil, endereços, rate limit, guarda por perfil                                                                       | Testes unitários e de integração, incluindo acesso a recurso de outro usuário                                                                                     |
| 4   | **Design system e telas de conta** | Componentes próprios, layout da loja (header, navegação, rodapé), telas de auth e conta integradas                                                                                                       | Playwright: cadastro → verificação → login → endereço; screenshots desktop e mobile                                                                               |
| 5   | **Catálogo**                       | Listagem com filtros, busca, ordenação e paginação no backend; Home, listagem, produto e favoritos no front                                                                                              | Testes de integração de filtros; Playwright de navegação e busca                                                                                                  |
| 6   | **Carrinho, cupons e preços**      | Carrinho persistente e mescla do carrinho do visitante, serviço único de preços, regras de cupom, drawer e página do carrinho                                                                            | Testes unitários do cálculo de preços (casos de borda); Playwright do carrinho                                                                                    |
| 7   | **Checkout, pedidos e pagamento**  | Criação de pedido transacional, reserva de estoque, Mercado Pago (preferência, retorno, webhook validado), expiração, histórico e acompanhamento                                                         | Testes de preço adulterado, webhook com assinatura inválida, webhook duplicado e concorrência pela última unidade; Playwright da compra completa com gateway fake |
| 8   | **Painel administrativo**          | Dashboard com dados reais, produtos e variantes com upload de imagens, categorias, estoque e movimentações, pedidos e status, cupons, usuários, relatórios com exportação CSV                            | Testes de autorização (cliente não acessa o admin) e de regras; Playwright dos fluxos de admin                                                                    |
| 9   | **Qualidade transversal**          | Revisão de segurança (headers, CORS, logs), acessibilidade (axe), responsividade em 3 larguras, revisão visual página a página                                                                           | Suíte completa verde; relatório de acessibilidade                                                                                                                 |
| 10  | **Infra e entrega**                | Dockerfiles multi-stage, docker-compose (Postgres, API, Nginx + web, Mailpit), README completo com screenshots e endpoints                                                                               | `docker compose up` do zero; smoke test                                                                                                                           |

---

## 7. Restrições do ambiente de desenvolvimento e como serão tratadas

Este ambiente tem acesso de rede restrito aos registros de pacotes (npm). Verificado na Etapa 0:

| Recurso                          | Situação                                                                                     | Tratamento                                                                                                                                                                                                                                                      |
| -------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL 16                    | Disponível localmente                                                                        | Desenvolvimento e testes usam um Postgres real, não mocks.                                                                                                                                                                                                      |
| Chrome para Playwright           | Disponível (Chrome for Testing 158)                                                          | Playwright aponta para o Chrome do sistema; o download de browsers do Playwright está bloqueado.                                                                                                                                                                |
| Docker                           | Daemon funciona, **Docker Hub bloqueado**                                                    | Dockerfiles e compose são escritos e validados com `docker compose config`. O `up` completo depende de liberar `registry-1.docker.io`, `auth.docker.io` e `production.cloudflare.docker.com`, ou de rodar na máquina do usuário.                                |
| API do Mercado Pago              | **Bloqueada**                                                                                | Implementação segue a API documentada. Testes automatizados usam gateway fake e assinaturas HMAC reais. O teste ponta a ponta no sandbox exige credenciais de teste no `.env` e uma URL pública para o webhook (ngrok ou similar), feito na máquina do usuário. |
| Fotos de produto (Unsplash etc.) | **Bloqueadas**                                                                               | Sem liberar um host de imagens, o seed referencia URLs externas, que carregam no navegador do usuário mas não nos testes visuais daqui. Liberar `images.unsplash.com` permite baixar e versionar as fotos do seed no repositório.                               |
| Prisma                           | Prisma 8 saiu com novo formato de projeto; o motor de migrations vem de `binaries.prisma.sh` | **Prisma 7.10** (suporte completo, documentado), configuração em `prisma7.config.ts`, driver adapter `pg`, cliente gerado em `src/generated`. Domínio liberado pelo usuário em 16/12                                                                            |
