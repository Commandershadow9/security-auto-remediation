export default () => ({
  // Application
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3002,
  logLevel: process.env.LOG_LEVEL || 'debug',

  // Database
  database: {
    url: process.env.DATABASE_URL,
    poolMin: parseInt(process.env.DATABASE_POOL_MIN, 10) || 2,
    poolMax: parseInt(process.env.DATABASE_POOL_MAX, 10) || 10,
  },

  // Redis
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    password: process.env.REDIS_PASSWORD,
  },

  // AI Configuration
  ai: {
    poe: {
      cookie: process.env.POE_COOKIE,
    },
    models: {
      gpt4: process.env.CHATGPT_MODEL || 'GPT-4-Turbo',
      claude: process.env.CLAUDE_MODEL || 'Claude-3-Opus',
    },
    minConfidence: parseInt(process.env.AI_MIN_CONFIDENCE, 10) || 80,
    timeoutSeconds: parseInt(process.env.AI_TIMEOUT_SECONDS, 10) || 120,
    rateLimit: {
      requests: parseInt(process.env.AI_RATE_LIMIT_REQUESTS, 10) || 10,
      windowMs: parseInt(process.env.AI_RATE_LIMIT_WINDOW_MS, 10) || 60000,
    },
  },

  // Kubernetes
  kubernetes: {
    kubeconfig: process.env.KUBECONFIG || '~/.kube/config',
    namespaces: {
      staging: process.env.K8S_NAMESPACE_STAGING || 'auto-remediation-staging',
      production: process.env.K8S_NAMESPACE_PROD || 'auto-remediation-prod',
    },
  },

  // Discord
  discord: {
    rpcUrl: process.env.SHADOWOPS_RPC_URL,
    channel: process.env.DISCORD_CHANNEL_AUTO_REMEDIATION || 'auto-remediation',
  },

  // Scanners
  scanners: {
    trivy: {
      enabled: process.env.TRIVY_ENABLED === 'true',
      severity: process.env.TRIVY_SEVERITY || 'CRITICAL,HIGH',
      timeout: parseInt(process.env.TRIVY_TIMEOUT, 10) || 300,
    },
    apt: {
      enabled: process.env.APT_SCANNER_ENABLED === 'true',
      updateBeforeScan: process.env.APT_UPDATE_BEFORE_SCAN === 'true',
    },
    npm: {
      enabled: process.env.NPM_AUDIT_ENABLED === 'true',
      level: process.env.NPM_AUDIT_LEVEL || 'high',
    },
    pip: {
      enabled: process.env.PIP_AUDIT_ENABLED === 'true',
      level: process.env.PIP_AUDIT_LEVEL || 'high',
    },
    composer: {
      enabled: process.env.COMPOSER_AUDIT_ENABLED === 'true',
    },
    config: {
      enabled: process.env.CONFIG_AUDITOR_ENABLED === 'true',
      ssh: process.env.CONFIG_AUDIT_SSH === 'true',
      nginx: process.env.CONFIG_AUDIT_NGINX === 'true',
      postgres: process.env.CONFIG_AUDIT_POSTGRES === 'true',
      firewall: process.env.CONFIG_AUDIT_FIREWALL === 'true',
    },
    crowdsec: {
      enabled: process.env.CROWDSEC_ENABLED === 'true',
      apiUrl: process.env.CROWDSEC_API_URL || 'http://localhost:8080',
      apiKey: process.env.CROWDSEC_API_KEY,
    },
    aide: {
      enabled: process.env.AIDE_ENABLED === 'true',
      config: process.env.AIDE_CONFIG || '/etc/aide/aide.conf',
    },
  },

  // Safety Settings
  safety: {
    autoRemediation: process.env.ENABLE_AUTO_REMEDIATION === 'true',
    stagingHealthCheckWaitSeconds:
      parseInt(process.env.STAGING_HEALTH_CHECK_WAIT_SECONDS, 10) || 30,
    rollbackOnError: process.env.ROLLBACK_ON_ERROR === 'true',
    maxConcurrentRemediations: parseInt(process.env.MAX_CONCURRENT_REMEDIATIONS, 10) || 3,
  },

  // Deployment
  deployment: {
    progressiveRollout: process.env.PROGRESSIVE_ROLLOUT_ENABLED === 'true',
    rolloutPhase1Percent: parseInt(process.env.ROLLOUT_PHASE_1_PERCENT, 10) || 25,
    rolloutPhase2Percent: parseInt(process.env.ROLLOUT_PHASE_2_PERCENT, 10) || 50,
    rolloutWaitSeconds: parseInt(process.env.ROLLOUT_WAIT_SECONDS, 10) || 120,
  },

  // Monitoring
  monitoring: {
    prometheus: {
      enabled: process.env.PROMETHEUS_ENABLED === 'true',
      port: parseInt(process.env.PROMETHEUS_PORT, 10) || 9090,
      pushGateway: process.env.METRICS_PUSH_GATEWAY,
    },
  },

  // Alerting
  alerting: {
    errorRateThreshold: parseFloat(process.env.ERROR_RATE_THRESHOLD) || 0.01,
    responseTimeP99ThresholdMs:
      parseInt(process.env.RESPONSE_TIME_P99_THRESHOLD_MS, 10) || 200,
    cpuUsageThreshold: parseFloat(process.env.CPU_USAGE_THRESHOLD) || 0.8,
    memoryUsageThreshold: parseFloat(process.env.MEMORY_USAGE_THRESHOLD) || 0.8,
  },

  // Git
  git: {
    authorName: process.env.GIT_AUTHOR_NAME || 'Security Auto-Remediation Bot',
    authorEmail: process.env.GIT_AUTHOR_EMAIL || 'autofix@shadowops.local',
    branchPrefix: process.env.GIT_BRANCH_PREFIX || 'auto-fix/',
  },

  // Backup
  backup: {
    enabled: process.env.BACKUP_BEFORE_FIX === 'true',
    dir: process.env.BACKUP_DIR || '/var/backups/auto-remediation',
    keepDays: parseInt(process.env.KEEP_BACKUPS_DAYS, 10) || 30,
  },
});
