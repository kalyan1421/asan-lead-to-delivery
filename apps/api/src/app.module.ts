import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { QueueModule } from './common/queue.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { HealthModule } from './health/health.module';
import { NotificationsModule } from './notifications/notifications.module';
import { LeadsModule } from './leads/leads.module';
import { FollowupsModule } from './followups/followups.module';
import { RemindersModule } from './reminders/reminders.module';
import { ReportsModule } from './reports/reports.module';
import { ClientsModule } from './clients/clients.module';
import { DealsModule } from './deals/deals.module';
import { SowModule } from './sow/sow.module';
import { TechModule } from './delivery-tech/tech.module';
import { DmModule } from './delivery-dm/dm.module';
import { CalendarModule } from './calendar/calendar.module';
import { PortalModule } from './portal/portal.module';
import { PackagesModule } from './packages/packages.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    QueueModule,
    AuthModule,
    NotificationsModule,
    UsersModule,
    HealthModule,
    LeadsModule,
    FollowupsModule,
    RemindersModule,
    ReportsModule,
    ClientsModule,
    DealsModule,
    SowModule,
    TechModule,
    DmModule,
    CalendarModule,
    PortalModule,
    PackagesModule,
  ],
})
export class AppModule {}
