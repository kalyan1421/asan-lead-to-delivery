import { Module } from '@nestjs/common';
import { StorageService } from '../common/storage.service';
import { SowController } from './sow.controller';
import { SowService } from './sow.service';

@Module({
  controllers: [SowController],
  providers: [SowService, StorageService],
})
export class SowModule {}
