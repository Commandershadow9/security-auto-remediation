import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import configuration from './common/config/configuration';
import { ScannerModule } from './modules/scanner/scanner.module';
import { AIModule } from './modules/ai/ai.module';
import { FixGeneratorModule } from './modules/fix-generator/fix-generator.module';
import { GitModule } from './modules/git/git.module';
import { KubernetesModule } from './modules/kubernetes/kubernetes.module';
import { DiscordModule } from './modules/discord/discord.module';
import { RemediationModule } from './modules/remediation/remediation.module';
import { AuditModule } from './modules/audit/audit.module';
import { ApprovalModule } from './modules/approval/approval.module';
import { HealthController } from './common/controllers/health.controller';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env.local', '.env'],
    }),

    // Database
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.get<string>('DATABASE_URL'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: configService.get<string>('NODE_ENV') === 'development',
        logging: configService.get<string>('NODE_ENV') === 'development',
        autoLoadEntities: true,
        poolSize: configService.get<number>('DATABASE_POOL_MAX', 10),
      }),
      inject: [ConfigService],
    }),

    // BullMQ (Redis Queue)
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: configService.get<number>('REDIS_PORT', 6379),
          password: configService.get<string>('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),

    // Feature Modules
    ScannerModule,
    AIModule,
    FixGeneratorModule,
    GitModule,
    KubernetesModule,
    DiscordModule,
    RemediationModule,
    AuditModule,
    ApprovalModule,
  ],
  controllers: [HealthController],
  providers: [],
})
export class AppModule {}
