import { Module } from '@nestjs/common';
import { StorageService } from '../common/storage.service';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

@Module({
  controllers: [PortalController],
  providers: [PortalService, StorageService],
})
export class PortalModule {}
