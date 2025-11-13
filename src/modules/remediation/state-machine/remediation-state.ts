// State Machine für Remediation Workflow
// Jeder State hat klare Ein- und Ausgangsbedingungen

export enum RemediationState {
  // Initial States
  IDLE = 'idle',
  SCAN_QUEUED = 'scan_queued',

  // Scanning Phase
  SCANNING = 'scanning',
  SCAN_COMPLETED = 'scan_completed',
  SCAN_FAILED = 'scan_failed',

  // Vulnerability Analysis
  VULNERABILITIES_FOUND = 'vulnerabilities_found',
  NO_VULNERABILITIES = 'no_vulnerabilities',

  // AI Analysis Phase
  AI_ANALYSIS_QUEUED = 'ai_analysis_queued',
  AI_GPT4_ANALYZING = 'ai_gpt4_analyzing',
  AI_CLAUDE_ANALYZING = 'ai_claude_analyzing',
  AI_ANALYSIS_COMPLETED = 'ai_analysis_completed',
  AI_ANALYSIS_FAILED = 'ai_analysis_failed',

  // Consensus Phase
  CONSENSUS_VALIDATION = 'consensus_validation',
  CONSENSUS_REACHED = 'consensus_reached',
  CONSENSUS_FAILED = 'consensus_failed',

  // Human Review (for critical issues)
  PENDING_HUMAN_REVIEW = 'pending_human_review',
  HUMAN_APPROVED = 'human_approved',
  HUMAN_REJECTED = 'human_rejected',

  // Dry Run Phase (Simulation)
  DRY_RUN_QUEUED = 'dry_run_queued',
  DRY_RUN_EXECUTING = 'dry_run_executing',
  DRY_RUN_COMPLETED = 'dry_run_completed',
  DRY_RUN_FAILED = 'dry_run_failed',

  // Fix Generation Phase
  FIX_GENERATION_QUEUED = 'fix_generation_queued',
  FIX_GENERATING = 'fix_generating',
  FIX_GENERATED = 'fix_generated',
  FIX_GENERATION_FAILED = 'fix_generation_failed',

  // Rollback Strategy Validation
  ROLLBACK_STRATEGY_TESTING = 'rollback_strategy_testing',
  ROLLBACK_STRATEGY_VALIDATED = 'rollback_strategy_validated',
  ROLLBACK_STRATEGY_INVALID = 'rollback_strategy_invalid',

  // Git Phase
  GIT_BRANCH_CREATING = 'git_branch_creating',
  GIT_CHANGES_COMMITTING = 'git_changes_committing',
  GIT_PUSHING = 'git_pushing',
  GIT_COMPLETED = 'git_completed',
  GIT_FAILED = 'git_failed',

  // Testing Phase
  TESTS_QUEUED = 'tests_queued',
  UNIT_TESTS_RUNNING = 'unit_tests_running',
  INTEGRATION_TESTS_RUNNING = 'integration_tests_running',
  SECURITY_TESTS_RUNNING = 'security_tests_running',
  TESTS_PASSED = 'tests_passed',
  TESTS_FAILED = 'tests_failed',

  // Staging Deployment Phase
  STAGING_DEPLOYMENT_QUEUED = 'staging_deployment_queued',
  STAGING_DEPLOYING = 'staging_deploying',
  STAGING_DEPLOYED = 'staging_deployed',
  STAGING_DEPLOYMENT_FAILED = 'staging_deployment_failed',
  STAGING_HEALTH_CHECK = 'staging_health_check',
  STAGING_HEALTH_PASS = 'staging_health_pass',
  STAGING_HEALTH_FAIL = 'staging_health_fail',

  // Security Re-Scan Phase
  SECURITY_RESCAN_QUEUED = 'security_rescan_queued',
  SECURITY_RESCANNING = 'security_rescanning',
  SECURITY_RESCAN_PASSED = 'security_rescan_passed',
  SECURITY_RESCAN_FAILED = 'security_rescan_failed',

  // Production Deployment Phase
  PROD_DEPLOYMENT_QUEUED = 'prod_deployment_queued',
  PROD_DEPLOYING = 'prod_deploying',
  PROD_DEPLOYED = 'prod_deployed',
  PROD_DEPLOYMENT_FAILED = 'prod_deployment_failed',

  // Monitoring Phase
  MONITORING = 'monitoring',
  MONITORING_HEALTHY = 'monitoring_healthy',
  MONITORING_UNHEALTHY = 'monitoring_unhealthy',

  // Rollback Phase
  ROLLBACK_INITIATED = 'rollback_initiated',
  ROLLBACK_EXECUTING = 'rollback_executing',
  ROLLBACK_COMPLETED = 'rollback_completed',
  ROLLBACK_FAILED = 'rollback_failed',

  // Final States
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export interface StateTransition {
  from: RemediationState;
  to: RemediationState;
  condition?: string;
  action?: string;
  requiredApprovals?: string[];
}

export const ALLOWED_TRANSITIONS: StateTransition[] = [
  // Initial scan flow
  { from: RemediationState.IDLE, to: RemediationState.SCAN_QUEUED, action: 'queue_scan' },
  { from: RemediationState.SCAN_QUEUED, to: RemediationState.SCANNING, action: 'start_scan' },
  { from: RemediationState.SCANNING, to: RemediationState.SCAN_COMPLETED, condition: 'scan_success' },
  { from: RemediationState.SCANNING, to: RemediationState.SCAN_FAILED, condition: 'scan_error' },

  // Vulnerability analysis
  { from: RemediationState.SCAN_COMPLETED, to: RemediationState.VULNERABILITIES_FOUND, condition: 'vulnerabilities_count > 0' },
  { from: RemediationState.SCAN_COMPLETED, to: RemediationState.NO_VULNERABILITIES, condition: 'vulnerabilities_count == 0' },
  { from: RemediationState.NO_VULNERABILITIES, to: RemediationState.SUCCESS, action: 'complete_clean' },

  // AI analysis flow
  { from: RemediationState.VULNERABILITIES_FOUND, to: RemediationState.AI_ANALYSIS_QUEUED, action: 'queue_ai_analysis' },
  { from: RemediationState.AI_ANALYSIS_QUEUED, to: RemediationState.AI_GPT4_ANALYZING, action: 'start_gpt4' },
  { from: RemediationState.AI_ANALYSIS_QUEUED, to: RemediationState.AI_CLAUDE_ANALYZING, action: 'start_claude' },

  { from: RemediationState.AI_GPT4_ANALYZING, to: RemediationState.AI_ANALYSIS_COMPLETED, condition: 'both_completed' },
  { from: RemediationState.AI_CLAUDE_ANALYZING, to: RemediationState.AI_ANALYSIS_COMPLETED, condition: 'both_completed' },
  { from: RemediationState.AI_GPT4_ANALYZING, to: RemediationState.AI_ANALYSIS_FAILED, condition: 'any_failed' },
  { from: RemediationState.AI_CLAUDE_ANALYZING, to: RemediationState.AI_ANALYSIS_FAILED, condition: 'any_failed' },

  // Consensus validation
  { from: RemediationState.AI_ANALYSIS_COMPLETED, to: RemediationState.CONSENSUS_VALIDATION, action: 'validate_consensus' },
  { from: RemediationState.CONSENSUS_VALIDATION, to: RemediationState.CONSENSUS_REACHED, condition: 'consensus_valid' },
  { from: RemediationState.CONSENSUS_VALIDATION, to: RemediationState.CONSENSUS_FAILED, condition: 'consensus_invalid' },

  // Human review for critical issues
  { from: RemediationState.CONSENSUS_REACHED, to: RemediationState.PENDING_HUMAN_REVIEW, condition: 'severity == CRITICAL || breaking_change_risk == high' },
  { from: RemediationState.CONSENSUS_REACHED, to: RemediationState.DRY_RUN_QUEUED, condition: 'auto_approved', requiredApprovals: [] },
  { from: RemediationState.PENDING_HUMAN_REVIEW, to: RemediationState.HUMAN_APPROVED, condition: 'human_approved' },
  { from: RemediationState.PENDING_HUMAN_REVIEW, to: RemediationState.HUMAN_REJECTED, condition: 'human_rejected' },
  { from: RemediationState.HUMAN_REJECTED, to: RemediationState.FAILED, action: 'abort_remediation' },

  // Dry run simulation
  { from: RemediationState.HUMAN_APPROVED, to: RemediationState.DRY_RUN_QUEUED, action: 'queue_dry_run' },
  { from: RemediationState.DRY_RUN_QUEUED, to: RemediationState.DRY_RUN_EXECUTING, action: 'execute_dry_run' },
  { from: RemediationState.DRY_RUN_EXECUTING, to: RemediationState.DRY_RUN_COMPLETED, condition: 'dry_run_success' },
  { from: RemediationState.DRY_RUN_EXECUTING, to: RemediationState.DRY_RUN_FAILED, condition: 'dry_run_error' },
  { from: RemediationState.DRY_RUN_FAILED, to: RemediationState.FAILED, action: 'abort_remediation' },

  // Fix generation
  { from: RemediationState.DRY_RUN_COMPLETED, to: RemediationState.FIX_GENERATION_QUEUED, action: 'queue_fix_generation' },
  { from: RemediationState.FIX_GENERATION_QUEUED, to: RemediationState.FIX_GENERATING, action: 'generate_fix' },
  { from: RemediationState.FIX_GENERATING, to: RemediationState.FIX_GENERATED, condition: 'fix_generated' },
  { from: RemediationState.FIX_GENERATING, to: RemediationState.FIX_GENERATION_FAILED, condition: 'generation_error' },

  // Rollback strategy validation
  { from: RemediationState.FIX_GENERATED, to: RemediationState.ROLLBACK_STRATEGY_TESTING, action: 'test_rollback' },
  { from: RemediationState.ROLLBACK_STRATEGY_TESTING, to: RemediationState.ROLLBACK_STRATEGY_VALIDATED, condition: 'rollback_test_pass' },
  { from: RemediationState.ROLLBACK_STRATEGY_TESTING, to: RemediationState.ROLLBACK_STRATEGY_INVALID, condition: 'rollback_test_fail' },
  { from: RemediationState.ROLLBACK_STRATEGY_INVALID, to: RemediationState.FAILED, action: 'abort_no_rollback' },

  // Git operations
  { from: RemediationState.ROLLBACK_STRATEGY_VALIDATED, to: RemediationState.GIT_BRANCH_CREATING, action: 'create_branch' },
  { from: RemediationState.GIT_BRANCH_CREATING, to: RemediationState.GIT_CHANGES_COMMITTING, condition: 'branch_created' },
  { from: RemediationState.GIT_CHANGES_COMMITTING, to: RemediationState.GIT_PUSHING, condition: 'committed' },
  { from: RemediationState.GIT_PUSHING, to: RemediationState.GIT_COMPLETED, condition: 'pushed' },
  { from: RemediationState.GIT_PUSHING, to: RemediationState.GIT_FAILED, condition: 'push_failed' },

  // Testing phase
  { from: RemediationState.GIT_COMPLETED, to: RemediationState.TESTS_QUEUED, action: 'queue_tests' },
  { from: RemediationState.TESTS_QUEUED, to: RemediationState.UNIT_TESTS_RUNNING, action: 'run_unit_tests' },
  { from: RemediationState.UNIT_TESTS_RUNNING, to: RemediationState.INTEGRATION_TESTS_RUNNING, condition: 'unit_tests_pass' },
  { from: RemediationState.INTEGRATION_TESTS_RUNNING, to: RemediationState.SECURITY_TESTS_RUNNING, condition: 'integration_tests_pass' },
  { from: RemediationState.SECURITY_TESTS_RUNNING, to: RemediationState.TESTS_PASSED, condition: 'security_tests_pass' },
  { from: RemediationState.SECURITY_TESTS_RUNNING, to: RemediationState.TESTS_FAILED, condition: 'any_test_fail' },
  { from: RemediationState.TESTS_FAILED, to: RemediationState.ROLLBACK_INITIATED, action: 'initiate_rollback' },

  // Staging deployment
  { from: RemediationState.TESTS_PASSED, to: RemediationState.STAGING_DEPLOYMENT_QUEUED, action: 'queue_staging' },
  { from: RemediationState.STAGING_DEPLOYMENT_QUEUED, to: RemediationState.STAGING_DEPLOYING, action: 'deploy_staging' },
  { from: RemediationState.STAGING_DEPLOYING, to: RemediationState.STAGING_DEPLOYED, condition: 'deploy_success' },
  { from: RemediationState.STAGING_DEPLOYING, to: RemediationState.STAGING_DEPLOYMENT_FAILED, condition: 'deploy_error' },
  { from: RemediationState.STAGING_DEPLOYED, to: RemediationState.STAGING_HEALTH_CHECK, action: 'check_health' },
  { from: RemediationState.STAGING_HEALTH_CHECK, to: RemediationState.STAGING_HEALTH_PASS, condition: 'health_ok' },
  { from: RemediationState.STAGING_HEALTH_CHECK, to: RemediationState.STAGING_HEALTH_FAIL, condition: 'health_fail' },
  { from: RemediationState.STAGING_HEALTH_FAIL, to: RemediationState.ROLLBACK_INITIATED, action: 'initiate_rollback' },

  // Security re-scan
  { from: RemediationState.STAGING_HEALTH_PASS, to: RemediationState.SECURITY_RESCAN_QUEUED, action: 'queue_rescan' },
  { from: RemediationState.SECURITY_RESCAN_QUEUED, to: RemediationState.SECURITY_RESCANNING, action: 'rescan' },
  { from: RemediationState.SECURITY_RESCANNING, to: RemediationState.SECURITY_RESCAN_PASSED, condition: 'no_new_vulns' },
  { from: RemediationState.SECURITY_RESCANNING, to: RemediationState.SECURITY_RESCAN_FAILED, condition: 'new_vulns_found' },
  { from: RemediationState.SECURITY_RESCAN_FAILED, to: RemediationState.ROLLBACK_INITIATED, action: 'initiate_rollback' },

  // Production deployment
  { from: RemediationState.SECURITY_RESCAN_PASSED, to: RemediationState.PROD_DEPLOYMENT_QUEUED, action: 'queue_prod' },
  { from: RemediationState.PROD_DEPLOYMENT_QUEUED, to: RemediationState.PROD_DEPLOYING, action: 'deploy_prod' },
  { from: RemediationState.PROD_DEPLOYING, to: RemediationState.PROD_DEPLOYED, condition: 'deploy_success' },
  { from: RemediationState.PROD_DEPLOYING, to: RemediationState.PROD_DEPLOYMENT_FAILED, condition: 'deploy_error' },
  { from: RemediationState.PROD_DEPLOYMENT_FAILED, to: RemediationState.ROLLBACK_INITIATED, action: 'initiate_rollback' },

  // Monitoring
  { from: RemediationState.PROD_DEPLOYED, to: RemediationState.MONITORING, action: 'start_monitoring' },
  { from: RemediationState.MONITORING, to: RemediationState.MONITORING_HEALTHY, condition: 'metrics_healthy' },
  { from: RemediationState.MONITORING, to: RemediationState.MONITORING_UNHEALTHY, condition: 'metrics_unhealthy' },
  { from: RemediationState.MONITORING_UNHEALTHY, to: RemediationState.ROLLBACK_INITIATED, action: 'initiate_rollback' },
  { from: RemediationState.MONITORING_HEALTHY, to: RemediationState.SUCCESS, action: 'complete_success' },

  // Rollback flow
  { from: RemediationState.ROLLBACK_INITIATED, to: RemediationState.ROLLBACK_EXECUTING, action: 'execute_rollback' },
  { from: RemediationState.ROLLBACK_EXECUTING, to: RemediationState.ROLLBACK_COMPLETED, condition: 'rollback_success' },
  { from: RemediationState.ROLLBACK_EXECUTING, to: RemediationState.ROLLBACK_FAILED, condition: 'rollback_error' },
  { from: RemediationState.ROLLBACK_COMPLETED, to: RemediationState.FAILED, action: 'mark_failed' },
  { from: RemediationState.ROLLBACK_FAILED, to: RemediationState.FAILED, action: 'mark_critical_failure' },
];

export class StateMachineValidator {
  static isTransitionAllowed(from: RemediationState, to: RemediationState): boolean {
    return ALLOWED_TRANSITIONS.some(t => t.from === from && t.to === to);
  }

  static getNextStates(currentState: RemediationState): RemediationState[] {
    return ALLOWED_TRANSITIONS
      .filter(t => t.from === currentState)
      .map(t => t.to);
  }

  static requiresHumanApproval(state: RemediationState): boolean {
    const transition = ALLOWED_TRANSITIONS.find(t => t.to === state);
    return transition?.requiredApprovals !== undefined && transition.requiredApprovals.length > 0;
  }
}
