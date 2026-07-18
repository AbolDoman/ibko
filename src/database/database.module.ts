import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DatabaseConfig } from 'src/config/configuration';
import { dataSourceOptions } from './data-source';

/**
 * Wires TypeORM into Nest using validated config. Connection options are shared
 * with the CLI `DataSource` (see `data-source.ts`); here we only override the
 * values that legitimately differ between the runtime and the CLI (host/creds
 * come from `ConfigService`, everything structural stays identical).
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions => {
        const db = configService.getOrThrow<DatabaseConfig>('database');
        return {
          ...dataSourceOptions,
          host: db.host,
          port: db.port,
          username: db.username,
          password: db.password,
          database: db.name,
          synchronize: db.synchronize,
          logging: db.logging,
        } as TypeOrmModuleOptions;
      },
    }),
  ],
})
export class DatabaseModule {}
