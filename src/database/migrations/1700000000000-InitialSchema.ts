import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create scans table
    await queryRunner.query(`
      CREATE TABLE "scans" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "source" varchar NOT NULL,
        "scan_date" timestamp NOT NULL DEFAULT now(),
        "vulnerabilities_found" integer NOT NULL,
        "raw_results" jsonb NOT NULL,
        "status" varchar(50) NOT NULL DEFAULT 'completed',
        "error_message" text,
        "duration" integer NOT NULL DEFAULT 0
      )
    `);

    // Create index on scans
    await queryRunner.query(`
      CREATE INDEX "IDX_scans_source" ON "scans" ("source")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_scans_scan_date" ON "scans" ("scan_date")
    `);

    // Create vulnerabilities table
    await queryRunner.query(`
      CREATE TABLE "vulnerabilities" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "normalized_id" varchar UNIQUE NOT NULL,
        "scan_id" uuid REFERENCES "scans"("id") ON DELETE CASCADE,
        "source" varchar NOT NULL,
        "type" varchar NOT NULL,
        "severity" varchar NOT NULL,
        "title" text NOT NULL,
        "description" text NOT NULL,
        "affected_component" varchar NOT NULL,
        "current_value" varchar NOT NULL,
        "recommended_value" varchar,
        "cve_ids" jsonb,
        "cvss_score" float,
        "auto_fixable" boolean NOT NULL,
        "fix_strategy" varchar NOT NULL,
        "breaking_change_probability" float NOT NULL,
        "detected_at" timestamp NOT NULL DEFAULT now(),
        "scan_source" varchar NOT NULL,
        "status" varchar NOT NULL DEFAULT 'open',
        "fixed_at" timestamp,
        "metadata" jsonb
      )
    `);

    // Create indexes on vulnerabilities
    await queryRunner.query(`
      CREATE INDEX "IDX_vulnerabilities_normalized_id" ON "vulnerabilities" ("normalized_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_vulnerabilities_severity" ON "vulnerabilities" ("severity")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_vulnerabilities_status" ON "vulnerabilities" ("status")
    `);

    // Create remediations table
    await queryRunner.query(`
      CREATE TABLE "remediations" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "vulnerability_id" uuid REFERENCES "vulnerabilities"("id") ON DELETE CASCADE,
        "started_at" timestamp NOT NULL DEFAULT now(),
        "completed_at" timestamp,
        "status" varchar NOT NULL,
        "ai_analysis" jsonb NOT NULL,
        "applied_fix" jsonb,
        "test_results" jsonb,
        "deployment_results" jsonb,
        "git_branch" varchar,
        "git_commit_hash" varchar,
        "kubernetes_revision" integer,
        "error_message" text,
        "error_stack" text,
        "updated_at" timestamp NOT NULL DEFAULT now(),
        "is_rolled_back" boolean NOT NULL DEFAULT false,
        "rolled_back_at" timestamp,
        "retries" integer NOT NULL DEFAULT 0,
        "retry_history" jsonb
      )
    `);

    // Create index on remediations
    await queryRunner.query(`
      CREATE INDEX "IDX_remediations_status" ON "remediations" ("status")
    `);

    // Create ai_decisions table
    await queryRunner.query(`
      CREATE TABLE "ai_decisions" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "vulnerability_id" varchar NOT NULL,
        "ai_service" varchar NOT NULL,
        "analyzed_at" timestamp NOT NULL DEFAULT now(),
        "confidence_score" integer NOT NULL,
        "analysis" jsonb NOT NULL,
        "reasoning" text NOT NULL,
        "root_cause" text NOT NULL,
        "fix_strategy" jsonb NOT NULL,
        "test_strategy" jsonb NOT NULL,
        "breaking_change_risk" varchar NOT NULL,
        "estimated_impact" text NOT NULL,
        "analysis_duration_ms" integer NOT NULL,
        "used_in_remediation" boolean NOT NULL DEFAULT false
      )
    `);

    // Create indexes on ai_decisions
    await queryRunner.query(`
      CREATE INDEX "IDX_ai_decisions_vulnerability_id" ON "ai_decisions" ("vulnerability_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_ai_decisions_ai_service" ON "ai_decisions" ("ai_service")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ai_decisions"`);
    await queryRunner.query(`DROP TABLE "remediations"`);
    await queryRunner.query(`DROP TABLE "vulnerabilities"`);
    await queryRunner.query(`DROP TABLE "scans"`);
  }
}
