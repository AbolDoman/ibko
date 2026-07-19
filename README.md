# Furniture Store API

A small but production-shaped backend for a furniture & decoration e-commerce
store, built with **NestJS + TypeScript + PostgreSQL + TypeORM**.

The domain centres on products that come in multiple sellable **variants**
(e.g. the *Verona* sofa in *green / velvet / 3-seat*), each with its own SKU,
price and stock. Product characteristics (colour, material, size, ...) are fully
**dynamic** so new ones can be added as data, never as new columns.

---

## Table of contents

- [Quick start (Docker)](#quick-start-docker)
- [Running locally (without Docker)](#running-locally-without-docker)
- [Migrations](#migrations)
- [Seeding sample data](#seeding-sample-data)
- [Running the tests](#running-the-tests)
- [API overview](#api-overview)
- [Project structure](#project-structure)
- [Database model](#database-model)
- [Why NestJS + TypeORM + PostgreSQL](#why-nestjs--typeorm--postgresql)
- [Key design decisions](#key-design-decisions)
- [Assumptions](#assumptions)
- [Implementation limitations & out-of-scope](#implementation-limitations--out-of-scope)
- [What I would change to scale](#what-i-would-change-to-scale)

---

## Quick start (Docker)

Everything (migrations + seed + API) comes up with one command.

```bash
cp .env.example .env
docker compose up --build
```

Then:

- API base URL: `http://localhost:3000/api`
- Swagger UI: `http://localhost:3000/api/docs`
- Health check: `http://localhost:3000/api/health`

On startup the API container automatically:

1. runs database migrations, then
2. seeds the sample catalogue (disable with `RUN_SEED=false`).

> The `api` service waits for Postgres to pass its healthcheck before starting,
> so there is no start-order race.

---

## Running locally (without Docker)

Requires Node.js 20+ and a reachable PostgreSQL 14+.

```bash
cp .env.example .env         # then edit DB_* to point at your Postgres
npm install
npm run migration:run        # create the schema
npm run seed                 # load sample data
npm run start:dev            # watch mode on http://localhost:3000
```

---

## Migrations

Schema is **never** auto-synced (`synchronize: false` everywhere). Every change
is an explicit, reviewable migration under
[`src/database/migrations`](src/database/migrations).

```bash
npm run migration:run                       # apply pending migrations
npm run migration:revert                    # roll back the last one
npm run migration:generate src/database/migrations/<Name>   # diff entities -> new migration
```

The CLI and the running app share a single connection definition
([`src/database/data-source.ts`](src/database/data-source.ts)), so migrations
can never drift from what the app expects.

---

## Seeding sample data

```bash
npm run seed
```

The seed ([`src/database/seeds`](src/database/seeds)) is idempotent - it
truncates and reloads inside one transaction, always producing the same ids.
It creates:

- 1 fixed customer (orders are attached to it - see [Assumptions](#assumptions))
- 4 categories (`sofa`, `table`, `chair`, `lighting`)
- 3 dynamic attributes (`color`, `material`, `size`) with their values
- 5 products / 10 variants, with sample image & video **URLs**
- **an out-of-stock variant** (`VER-GRN-VLV-2S`, stock `0`)
- **an inactive variant** (`ARI-CRM-LIN`) to exercise the "active only" rules

---

## Running the tests

```bash
npm test           # unit tests - no database required
npm run test:e2e   # full HTTP flow - needs a running Postgres
npm run test:cov   # unit tests + coverage
```

- **Unit tests** drive the checkout and payment services against a fake
  `EntityManager`, plus the money and presenter logic. They cover the rules that
  matter most: total calculation, stock control, invalid/inactive variants,
  duplicate lines, and the payment lifecycle.
- **E2E test**
  ([`test/products-and-checkout.e2e-spec.ts`](test/products-and-checkout.e2e-spec.ts))
  boots the real app, migrates + seeds a database, and exercises listing,
  filtering, ordering (with stock decrement), payment, and the failure paths.
  Run it after `docker compose up -d postgres`.

---

## API overview

Base path: `/api`. Full, live documentation is at `/api/docs` (Swagger).

| Method & path                | Purpose                                             |
| ---------------------------- | --------------------------------------------------- |
| `GET /api/products`          | Paginated, filterable, sortable product list        |
| `GET /api/products/:id`      | Full product detail (variants, attributes, media)   |
| `POST /api/orders`           | Place an order (validates, reserves stock, totals)  |
| `GET /api/orders/:id`        | Fetch an order                                      |
| `POST /api/payments`         | Record the result of a simulated payment            |
| `GET /api/categories`        | List categories                                     |
| `GET /api/health`            | Liveness + DB reachability                          |

### Product listing filters

```
GET /api/products?category=sofa&color=green&min_price=1000&max_price=20000000&in_stock=true&sort=price&order=asc&page=1&limit=20
```

| Param              | Meaning                                                        |
| ------------------ | ------------------------------------------------------------- |
| `page`, `limit`    | Offset pagination (`limit` capped at 100)                     |
| `category`         | Category **slug**                                             |
| `min_price`, `max_price` | Variant price range (inclusive)                         |
| `in_stock=true`    | Only products with an in-stock variant                        |
| `sort`             | `price` or `created_at` (default `created_at`)                |
| `order`            | `asc` or `desc` (default `desc`)                              |
| **any other key**  | Treated as a **dynamic attribute filter**, e.g. `color=green`, `material=velvet` |

Price / stock / attribute filters are evaluated **against the same variant** -
`?color=green&material=velvet&in_stock=true` returns products that have a single
sellable variant which is green *and* velvet *and* in stock.

### Placing an order

```bash
curl -X POST http://localhost:3000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{ "items": [ { "variant_id": 1, "quantity": 2 } ] }'
```

### Recording a simulated payment

```bash
curl -X POST http://localhost:3000/api/payments \
  -H 'Content-Type: application/json' \
  -d '{ "order_id": 1, "result": "success" }'
```

---

## Project structure

```
src/
├── main.ts                     # bootstrap: global pipe, filter, Swagger
├── app.module.ts
├── config/                     # typed config + fail-fast env validation (Joi)
├── common/                     # cross-cutting: base entity, DTOs, money, filter
│   ├── entities/base.entity.ts
│   ├── dto/                    # pagination query + paginated response envelope
│   ├── transformers/           # numeric <-> Decimal
│   ├── utils/money.util.ts
│   └── filters/                # uniform error envelope
├── database/
│   ├── data-source.ts          # shared TypeORM connection (app + CLI)
│   ├── database.module.ts
│   ├── migrations/             # hand-written, reviewable DDL
│   └── seeds/                  # declarative data + transactional seeder
└── modules/                    # one folder per bounded concern
    ├── categories/
    ├── attributes/             # dynamic EAV entities
    ├── products/               # entities, EAV query builder, presenter
    ├── orders/                 # transactional checkout
    ├── payments/               # simulated payment
    ├── users/                  # fixed customer
    └── health/
```

Each module keeps the standard NestJS layering: **controller** (HTTP) →
**service** (business rules) → **repository / DataSource** (persistence).
Response shaping lives in small **presenter** functions so services stay focused
and money is serialised in exactly one place.

---

## Database model

```
users
  └──< orders ──< order_items >── product_variants
                                       │
categories(*self)                      │
  └──< products ──< product_variants ──┤
         │              │              │
         │              └──< variant_attribute_values >── attribute_values >── attributes
         │              │
         └──< product_media >──┘         (media belongs to a product XOR a variant)

orders ──< payments
```

Highlights (full DDL in
[`src/database/migrations`](src/database/migrations), rationale in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)):

- **Products vs. variants** - a product is the catalogue item; a *variant* is the
  actual sellable unit with SKU, price and stock. Orders reference variants.
- **Dynamic attributes (EAV)** - `attributes` + `attribute_values`, linked to
  variants through `variant_attribute_values`. Adding *brand*, *style*, *width*,
  ... is inserting rows, not altering `products`.
- **Money** - `numeric(14,2)` columns, mapped to `decimal.js` in code. Money
  never touches a JS `number`.
- **Order snapshots** - `order_items` store `unit_price`, `product_name` and
  `sku` at purchase time so historical orders are immune to later catalogue
  changes.
- **Invariants in the database** - CHECK constraints for non-negative
  price/stock and "media has exactly one owner"; foreign keys with intentional
  `ON DELETE` behaviour; unique indexes on every natural key (slug, SKU,
  order number, transaction id).

---

## Why NestJS + TypeORM + PostgreSQL

**NestJS** was chosen because it gives an opinionated, modular structure out of
the box (DI, modules, pipes, guards, interceptors), which keeps a growing
codebase organised without hand-rolling a framework. Its first-class
`class-validator` integration makes request validation declarative, and
`@nestjs/swagger` produces the OpenAPI docs from the same DTOs - no drift
between code and docs. It is also the framework I'm most fluent in, which
matters for a 6-8 hour exercise.

**TypeORM** is the idiomatic ORM in the Nest ecosystem. Two properties made it
the right fit here specifically:

- **First-class migrations** - the spec requires migrations in the repo; TypeORM
  supports hand-written, reviewable migrations sharing the app's connection.
- **A real query builder** - the dynamic-attribute filter needs SQL composed at
  runtime (a correlated `EXISTS` per attribute). TypeORM's query builder
  expresses this cleanly; a schema-first ORM would fight it.

**PostgreSQL** was mandated, and it is a great match: `numeric` for exact money,
native `enum` types, rich indexing, and `SELECT ... FOR UPDATE` for the
row-level locking the checkout relies on.

`decimal.js` is used for all money arithmetic to avoid binary-float rounding
errors; `Joi` validates environment variables at boot so misconfiguration fails
fast and loudly.

A fuller comparison (incl. Prisma) is in [`docs/DECISIONS.md`](docs/DECISIONS.md).

---

## Key design decisions

- **Ordering is atomic and safe under concurrency.** The whole checkout runs in
  one transaction; each variant row is locked `FOR UPDATE` and processed in a
  deterministic id order to avoid deadlocks. Stock cannot go negative - enforced
  both in code and by a CHECK constraint.
- **Reservation model** - stock is decremented when the order is placed, not at
  payment. Simpler and correct for this scope; a real system would use a
  time-boxed reservation (see [scaling](#what-i-would-change-to-scale)).
- **Filtering happens at the variant level via `EXISTS`**, so products are never
  duplicated in results and offset pagination stays correct.
- **Integer primary keys** were chosen to match the API contract in the spec
  (`variant_id: 12`). See [scaling](#what-i-would-change-to-scale) for when I'd
  switch to UUIDs.

---

## Assumptions

- **Authentication is out of scope** (per the spec). Orders are attached to a
  single seeded "fixed user", resolved in one place
  ([`UsersService.getCurrentUser`](src/modules/users/users.service.ts)) so real
  auth is a drop-in later.
- **No real payment gateway.** `POST /api/payments` records the result the
  caller reports and transitions the order accordingly.
- **Media is URL-only** - no real file upload, as allowed by the spec.
- **Attribute values double as filter keys**, so they are stored in English
  lowercase (`green`, `velvet`) while attribute display names are in Persian.
  A production system would store localised labels separately.
- **Prices are whole-currency amounts** (Toman/IRT); the schema still uses
  `numeric(14,2)` to stay currency-agnostic.

---

## Implementation limitations & out-of-scope

Deliberately **not** implemented (out of scope per the spec): frontend, admin
panel, real payment gateway, real media upload, shipping, discount codes, full
authentication, microservices, and real deployment.

Trimmed to respect the 6-8 hour budget (all additive, none blocking):

- No admin write endpoints for catalogue management (data comes from the seed).
- A failed payment does not auto-restock the reserved items - it is left
  `pending` for a retry; releasing stock would be the next step.
- Cursor-based pagination and full-text search were left out in favour of the
  offset pagination the spec asks for.
- Rate limiting, auth guards and structured request logging are not wired up.

---

## What I would change to scale

- **Reservation with TTL** - move from "decrement on placement" to a reservation
  that expires if payment doesn't complete, with a background job releasing
  stock. Prevents inventory being locked by abandoned carts.
- **Read/write split & caching** - the product listing is read-heavy; a
  short-TTL cache (Redis) and a materialised "min variant price" column would cut
  the correlated sub-queries under load.
- **Keyset (cursor) pagination** for deep pages, which offset pagination handles
  poorly at scale.
- **UUID or ULID keys** to avoid enumerable ids and ease sharding/multi-region;
  the `BaseEntity` abstraction localises that change.
- **Outbox pattern for payments** - emit domain events (`OrderPaid`) reliably to
  downstream consumers (invoicing, notifications) instead of inline side effects.
- **Per-locale attribute labels** and an attribute *type* system (enum, number,
  boolean) to power richer, validated filters.
- **Observability** - structured logging, request tracing and metrics, plus a
  proper `/health` readiness split for orchestration.
