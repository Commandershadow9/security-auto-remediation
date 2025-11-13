import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TrivyService } from './trivy.service';
import { Scan } from '@/database/entities/scan.entity';

describe('TrivyService', () => {
  let service: TrivyService;
  let scanRepository: Repository<Scan>;

  const mockScanRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      const config = {
        'scanners.trivy.enabled': true,
        'scanners.trivy.severity': 'CRITICAL,HIGH',
        'scanners.trivy.timeout': 300,
      };
      return config[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrivyService,
        {
          provide: getRepositoryToken(Scan),
          useValue: mockScanRepository,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<TrivyService>(TrivyService);
    scanRepository = module.get<Repository<Scan>>(getRepositoryToken(Scan));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('scanImage', () => {
    it('should return empty result when disabled', async () => {
      mockConfigService.get = jest.fn((key) => {
        if (key === 'scanners.trivy.enabled') return false;
        return null;
      });

      const result = await service.scanImage('node:20-alpine');

      expect(result.vulnerabilities).toHaveLength(0);
    });

    it('should check installation', async () => {
      const isInstalled = await service.checkInstallation();
      expect(typeof isInstalled).toBe('boolean');
    });
  });

  describe('getStatistics', () => {
    it('should return scan statistics', async () => {
      mockScanRepository.find.mockResolvedValue([
        {
          id: '1',
          source: 'trivy',
          status: 'completed',
          vulnerabilitiesFound: 10,
        },
        {
          id: '2',
          source: 'trivy',
          status: 'failed',
          vulnerabilitiesFound: 0,
        },
      ]);

      const stats = await service.getStatistics();

      expect(stats.totalScans).toBe(2);
      expect(stats.successfulScans).toBe(1);
      expect(stats.failedScans).toBe(1);
      expect(stats.totalVulnerabilities).toBe(10);
    });
  });
});
