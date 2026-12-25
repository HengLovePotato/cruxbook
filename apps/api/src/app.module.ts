import './database/pg-types.js';
import { type DynamicModule, Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { ClimbsModule } from './climbs/climbs.module.js';
import type { AppConfig } from './config/config.js';
import { ConfigModule } from './config/config.module.js';
import { dataSourceOptions } from './database/data-source.js';
import { GradesController } from './grades/grades.controller.js';
import { HealthController } from './health/health.controller.js';
import { LocationsModule } from './locations/locations.module.js';
import { SessionsModule } from './sessions/sessions.module.js';
import { StatsModule } from './stats/stats.module.js';

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register(config),
        TypeOrmModule.forRoot(dataSourceOptions(config.databaseUrl)),
        // Applied only to login and register (see AuthController).
        ThrottlerModule.forRoot([{ name: 'auth', ttl: 60_000, limit: config.authRateLimit }]),
        AuthModule,
        LocationsModule,
        ClimbsModule,
        SessionsModule,
        StatsModule,
      ],
      controllers: [HealthController, GradesController],
    };
  }
}
