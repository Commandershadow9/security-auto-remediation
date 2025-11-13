import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuditAndApproval1700000000001 implements MigrationInterface {
  name = 'AddAuditAndApproval1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create audit_logs table
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "remediation_id" varchar,
        "vulnerability_id" varchar,
        "action" varchar NOT NULL,
        "previous_state" varchar,
        "new_state" varchar,
        "actor" varchar NOT NULL,
        "description" text NOT NULL,
        "reasoning" text,
        "metadata" jsonb,
        "requires_approval" boolean NOT NULL DEFAULT false,
        "duration" integer,
        "timestamp" timestamp NOT NULL DEFAULT now()
      )
    `);

    // Create indexes on audit_logs
    await queryRunner.query(`
      CREATE INDEX "IDX_audit_logs_remediation_id" ON "audit_logs" ("remediation_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_audit_logs_vulnerability_id" ON "audit_logs" ("vulnerability_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_audit_logs_action" ON "audit_logs" ("action")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_audit_logs_timestamp" ON "audit_logs" ("timestamp")
    `);

    // Create approval_requests table
    await queryRunner.query(`
      CREATE TABLE "approval_requests" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "remediation_id" varchar NOT NULL,
        "vulnerability_id" varchar NOT NULL,
        "severity" varchar NOT NULL,
        "title" varchar NOT NULL,
        "description" text NOT NULL,
        "ai_consensus" jsonb NOT NULL,
        "proposed_changes" jsonb NOT NULL,
        "rollback_plan" jsonb NOT NULL,
        "requires_approval_reason" varchar NOT NULL,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        "status" varchar NOT NULL DEFAULT 'pending',
        "approved_by" varchar,
        "approved_at" timestamp,
        "approval_comment" text,
        "rejected_by" varchar,
        "rejected_at" timestamp,
        "rejection_reason" text,
        "expires_at" timestamp NOT NULL,
        "notified_channels" jsonb NOT NULL DEFAULT '[]',
        "notification_sent_at" timestamp
      )
    `);

    // Create indexes on approval_requests
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_requests_status" ON "approval_requests" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_requests_severity" ON "approval_requests" ("severity")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_approval_requests_remediation_id" ON "approval_requests" ("remediation_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "approval_requests"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
  }
}
