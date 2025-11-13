import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Scan } from '@/database/entities/scan.entity';
import { Vulnerability } from '@/database/entities/vulnerability.entity';

// Services
import { TrivyService } from './services/trivy.service';
import { AptScannerService } from './services/apt-scanner.service';
import { NpmAuditService } from './services/npm-audit.service';
import { PipAuditService } from './services/pip-audit.service';
import { ConfigAuditorService } from './services/config-auditor.service';
import { CrowdSecService } from './services/crowdsec.service';
import { AideService } from './services/aide.service';
import { AggregatorService } from './services/aggregator.service';

@Module({
  imports: [TypeOrmModule.forFeature([Scan, Vulnerability])],
  providers: [
    TrivyService,
    AptScannerService,
    NpmAuditService,
    PipAuditService,
    ConfigAuditorService,
    CrowdSecService,
    AideService,
    AggregatorService,
  ],
  exports: [
    TrivyService,
    AptScannerService,
    NpmAuditService,
    PipAuditService,
    ConfigAuditorService,
    CrowdSecService,
    AideService,
    AggregatorService,
  ],
})
export class ScannerModule {}
