/**
 * Typed application configuration, grouped by concern. Consumed through
 * `ConfigService` so no part of the codebase reads `process.env` directly.
 */
export interface AppConfig {
  env: string;
  port: number;
  apiPrefix: string;
  defaultCurrency: string;
}

export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  name: string;
  synchronize: boolean;
  logging: boolean;
}

export default () => ({
  app: {
    env: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.APP_PORT ?? '3000', 10),
    apiPrefix: process.env.API_PREFIX ?? 'api',
    defaultCurrency: process.env.DEFAULT_CURRENCY ?? 'IRT',
  } satisfies AppConfig,
  database: {
    host: process.env.DB_HOST as string,
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME as string,
    password: process.env.DB_PASSWORD as string,
    name: process.env.DB_NAME as string,
    synchronize: process.env.DB_SYNCHRONIZE === 'true',
    logging: process.env.DB_LOGGING === 'true',
  } satisfies DatabaseConfig,
});
