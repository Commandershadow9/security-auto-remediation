import { Module } from '@nestjs/common';
import { DockerfileUpdaterService } from './services/dockerfile-updater.service';
import { PackageUpdaterService } from './services/package-updater.service';
import { ConfigUpdaterService } from './services/config-updater.service';

@Module({
  providers: [DockerfileUpdaterService, PackageUpdaterService, ConfigUpdaterService],
  exports: [DockerfileUpdaterService, PackageUpdaterService, ConfigUpdaterService],
})
export class FixGeneratorModule {}
