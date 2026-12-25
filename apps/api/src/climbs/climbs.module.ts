import { Module } from '@nestjs/common';
import { AscentService } from './ascent.service.js';
import { ClimbsController } from './climbs.controller.js';
import { ClimbsService } from './climbs.service.js';

@Module({
  controllers: [ClimbsController],
  providers: [ClimbsService, AscentService],
  exports: [ClimbsService, AscentService],
})
export class ClimbsModule {}
