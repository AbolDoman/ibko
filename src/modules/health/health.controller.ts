import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

/**
 * Liveness/readiness probe. Verifies the process is up and the database is
 * reachable — enough for Docker/Compose health checks and load balancers.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Service and database health check' })
  async check() {
    await this.dataSource.query('SELECT 1');
    return { status: 'ok', database: 'up', timestamp: new Date().toISOString() };
  }
}
