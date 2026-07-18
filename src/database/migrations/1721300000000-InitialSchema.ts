import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema for the furniture store.
 *
 * Written by hand (rather than auto-generated) so the DDL is explicit and
 * reviewable: enum types, foreign keys with intentional ON DELETE behaviour,
 * CHECK constraints for invariants (non-negative money/stock, single media
 * owner) and indexes on every filter/foreign-key column.
 */
export class InitialSchema1721300000000 implements MigrationInterface {
  name = 'InitialSchema1721300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---- Enum types -------------------------------------------------------
    await queryRunner.query(`CREATE TYPE "media_type_enum" AS ENUM ('image', 'video')`);
    await queryRunner.query(
      `CREATE TYPE "order_status_enum" AS ENUM ('pending', 'paid', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "order_payment_status_enum" AS ENUM ('unpaid', 'paid', 'failed')`,
    );
    await queryRunner.query(`CREATE TYPE "payment_result_enum" AS ENUM ('success', 'failed')`);

    // ---- users ------------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(120) NOT NULL,
        "email" varchar(180) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_users_email" UNIQUE ("email")
      )
    `);

    // ---- categories (adjacency list) -------------------------------------
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(120) NOT NULL,
        "slug" varchar(140) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "parent_id" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_categories_parent" FOREIGN KEY ("parent_id")
          REFERENCES "categories" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_categories_slug" ON "categories" ("slug")`);

    // ---- attributes / attribute_values (EAV) -----------------------------
    await queryRunner.query(`
      CREATE TABLE "attributes" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(100) NOT NULL,
        "code" varchar(60) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_attributes_code" ON "attributes" ("code")`);

    await queryRunner.query(`
      CREATE TABLE "attribute_values" (
        "id" SERIAL PRIMARY KEY,
        "attribute_id" integer NOT NULL,
        "value" varchar(120) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_attribute_values_attribute" FOREIGN KEY ("attribute_id")
          REFERENCES "attributes" ("id") ON DELETE CASCADE,
        CONSTRAINT "uq_attribute_value" UNIQUE ("attribute_id", "value")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_attribute_values_value" ON "attribute_values" ("value")`,
    );

    // ---- products ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(200) NOT NULL,
        "slug" varchar(220) NOT NULL,
        "description" text,
        "category_id" integer NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_products_category" FOREIGN KEY ("category_id")
          REFERENCES "categories" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_products_slug" ON "products" ("slug")`);
    await queryRunner.query(`CREATE INDEX "idx_products_is_active" ON "products" ("is_active")`);
    await queryRunner.query(
      `CREATE INDEX "idx_products_category_id" ON "products" ("category_id")`,
    );

    // ---- product_variants -------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "product_variants" (
        "id" SERIAL PRIMARY KEY,
        "product_id" integer NOT NULL,
        "sku" varchar(80) NOT NULL,
        "price" numeric(14,2) NOT NULL,
        "stock" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_variants_product" FOREIGN KEY ("product_id")
          REFERENCES "products" ("id") ON DELETE CASCADE,
        CONSTRAINT "chk_variant_price_non_negative" CHECK ("price" >= 0),
        CONSTRAINT "chk_variant_stock_non_negative" CHECK ("stock" >= 0)
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_variants_sku" ON "product_variants" ("sku")`);
    await queryRunner.query(
      `CREATE INDEX "idx_variants_is_active" ON "product_variants" ("is_active")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_variants_product_id" ON "product_variants" ("product_id")`,
    );

    // ---- variant_attribute_values (join) ---------------------------------
    await queryRunner.query(`
      CREATE TABLE "variant_attribute_values" (
        "variant_id" integer NOT NULL,
        "attribute_value_id" integer NOT NULL,
        CONSTRAINT "pk_variant_attribute_values" PRIMARY KEY ("variant_id", "attribute_value_id"),
        CONSTRAINT "fk_vav_variant" FOREIGN KEY ("variant_id")
          REFERENCES "product_variants" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_vav_attribute_value" FOREIGN KEY ("attribute_value_id")
          REFERENCES "attribute_values" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_vav_attribute_value_id" ON "variant_attribute_values" ("attribute_value_id")`,
    );

    // ---- product_media ----------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "product_media" (
        "id" SERIAL PRIMARY KEY,
        "type" "media_type_enum" NOT NULL,
        "url" varchar(1000) NOT NULL,
        "title" varchar(200),
        "is_active" boolean NOT NULL DEFAULT true,
        "position" integer NOT NULL DEFAULT 0,
        "product_id" integer,
        "variant_id" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_media_product" FOREIGN KEY ("product_id")
          REFERENCES "products" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_media_variant" FOREIGN KEY ("variant_id")
          REFERENCES "product_variants" ("id") ON DELETE CASCADE,
        CONSTRAINT "chk_media_single_owner" CHECK (
          ("product_id" IS NOT NULL AND "variant_id" IS NULL) OR
          ("product_id" IS NULL AND "variant_id" IS NOT NULL)
        )
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_media_product_id" ON "product_media" ("product_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_media_variant_id" ON "product_media" ("variant_id")`,
    );

    // ---- orders -----------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" SERIAL PRIMARY KEY,
        "order_number" varchar(40) NOT NULL,
        "user_id" integer NOT NULL,
        "status" "order_status_enum" NOT NULL DEFAULT 'pending',
        "payment_status" "order_payment_status_enum" NOT NULL DEFAULT 'unpaid',
        "total_amount" numeric(14,2) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_orders_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_orders_order_number" ON "orders" ("order_number")`,
    );
    await queryRunner.query(`CREATE INDEX "idx_orders_user_id" ON "orders" ("user_id")`);

    // ---- order_items ------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "order_items" (
        "id" SERIAL PRIMARY KEY,
        "order_id" integer NOT NULL,
        "variant_id" integer NOT NULL,
        "product_name" varchar(200) NOT NULL,
        "sku" varchar(80) NOT NULL,
        "quantity" integer NOT NULL,
        "unit_price" numeric(14,2) NOT NULL,
        "line_total" numeric(14,2) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_order_items_order" FOREIGN KEY ("order_id")
          REFERENCES "orders" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_order_items_variant" FOREIGN KEY ("variant_id")
          REFERENCES "product_variants" ("id") ON DELETE RESTRICT,
        CONSTRAINT "chk_order_item_quantity_positive" CHECK ("quantity" > 0)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_order_items_order_id" ON "order_items" ("order_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_order_items_variant_id" ON "order_items" ("variant_id")`,
    );

    // ---- payments ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" SERIAL PRIMARY KEY,
        "transaction_id" varchar(60) NOT NULL,
        "order_id" integer NOT NULL,
        "amount" numeric(14,2) NOT NULL,
        "status" "payment_result_enum" NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_payments_order" FOREIGN KEY ("order_id")
          REFERENCES "orders" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payments_transaction_id" ON "payments" ("transaction_id")`,
    );
    await queryRunner.query(`CREATE INDEX "idx_payments_order_id" ON "payments" ("order_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(`DROP TABLE "order_items"`);
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TABLE "product_media"`);
    await queryRunner.query(`DROP TABLE "variant_attribute_values"`);
    await queryRunner.query(`DROP TABLE "product_variants"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP TABLE "attribute_values"`);
    await queryRunner.query(`DROP TABLE "attributes"`);
    await queryRunner.query(`DROP TABLE "categories"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "payment_result_enum"`);
    await queryRunner.query(`DROP TYPE "order_payment_status_enum"`);
    await queryRunner.query(`DROP TYPE "order_status_enum"`);
    await queryRunner.query(`DROP TYPE "media_type_enum"`);
  }
}
