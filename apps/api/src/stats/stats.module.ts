import { Module } from '@nestjs/common';
import { ClimbsModule } from '../climbs/climbs.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { StatsController } from './stats.controller.js';
import { StatsService } from './stats.service.js';

@Module({
  imports: [ClimbsModule, SessionsModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
