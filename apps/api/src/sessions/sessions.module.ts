import { Module } from '@nestjs/common';
import { ClimbsModule } from '../climbs/climbs.module.js';
import { SessionsController, TicksController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [ClimbsModule],
  controllers: [SessionsController, TicksController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
