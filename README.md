# Furniture Store API

A small backend for a furniture / decoration shop, built with NestJS, TypeScript,
PostgreSQL and TypeORM. It covers the catalogue (products with sellable variants,
dynamic attributes and media), placing orders with real stock control, and a
simulated payment step.

The main idea in the domain: a `Product` (say the "Verona" sofa) isn't sold
directly. What you actually sell is a `ProductVariant` - a specific combination
like green / velvet / 3-seat, each with its own SKU, price and stock. Attributes
such as color, material or size are stored as data (not columns), so adding
"brand" or "width" later is just inserting rows.

## Running it

The whole thing runs with Docker Compose. You only need Docker installed.

```bash
cp .env.example .env
docker compose up --build
```

That starts Postgres and the API. On boot the API container runs the migrations
and then seeds the sample data automatically (you can skip the seed with
`RUN_SEED=false`). The `api` service waits until Postgres is healthy first, so
you don't hit a start-order race.

Once it's up:

- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Health check: `http://localhost:3000/api/health`

If you'd rather run the app on your machine and only Postgres in Docker:

```bash
docker compose up -d postgres
cp .env.example .env      # edit DB_* if your Postgres is elsewhere
npm install
npm run migration:run
npm run seed
npm run start:dev
```

## Migrations

I don't use `synchronize` anywhere - it's `false` in every environment and
everything goes through a migration under `src/database/migrations`. The first
migration creates the whole schema by hand so the DDL (enums, foreign keys, check
constraints, indexes) is explicit instead of generated.

```bash
npm run migration:run       # apply
npm run migration:revert     # undo the last one
npm run migration:generate src/database/migrations/SomeName   # generate from entity changes
```

The app and the TypeORM CLI share the same connection file
(`src/database/data-source.ts`), so migrations always run against the same setup
the app uses.

## Sample data

```bash
npm run seed
```

The seeder wipes the catalogue tables and reloads inside one transaction, so you
can run it as many times as you want and always get the same ids. It creates:

- one fixed customer (orders are attached to it, see Assumptions)
- 4 categories: sofa, table, chair, lighting
- 3 attributes (color, material, size) with their values
- 5 products / 10 variants, with sample image and video URLs
- one out-of-stock variant (`VER-GRN-VLV-2S`)
- one inactive variant (`ARI-CRM-LIN`) so you can see the active-only filtering

## Tests

```bash
npm test           # unit tests, no database needed
npm run test:e2e   # full HTTP flow, needs Postgres running
```

The unit tests focus on the parts that actually carry risk: order total
calculation, stock control, rejecting invalid or inactive variants, merging
duplicate lines, and the payment state transitions. They run the real services
against a fake `EntityManager`, so there's no database dependency but the code
path is the production one.

The e2e test (`test/products-and-checkout.e2e-spec.ts`) boots the app against a
real database, seeds it, and walks through listing, filtering, ordering (with the
stock going down) and payment, including the failure cases. Run
`docker compose up -d postgres` before it.

## The endpoints

Base path is `/api`. Swagger has the full, live reference at `/api/docs`.

| Method & path            | What it does                                        |
| ------------------------ | --------------------------------------------------- |
| `GET /api/products`      | product list with filters, sorting, pagination      |
| `GET /api/products/:id`  | one product with its variants, attributes and media |
| `POST /api/orders`       | place an order                                      |
| `GET /api/orders/:id`    | read an order                                       |
| `POST /api/payments`     | record the result of a simulated payment            |
| `GET /api/categories`    | list categories                                     |
| `GET /api/health`        | is the app + DB alive                               |

The product list supports everything the spec asked for:

```
GET /api/products?category=sofa&color=green&min_price=1000&max_price=20000000&in_stock=true&sort=price&order=asc
```

`page`/`limit` for pagination, `category` (slug), `min_price`/`max_price`,
`in_stock=true`, and `sort` (`price` or `created_at`) with `order`. Any query
param that isn't one of those is treated as a dynamic attribute filter, e.g.
`color=green` or `material=velvet`.

One thing worth pointing out: the price, stock and attribute filters all apply to
the *same* variant. So `?color=green&material=velvet&in_stock=true` returns
products that have one buyable variant which is green **and** velvet **and** in
stock - which is what a shopper actually means.

Placing an order:

```bash
curl -X POST http://localhost:3000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{ "items": [ { "variant_id": 1, "quantity": 2 } ] }'
```

Reporting a payment result:

```bash
curl -X POST http://localhost:3000/api/payments \
  -H 'Content-Type: application/json' \
  -d '{ "order_id": 1, "result": "success" }'
```

## Project layout

```
src/
  main.ts                 app bootstrap (global validation, error filter, Swagger)
  config/                 typed config + env validation with Joi
  common/                 shared bits: base entity, pagination DTOs, money, error filter
  database/
    data-source.ts        one connection definition for app + CLI
    migrations/           the schema
    seeds/                sample data + the seeder
  modules/
    categories/
    attributes/           the dynamic attribute entities
    products/             entities, the filtering query, response mapping
    orders/               the checkout logic
    payments/
    users/                the fixed customer
    health/
```

Each module keeps the usual controller -> service -> repository split. I moved the
"entity to JSON" mapping into small presenter files so the services stay about
data and rules, and so money gets formatted in one place instead of scattered
around.

## Database model

The tables and how they connect:

- `categories` - self-referencing (`parent_id`) so it can become a tree later
- `products` - belongs to a category, has many variants and media
- `product_variants` - the sellable unit: SKU, price, stock, active flag
- `attributes` + `attribute_values` - the dynamic characteristics
- `variant_attribute_values` - join table linking a variant to its values
- `product_media` - image/video for either a product or a variant (URL only)
- `orders` + `order_items` - the order and its lines
- `payments` - the simulated payment records
- `users` - the customer

A few decisions baked into the schema:

- Money is `numeric(14,2)` and handled as `decimal.js` in code, never a JS number.
- Order items store `unit_price`, `product_name` and `sku` as they were at
  purchase time, so an old order still reads correctly if prices change later.
- Check constraints guard the invariants: stock and price can't go negative, and
  a media row must belong to exactly one owner (a product or a variant, not both).

There's an ERD and the checkout sequence in `docs/ARCHITECTURE.md`, and the
reasoning behind the bigger technology choices in `docs/DECISIONS.md`.

## Why NestJS / TypeORM / PostgreSQL

NestJS is the stack I'm most productive in, and its structure (modules, DI, pipes,
validation) keeps a project like this tidy without much ceremony. Validation is
declarative with `class-validator`, and the Swagger docs come from the same DTOs
so they don't drift.

I went with TypeORM over Prisma mainly because of the dynamic attribute filter:
it needs SQL built at runtime (an `EXISTS` per requested attribute), and TypeORM's
query builder handles that cleanly. TypeORM's migrations also fit the "migrations
in the repo" requirement well. Postgres was required anyway, and it's a good match
here - `numeric` for exact money, native enums, and `SELECT ... FOR UPDATE` for
the row locking the checkout relies on.

## Assumptions

- No authentication (out of scope). Orders go to a single seeded user, resolved in
  one place (`UsersService.getCurrentUser`), so real auth would only touch that.
- No real payment gateway. `POST /api/payments` just records the success/failed
  result the caller sends and moves the order along.
- Media is URL only, no real upload - as the spec allowed.
- Attribute values are stored in English lowercase because they double as the
  filter keys (`?color=green`); the display names are Persian.
- Prices are whole Toman amounts, but the columns are `numeric(14,2)` to stay
  currency-agnostic.

## Limitations / what I left out

Out of scope by the spec and not done: frontend, admin panel, real gateway, real
file upload, shipping, discount codes, full auth, microservices, deployment.

Things I trimmed to keep within the time budget (none of them blocking):

- No admin write endpoints - the catalogue comes from the seed.
- A failed payment doesn't put stock back; the order just stays unpaid for a
  retry. Releasing stock would be the next step.
- Offset pagination only (the spec asked for it); no cursor pagination or search.
- No rate limiting or auth guards, since there's no auth.

## If this needed to scale

- Move stock from "decrement on order" to a real reservation with a TTL and a job
  that releases abandoned ones, so unpaid carts don't hold inventory.
- Cache the product listing (it's read-heavy) and consider a stored "min variant
  price" column so sorting by price doesn't need the sub-query each time.
- Switch to keyset/cursor pagination for deep pages.
- Move to UUID/ULID ids to avoid enumerable ids and make sharding easier - the
  `BaseEntity` keeps that to a small change.
- Emit order/payment events through an outbox instead of doing side effects inline,
  once there are downstream consumers (invoicing, notifications).
