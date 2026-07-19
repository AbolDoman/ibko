import { Logger } from '@nestjs/common';
import dataSource from '../data-source';
import { DatabaseSeeder } from './seeder';

// Entry point for `npm run seed`.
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
