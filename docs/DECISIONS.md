# Technology & design decisions

This document records the notable choices made building the API, the
alternatives considered, and why the chosen option won. It is meant to support
the technical discussion after delivery.

## 1. Framework - NestJS

**Chosen:** NestJS (TypeScript).

**Alternatives considered:** Express/Fastify by hand, AdonisJS.

**Why:** NestJS provides structure that pays off as the codebase grows -
dependency injection, modules, pipes, filters - without hand-building a
framework. Request validation is declarative via `class-validator`, and Swagger
is generated from the same DTOs, so docs never drift from code. A bare
Express app would mean reinventing all of this; the trade-off is a slightly
heavier runtime, which is irrelevant for this domain.

## 2. ORM - TypeORM vs Prisma

**Chosen:** TypeORM.

**Prisma** has excellent DX and type-safety, but two things pushed me to
TypeORM for *this* task:

1. **Runtime-composed SQL.** The dynamic-attribute filter builds a correlated
   `EXISTS` sub-query per requested attribute. TypeORM's query builder expresses
   this naturally; Prisma's query API is less suited to arbitrary, data-driven
   predicates and would push me toward `$queryRaw`.
2. **Migrations.** The spec requires migrations in the repo. TypeORM supports
   hand-written, reviewable migrations that share the app's exact connection
   definition.

**Trade-off accepted:** TypeORM's types are weaker than Prisma's, and its
`numeric` columns surface as strings - handled deliberately with a `Decimal`
transformer.

## 3. Money representation - `numeric` + decimal.js

**Chosen:** PostgreSQL `numeric(14,2)`, mapped to `decimal.js` in code, serialised
as fixed-scale strings in responses.

**Alternatives:** floating-point (`float8`/JS `number`) - rejected outright,
`0.1 + 0.2 !== 0.3` is unacceptable for money. Integer minor units (store Rial as
`bigint`) - valid and slightly faster, but adds scale bookkeeping everywhere and
Iranian prices are whole amounts anyway. `numeric` + `decimal.js` keeps the
domain readable and currency-agnostic while staying exact.

## 4. Primary keys - integer identity

**Chosen:** auto-increment `integer`.

**Why:** the API contract in the spec uses integer ids (`variant_id: 12`,
`/products/{id}`). Matching that contract exactly was the priority.

**Trade-off:** integer ids are enumerable and awkward to shard. The `BaseEntity`
abstraction means switching to UUID/ULID later touches one file plus a migration.

## 5. Dynamic attributes - EAV (Attribute / AttributeValue)

**Chosen:** an Entity-Attribute-Value model: `attributes` +
`attribute_values`, linked to variants by a join table.

**Alternatives:** a JSONB column on the product/variant. JSONB is flexible but
weaker for constrained, indexable, shared vocabularies ("show me every distinct
colour") and referential integrity. The spec explicitly wants new attributes
(brand, style, width...) *without* schema changes and expects to filter on them,
which is exactly what EAV with proper indexes gives. JSONB remains a reasonable
alternative and is noted for discussion.

## 6. Order stock control - transaction + pessimistic lock

**Chosen:** a single transaction that locks each variant row `FOR UPDATE`,
validates, decrements stock, and writes the order + items atomically. Variants
are locked in ascending id order to avoid deadlocks between concurrent
checkouts. A CHECK constraint (`stock >= 0`) is the last line of defence.

**Alternative:** optimistic locking (a `version` column, retry on conflict).
Lower contention cost, but pessimistic locking is simpler to reason about and
correct for the expected low-contention volume here.

## 7. Stock timing - reserve on placement

**Chosen:** decrement stock when the order is created (reservation model),
before payment.

**Trade-off:** an abandoned/unpaid order holds stock. Documented in the README
as the first thing I'd change for scale (reservation with TTL + release job).

## 8. Schema management - migrations only, never `synchronize`

`synchronize` is `false` in every environment. The schema is owned by explicit
migrations so production data is never at the mercy of entity-diffing.

## 9. Configuration - validated at boot (Joi)

Environment variables are validated by a Joi schema at startup. Misconfiguration
fails immediately with a clear message rather than surfacing as a confusing
runtime error later.
