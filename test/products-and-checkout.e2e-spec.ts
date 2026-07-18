import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { AppModule } from 'src/app.module';
import { DatabaseSeeder } from 'src/database/seeds/seeder';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';

/**
 * Full-stack flow test. Requires a reachable PostgreSQL (see README:
 * `docker compose up -d postgres` then `npm run test:e2e`). It migrates and
 * seeds a fresh schema, then drives the real HTTP endpoints end to end.
 */
describe('Products & checkout (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    dataSource = app.get(DataSource);
    await dataSource.runMigrations();
    await new DatabaseSeeder(dataSource).run();
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('lists products with pagination metadata', async () => {
    const res = await request(app.getHttpServer()).get('/api/products').expect(200);

    expect(res.body.meta.totalItems).toBeGreaterThanOrEqual(5);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data[0]).toHaveProperty('priceRange');
  });

  it('filters by category and a dynamic attribute', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/products?category=sofa&color=green')
      .expect(200);

    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(
      res.body.data.every((p: { category: { slug: string } }) => p.category.slug === 'sofa'),
    ).toBe(true);
  });

  it('returns full product detail with variants and media', async () => {
    const list = await request(app.getHttpServer()).get('/api/products?category=sofa').expect(200);
    const productId = list.body.data[0].id;

    const res = await request(app.getHttpServer()).get(`/api/products/${productId}`).expect(200);

    expect(res.body).toHaveProperty('variants');
    expect(res.body.variants.length).toBeGreaterThanOrEqual(1);
    expect(res.body).toHaveProperty('media');
  });

  it('places an order, reduces stock, then completes a simulated payment', async () => {
    const variant = await findVariantBySku(dataSource, 'VER-GRN-VLV-3S');
    const stockBefore = variant.stock;

    const order = await request(app.getHttpServer())
      .post('/api/orders')
      .send({ items: [{ variant_id: variant.id, quantity: 2 }] })
      .expect(201);

    expect(order.body.status).toBe('pending');
    expect(order.body.paymentStatus).toBe('unpaid');
    expect(order.body.totalAmount).toBeDefined();

    const after = await findVariantBySku(dataSource, 'VER-GRN-VLV-3S');
    expect(after.stock).toBe(stockBefore - 2);

    const payment = await request(app.getHttpServer())
      .post('/api/payments')
      .send({ order_id: order.body.id, result: 'success' })
      .expect(201);

    expect(payment.body.order.status).toBe('paid');
    expect(payment.body.order.paymentStatus).toBe('paid');
  });

  it('rejects ordering an out-of-stock variant with 409', async () => {
    const variant = await findVariantBySku(dataSource, 'VER-GRN-VLV-2S'); // seeded with stock 0

    await request(app.getHttpServer())
      .post('/api/orders')
      .send({ items: [{ variant_id: variant.id, quantity: 1 }] })
      .expect(409);
  });

  it('rejects a malformed order payload with 400', async () => {
    await request(app.getHttpServer()).post('/api/orders').send({ items: [] }).expect(400);
  });
});

async function findVariantBySku(dataSource: DataSource, sku: string) {
  const row = await dataSource.query<{ id: number; stock: number }[]>(
    'SELECT id, stock FROM product_variants WHERE sku = $1',
    [sku],
  );
  return row[0];
}
