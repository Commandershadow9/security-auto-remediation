import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { Vulnerability } from './vulnerability.entity';

@Entity('scans')
export class Scan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  source: string; // 'trivy' | 'apt' | 'npm' | 'pip' | 'config' | 'crowdsec' | 'aide'

  @CreateDateColumn({ name: 'scan_date' })
  scanDate: Date;

  @Column({ type: 'int', name: 'vulnerabilities_found' })
  vulnerabilitiesFound: number;

  @Column({ type: 'jsonb', name: 'raw_results' })
  rawResults: any;

  @OneToMany(() => Vulnerability, (vuln) => vuln.scan, { cascade: true })
  vulnerabilities: Vulnerability[];

  @Column({ type: 'varchar', length: 50, default: 'completed' })
  status: string; // 'running' | 'completed' | 'failed'

  @Column({ type: 'text', nullable: true, name: 'error_message' })
  errorMessage: string;

  @Column({ type: 'int', default: 0 })
  duration: number; // in seconds
}
