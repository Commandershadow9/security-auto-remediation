import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { exec } from 'child_process';
import { promisify } from 'util';
import { Scan } from '@/database/entities/scan.entity';
import { TrivyScanResult, TrivyVulnerability } from '../interfaces/vulnerability.interface';

const execAsync = promisify(exec);

interface Container {
  image: string;
  id: string;
  name: string;
}

@Injectable()
export class TrivyService {
  private readonly logger = new Logger(TrivyService.name);
  private readonly enabled: boolean;
  private readonly severity: string;
  private readonly timeout: number;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Scan)
    private readonly scanRepository: Repository<Scan>,
  ) {
    this.enabled = this.configService.get<boolean>('scanners.trivy.enabled', false);
    this.severity = this.configService.get<string>(
      'scanners.trivy.severity',
      'CRITICAL,HIGH',
    );
    this.timeout = this.configService.get<number>('scanners.trivy.timeout', 300);
  }

  /**
   * Scan a specific Docker image
   */
  async scanImage(imageName: string): Promise<TrivyScanResult> {
    if (!this.enabled) {
      this.logger.warn('Trivy scanner is disabled');
      return { image: imageName, vulnerabilities: [], scanDate: new Date() };
    }

    this.logger.log(`Scanning Docker image: ${imageName}`);

    const startTime = Date.now();

    try {
      const command = `trivy image --format json --severity ${this.severity} --timeout ${this.timeout}s ${imageName}`;

      const { stdout, stderr } = await execAsync(command, {
        timeout: this.timeout * 1000,
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      });

      if (stderr) {
        this.logger.warn(`Trivy stderr: ${stderr}`);
      }

      const result = JSON.parse(stdout);
      const vulnerabilities = this.parseResults(result);

      const duration = Math.round((Date.now() - startTime) / 1000);

      this.logger.log(
        `Scan completed for ${imageName}: ${vulnerabilities.length} vulnerabilities found in ${duration}s`,
      );

      // Save to database
      await this.saveScanResult(imageName, vulnerabilities, result, duration);

      return {
        image: imageName,
        vulnerabilities,
        scanDate: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to scan image ${imageName}: ${error.message}`);

      // Save failed scan to database
      await this.saveFailedScan(imageName, error.message);

      throw error;
    }
  }

  /**
   * Scan all running Docker containers
   */
  async scanAllImages(): Promise<TrivyScanResult[]> {
    if (!this.enabled) {
      this.logger.warn('Trivy scanner is disabled');
      return [];
    }

    this.logger.log('Scanning all running Docker containers...');

    try {
      const containers = await this.getRunningContainers();

      this.logger.log(`Found ${containers.length} running containers`);

      const results: TrivyScanResult[] = [];

      // Scan containers sequentially to avoid overload
      for (const container of containers) {
        try {
          const result = await this.scanImage(container.image);
          results.push(result);
        } catch (error) {
          this.logger.error(
            `Failed to scan container ${container.name} (${container.image}): ${error.message}`,
          );
        }
      }

      const totalVulns = results.reduce((sum, r) => sum + r.vulnerabilities.length, 0);
      this.logger.log(`Total vulnerabilities found across all containers: ${totalVulns}`);

      return results;
    } catch (error) {
      this.logger.error(`Failed to scan containers: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get list of running Docker containers
   */
  private async getRunningContainers(): Promise<Container[]> {
    try {
      const { stdout } = await execAsync('docker ps --format "{{.ID}}|{{.Image}}|{{.Names}}"');

      if (!stdout.trim()) {
        return [];
      }

      const containers: Container[] = stdout
        .trim()
        .split('\n')
        .map((line) => {
          const [id, image, name] = line.split('|');
          return { id, image, name };
        });

      return containers;
    } catch (error) {
      this.logger.error(`Failed to get running containers: ${error.message}`);
      return [];
    }
  }

  /**
   * Parse Trivy JSON output
   */
  private parseResults(trivyOutput: any): TrivyVulnerability[] {
    const vulnerabilities: TrivyVulnerability[] = [];

    if (!trivyOutput.Results) {
      return vulnerabilities;
    }

    for (const result of trivyOutput.Results) {
      if (!result.Vulnerabilities) continue;

      for (const vuln of result.Vulnerabilities) {
        vulnerabilities.push({
          cveId: vuln.VulnerabilityID,
          severity: vuln.Severity as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW',
          packageName: vuln.PkgName,
          installedVersion: vuln.InstalledVersion,
          fixedVersion: vuln.FixedVersion,
          description: vuln.Description || vuln.Title || '',
          primaryUrl: vuln.PrimaryURL,
        });
      }
    }

    return vulnerabilities;
  }

  /**
   * Save scan result to database
   */
  private async saveScanResult(
    image: string,
    vulnerabilities: TrivyVulnerability[],
    rawResults: any,
    duration: number,
  ): Promise<void> {
    try {
      const scan = this.scanRepository.create({
        source: 'trivy',
        scanDate: new Date(),
        vulnerabilitiesFound: vulnerabilities.length,
        rawResults: {
          image,
          scanDate: new Date().toISOString(),
          vulnerabilities,
        },
        status: 'completed',
        duration,
      });

      await this.scanRepository.save(scan);
      this.logger.debug(`Saved scan result for ${image} to database`);
    } catch (error) {
      this.logger.error(`Failed to save scan result to database: ${error.message}`);
    }
  }

  /**
   * Save failed scan to database
   */
  private async saveFailedScan(image: string, errorMessage: string): Promise<void> {
    try {
      const scan = this.scanRepository.create({
        source: 'trivy',
        scanDate: new Date(),
        vulnerabilitiesFound: 0,
        rawResults: { image, error: errorMessage },
        status: 'failed',
        errorMessage,
        duration: 0,
      });

      await this.scanRepository.save(scan);
    } catch (error) {
      this.logger.error(`Failed to save failed scan to database: ${error.message}`);
    }
  }

  /**
   * Check if Trivy is installed
   */
  async checkInstallation(): Promise<boolean> {
    try {
      const { stdout } = await execAsync('trivy --version');
      this.logger.log(`Trivy version: ${stdout.trim()}`);
      return true;
    } catch (error) {
      this.logger.error('Trivy is not installed or not in PATH');
      return false;
    }
  }

  /**
   * Get scan statistics
   */
  async getStatistics(): Promise<{
    totalScans: number;
    successfulScans: number;
    failedScans: number;
    totalVulnerabilities: number;
  }> {
    const scans = await this.scanRepository.find({
      where: { source: 'trivy' },
      order: { scanDate: 'DESC' },
      take: 100,
    });

    return {
      totalScans: scans.length,
      successfulScans: scans.filter((s) => s.status === 'completed').length,
      failedScans: scans.filter((s) => s.status === 'failed').length,
      totalVulnerabilities: scans.reduce((sum, s) => sum + s.vulnerabilitiesFound, 0),
    };
  }
}
