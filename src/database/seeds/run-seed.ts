import { Logger } from '@nestjs/common';
import dataSource from '../data-source';
import { DatabaseSeeder } from './seeder';

/**
 * Standalone entry point for `npm run seed`. Initialises the shared DataSource,
 * runs the seeder and exits with a non-zero code on failure so CI/Docker can
 * detect a broken seed.
 */
async function bootstrap() {
  const logger = new Logger('Seed');
  await dataSource.initialize();
  try {
    await new DatabaseSeeder(dataSource).run();
  } finally {
    await dataSource.destroy();
  }
  logger.log('Done.');
}

bootstrap().catch((error) => {
  const logger = new Logger('Seed');
  logger.error('Seeding failed', error instanceof Error ? error.stack : String(error));
  process.exit(1);
});
