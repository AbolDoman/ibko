import 'reflect-metadata';
import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';

/**
 * Single source of truth for TypeORM connection options.
 *
 * The same options object is used in two places:
 *  - the Nest runtime (via `TypeOrmModule`, see `database.module.ts`), and
 *  - the TypeORM CLI for generating and running migrations.
 *
 * Keeping them in sync avoids the classic "migrations ran against a different
 * schema than the app expects" problem.
 */
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME ?? 'furniture',
  password: process.env.DB_PASSWORD ?? 'furniture_secret',
  database: process.env.DB_NAME ?? 'furniture_store',
  // Entities and migrations are matched by glob so new files are picked up
  // without touching this file.
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  // Schema is never auto-synced; every change goes through a reviewed migration.
  synchronize: false,
  logging: process.env.DB_LOGGING === 'true',
};

const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
