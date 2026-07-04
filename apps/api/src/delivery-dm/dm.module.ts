import { Module } from '@nestjs/common';
import { DmController, SocialAccountsController } from './dm.controller';
import { DmService } from './dm.service';

@Module({
  controllers: [DmController, SocialAccountsController],
  providers: [DmService],
})
export class DmModule {}
