# Architecture

## Overview

A modular NestJS monolith. Each domain concern is a self-contained module with
the standard layering:

```
HTTP request
   │
   ▼
Controller ──► Service ──► Repository / DataSource ──► PostgreSQL
   │              │
   │              └── Presenter (entity → response shape, money formatting)
   ▼
ValidationPipe (class-validator)         HttpExceptionFilter (uniform errors)
```

- **Controllers** only deal with HTTP: routing, param binding, status codes.
- **Services** hold business rules and own transactions.
- **Presenters** are pure functions mapping entities to response objects, so
  money serialisation and "active-only" rules live in one place.
- **DTOs** validate and document input; the `ValidationPipe` is global.
- A global **exception filter** normalises every error into one JSON envelope.

## Entity-relationship diagram

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    CATEGORIES ||--o{ CATEGORIES : "parent of"
    CATEGORIES ||--o{ PRODUCTS : contains
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "has"
    PRODUCTS ||--o{ PRODUCT_MEDIA : "has"
    PRODUCT_VARIANTS ||--o{ PRODUCT_MEDIA : "has"
    PRODUCT_VARIANTS ||--o{ VARIANT_ATTRIBUTE_VALUES : "tagged with"
    ATTRIBUTES ||--o{ ATTRIBUTE_VALUES : "defines"
    ATTRIBUTE_VALUES ||--o{ VARIANT_ATTRIBUTE_VALUES : "used by"
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "ordered as"
    ORDERS ||--o{ PAYMENTS : "settled by"

    PRODUCT_VARIANTS {
        int id PK
        int product_id FK
        string sku UK
        numeric price
        int stock
        bool is_active
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int variant_id FK
        string product_name
        string sku
        int quantity
        numeric unit_price
        numeric line_total
    }
```

## The dynamic-attribute filter, explained

`GET /api/products?color=green&material=velvet&in_stock=true` becomes,
conceptually:

```sql
SELECT product.id
FROM products product
LEFT JOIN categories category ON category.id = product.category_id
WHERE product.is_active = true
  AND EXISTS (
    SELECT 1 FROM product_variants variant
    WHERE variant.product_id = product.id
      AND variant.is_active = true
      AND variant.stock > 0
      AND EXISTS ( -- color = green
        SELECT 1 FROM variant_attribute_values vav
        JOIN attribute_values av ON av.id = vav.attribute_value_id
        JOIN attributes a ON a.id = av.attribute_id
        WHERE vav.variant_id = variant.id AND a.code = 'color' AND av.value = 'green')
      AND EXISTS ( -- material = velvet
        SELECT 1 FROM variant_attribute_values vav
        JOIN attribute_values av ON av.id = vav.attribute_value_id
        JOIN attributes a ON a.id = av.attribute_id
        WHERE vav.variant_id = variant.id AND a.code = 'material' AND av.value = 'velvet')
  )
ORDER BY <min variant price | created_at>
LIMIT :limit OFFSET :offset;
```

All variant-level predicates (price, stock, every attribute) apply to the **same
variant**, which matches shopper intent: *"a single buyable unit that is green
AND velvet AND in stock."* Because the constraint is an `EXISTS`, each product
appears at most once, so offset pagination and counts are exact.

Listing is a two-step query: first resolve the ordered page of product **ids**,
then hydrate the full object graph for just those ids. This sidesteps the
row-multiplication and ordering pitfalls of paginating over joined collections.

## Checkout flow

```mermaid
sequenceDiagram
    participant C as Client
    participant O as OrdersService
    participant DB as PostgreSQL

    C->>O: POST /api/orders { items }
    O->>O: validate + aggregate duplicate lines
    O->>DB: BEGIN
    loop each variant (ascending id)
        O->>DB: SELECT ... FOR UPDATE (lock variant)
        O->>O: check active + sufficient stock
        O->>DB: UPDATE stock = stock - qty
    end
    O->>DB: INSERT order + order_items (snapshots)
    O->>DB: COMMIT
    O-->>C: 201 { order, items, totalAmount }
```

If any check fails, the transaction rolls back and no stock is touched. Payment
is a separate call (`POST /api/payments`) that locks the order row, records the
result and transitions `status` / `payment_status`.

## Error handling

Every error leaves the app as:

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "Insufficient stock for variant 3 (requested 5, available 2)",
  "path": "/api/orders",
  "timestamp": "2026-07-18T10:00:00.000Z"
}
```

Business rules map to precise status codes: `400` (payload validation),
`404` (missing order/product), `409` (stock conflict, already-paid),
`422` (unknown/inactive variant). Unexpected errors are logged with a stack and
returned as a generic `500` - internals are never leaked.
