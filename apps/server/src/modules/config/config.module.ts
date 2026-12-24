import { Module } from '@nestjs/common';
import { ConfigController } from './config.controller';
import { ConfigService } from './config.service';
import { StorageConfigController } from './storage-config.controller';
import { StorageConfigService } from './storage-config.service';
import { DatabaseModule } from '@/core/database/database.module';
import { LoggerModule } from '@/core/logger/logger.module';

@Module({
  imports: [DatabaseModule, LoggerModule],
  controllers: [ConfigController, StorageConfigController],
  providers: [ConfigService, StorageConfigService],
  exports: [ConfigService, StorageConfigService],
})
export class ConfigModule {}
