# Security Auto-Remediation System

**KI-gestützte automatische Behebung ALLER Sicherheitslücken**

## Überblick

Dieses System erkennt und behebt automatisch Sicherheitslücken in der gesamten Infrastruktur:
- Docker Container Vulnerabilities
- OS Package Vulnerabilities
- Application Dependencies (npm, pip, composer, etc.)
- Configuration Vulnerabilities
- CrowdSec Threat Responses
- AIDE File Integrity Violations

## Kernfeatures

### 🤖 Dual-AI Validation
- **GPT-4** und **Claude** analysieren jede Vulnerability unabhängig
- Nur bei >80% Confidence und Übereinstimmung wird ein Fix ausgeführt
- Keine API-Kosten durch Nutzung von ChatGPT Plus/Claude Pro via poe-api

### 🛡️ 7-Layer Safety System
1. **Dual-AI Consensus**: Beide KIs müssen übereinstimmen
2. **Staging Environment**: Fixes werden zuerst in Staging deployed
3. **Comprehensive Testing**: Unit, Integration, Security, Performance Tests
4. **Health-Check Gates**: Kubernetes Liveness/Readiness Probes
5. **Progressive Rollout**: Gradual deployment mit Monitoring
6. **Metrics & Alerting**: Prometheus Monitoring nach Deployment
7. **Automatic Rollback**: Bei Fehlern automatischer Rollback

### 📢 Discord Integration
- Live-Updates über ShadowOps Bot (RPC-style, kein Webhook)
- Detaillierte Fortschrittsanzeige (0-100%)
- Stage-by-Stage Updates
- Erfolgs- und Fehler-Reports

### ☸️ Kubernetes Native
- Zero-Downtime Deployments
- Rolling Updates
- Automatic Scaling
- Health Monitoring

## Architektur

```
┌─────────────────────────────────────────────────────────────┐
│                     Vulnerability Sources                    │
├──────────┬──────────┬──────────┬──────────┬────────┬────────┤
│  Trivy   │  apt     │  npm     │  Config  │ CrowdSec│  AIDE  │
│  (Docker)│ (OS Pkg) │ (Deps)   │  Check   │ (Threats)│(Integrity)│
└──────────┴──────────┴──────────┴──────────┴────────┴────────┘
                              ↓
              ┌─────────────────────────────┐
              │   Scanner Aggregator        │
              │   - Normalisiert alle Scans │
              │   - Priorisiert Findings    │
              └─────────────────────────────┘
                              ↓
              ┌─────────────────────────────┐
              │   Dual-AI Analysis          │
              ├─────────────────────────────┤
              │  GPT-4 (via poe-api)        │
              │    ↓                        │
              │  Analyze CVE/Vulnerability  │
              │  Generate Fix Strategy      │
              │  Confidence Score (0-100)   │
              │                             │
              │  Claude (via poe-api)       │
              │    ↓                        │
              │  Independent Analysis       │
              │  Generate Fix Strategy      │
              │  Confidence Score (0-100)   │
              └─────────────────────────────┘
                              ↓
              ┌─────────────────────────────┐
              │   Consensus Validator       │
              │   - Compare Strategies      │
              │   - Check Confidence >80%   │
              │   - Abort if mismatch       │
              └─────────────────────────────┘
                              ↓
              ┌─────────────────────────────┐
              │   Fix Generator             │
              ├─────────────────────────────┤
              │  - Update Dockerfiles       │
              │  - Update package.json/     │
              │    requirements.txt/etc.    │
              │  - Update configs           │
              │  - Generate tests           │
              └─────────────────────────────┘
                              ↓
              ┌─────────────────────────────┐
              │   Git Automation            │
              │   - Create branch           │
              │   - Commit changes          │
              │   - Run CI/CD               │
              └─────────────────────────────┘
                              ↓
         ┌──────────────────────────────────────┐
         │   Kubernetes Deployment Pipeline     │
         ├──────────────────────────────────────┤
         │  1. Deploy to Staging Namespace      │
         │  2. Run Integration Tests            │
         │  3. Health Check (30s wait)          │
         │  4. Security Re-Scan                 │
         │  5. Deploy to Production             │
         │  6. Progressive Rollout (25%→100%)   │
         │  7. Monitor Metrics (5 min)          │
         │  8. Auto-Rollback on Error           │
         └──────────────────────────────────────┘
                              ↓
              ┌─────────────────────────────┐
              │   Discord Live Updates      │
              │   (ShadowOps Bot RPC)       │
              └─────────────────────────────┘
```

## Vulnerability-Typen

### 1. Docker Container Vulnerabilities
**Scanner**: Trivy
**Fix-Strategien**:
- Base Image Update (z.B. `node:18-alpine` → `node:20-alpine`)
- Layer Optimization
- Multi-stage Build Optimization
- Security-hardened Base Images

**Beispiel**:
```dockerfile
# Before
FROM node:16-alpine
RUN apk add --no-cache python3

# After (Auto-Fixed)
FROM node:20-alpine
RUN apk add --no-cache python3=3.11.6-r0
```

### 2. OS Package Vulnerabilities
**Scanner**: apt-check / yum check-update / apk audit
**Fix-Strategien**:
- Package Version Updates
- Security Patches
- Backports

**Beispiel**:
```bash
# Before
libssl1.1=1.1.1k-1

# After (Auto-Fixed)
libssl1.1=1.1.1w-0+deb11u1
```

### 3. Application Dependencies
**Scanners**: npm audit, pip-audit, composer audit
**Fix-Strategien**:
- Dependency Version Updates
- Lock File Updates
- Breaking Change Handling
- Automated Tests

**Beispiel**:
```json
// package.json - Before
{
  "dependencies": {
    "express": "^4.17.1"
  }
}

// After (Auto-Fixed)
{
  "dependencies": {
    "express": "^4.19.2"
  }
}
```

### 4. Configuration Vulnerabilities
**Scanner**: Custom Config Auditor
**Fix-Strategien**:
- SSH Hardening (disable root login, key-only auth)
- nginx Security Headers (CSP, HSTS, X-Frame-Options)
- Database Security (SSL, authentication)

**Beispiel**:
```nginx
# Before
server {
  listen 80;
}

# After (Auto-Fixed)
server {
  listen 443 ssl http2;
  ssl_protocols TLSv1.3;
  add_header X-Frame-Options "SAMEORIGIN";
  add_header X-Content-Type-Options "nosniff";
  add_header Content-Security-Policy "default-src 'self'";
}
```

### 5. CrowdSec Threat Responses
**Scanner**: CrowdSec API
**Fix-Strategien**:
- IP Ban Automation
- Firewall Rule Updates
- Rate Limiting
- WAF Rules

**Beispiel**:
```bash
# Detected: Brute-force attack from 192.168.1.100
# Auto-Action: Add to fail2ban permanently
sudo fail2ban-client set sshd banip 192.168.1.100
```

### 6. AIDE File Integrity Violations
**Scanner**: AIDE
**Fix-Strategien**:
- Restore from Backup
- Update AIDE Database (if change is authorized)
- Alert for Manual Review

**Beispiel**:
```
# Detected: /etc/ssh/sshd_config changed
# Auto-Action: Compare with git, restore if unauthorized
sudo cp /etc/ssh/sshd_config.backup /etc/ssh/sshd_config
sudo systemctl restart sshd
```

## Tech Stack

### Backend
- **Language**: TypeScript (Node.js 20)
- **Framework**: NestJS (modular architecture)
- **AI Integration**: poe-api (ChatGPT Plus + Claude Pro)
- **Container**: Docker + Docker Compose
- **Orchestration**: Kubernetes
- **Database**: PostgreSQL (für Scan History, AI Decisions)
- **Queue**: BullMQ (Redis) für asynchrone Jobs

### Testing
- **Unit Tests**: Jest
- **Integration Tests**: Supertest
- **Security Tests**: OWASP ZAP, Trivy
- **Performance Tests**: Artillery

### Monitoring
- **Metrics**: Prometheus
- **Logging**: Winston → Loki
- **Tracing**: OpenTelemetry
- **Alerting**: Prometheus Alertmanager

### DevOps
- **CI/CD**: GitHub Actions
- **Infrastructure**: Kubernetes
- **GitOps**: Flux CD
- **Secrets**: Sealed Secrets

## Directory Structure

```
security-auto-remediation/
├── src/
│   ├── main.ts                          # NestJS Entry Point
│   ├── app.module.ts                    # Root Module
│   │
│   ├── modules/
│   │   ├── scanner/
│   │   │   ├── scanner.module.ts
│   │   │   ├── services/
│   │   │   │   ├── trivy.service.ts           # Docker Scan
│   │   │   │   ├── apt-scanner.service.ts     # OS Packages
│   │   │   │   ├── npm-audit.service.ts       # npm Dependencies
│   │   │   │   ├── pip-audit.service.ts       # Python Dependencies
│   │   │   │   ├── config-auditor.service.ts  # Config Checks
│   │   │   │   ├── crowdsec.service.ts        # CrowdSec API
│   │   │   │   ├── aide.service.ts            # AIDE Integration
│   │   │   │   └── aggregator.service.ts      # Normalize all scans
│   │   │   └── interfaces/
│   │   │       └── vulnerability.interface.ts  # Common format
│   │   │
│   │   ├── ai/
│   │   │   ├── ai.module.ts
│   │   │   ├── services/
│   │   │   │   ├── poe-client.service.ts      # poe-api wrapper
│   │   │   │   ├── gpt4.service.ts            # GPT-4 Analysis
│   │   │   │   ├── claude.service.ts          # Claude Analysis
│   │   │   │   └── consensus.service.ts       # Dual-AI Validator
│   │   │   └── interfaces/
│   │   │       └── ai-analysis.interface.ts
│   │   │
│   │   ├── fix-generator/
│   │   │   ├── fix-generator.module.ts
│   │   │   ├── services/
│   │   │   │   ├── dockerfile-updater.service.ts
│   │   │   │   ├── package-updater.service.ts  # npm/pip/composer
│   │   │   │   ├── config-updater.service.ts   # SSH/nginx/DB
│   │   │   │   └── test-generator.service.ts   # Auto-generate tests
│   │   │   └── templates/
│   │   │       └── fix-templates/              # Common fix patterns
│   │   │
│   │   ├── git/
│   │   │   ├── git.module.ts
│   │   │   └── services/
│   │   │       ├── git-automation.service.ts   # Branch, commit, push
│   │   │       └── github-api.service.ts       # GitHub API
│   │   │
│   │   ├── kubernetes/
│   │   │   ├── kubernetes.module.ts
│   │   │   └── services/
│   │   │       ├── deployer.service.ts         # K8s Deployments
│   │   │       ├── health-checker.service.ts   # Health Probes
│   │   │       ├── rollback.service.ts         # Auto-Rollback
│   │   │       └── metrics.service.ts          # Prometheus Integration
│   │   │
│   │   ├── discord/
│   │   │   ├── discord.module.ts
│   │   │   └── services/
│   │   │       └── shadowops-rpc.service.ts    # ShadowOps Bot Integration
│   │   │
│   │   └── remediation/
│   │       ├── remediation.module.ts
│   │       ├── services/
│   │       │   └── pipeline.service.ts         # Main Orchestration
│   │       └── jobs/
│   │           └── remediation.processor.ts    # BullMQ Job Handler
│   │
│   ├── common/
│   │   ├── config/
│   │   │   └── configuration.ts                # Environment Config
│   │   ├── interfaces/
│   │   └── utils/
│   │
│   └── database/
│       ├── entities/
│       │   ├── scan.entity.ts
│       │   ├── vulnerability.entity.ts
│       │   ├── remediation.entity.ts
│       │   └── ai-decision.entity.ts
│       └── migrations/
│
├── k8s/
│   ├── namespaces/
│   │   ├── staging.yaml
│   │   └── production.yaml
│   ├── deployments/
│   │   ├── app.yaml
│   │   └── postgres.yaml
│   ├── services/
│   ├── ingress/
│   └── secrets/
│
├── docker/
│   ├── Dockerfile
│   ├── Dockerfile.prod
│   └── docker-compose.yml
│
├── scripts/
│   ├── setup.sh                         # Initial setup
│   ├── deploy.sh                        # Manual deployment
│   └── rollback.sh                      # Manual rollback
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── docs/
│   ├── ARCHITECTURE.md                  # Detailed Architecture
│   ├── SETUP.md                         # Setup Guide
│   ├── DEPLOYMENT.md                    # Deployment Guide
│   └── AI_INTEGRATION.md                # poe-api Setup
│
├── .github/
│   └── workflows/
│       ├── ci.yml                       # CI Pipeline
│       └── cd.yml                       # CD Pipeline
│
├── package.json
├── tsconfig.json
├── nest-cli.json
├── .env.example
├── .gitignore
└── README.md
```

## Setup Guide

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- Kubernetes Cluster (kubectl configured)
- ChatGPT Plus Account
- Claude Pro Account
- PostgreSQL Database
- Redis Server

### Environment Variables

```bash
# .env
NODE_ENV=production
PORT=3002

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/auto_remediation
REDIS_URL=redis://localhost:6379

# poe-api Credentials
POE_COOKIE=your_poe_cookie_here  # See docs/AI_INTEGRATION.md
CHATGPT_MODEL=GPT-4-Turbo
CLAUDE_MODEL=Claude-3-Opus

# Kubernetes
KUBECONFIG=/home/cmdshadow/.kube/config
K8S_NAMESPACE_STAGING=auto-remediation-staging
K8S_NAMESPACE_PROD=auto-remediation-prod

# Discord (ShadowOps Bot)
SHADOWOPS_RPC_URL=http://localhost:3002/api/remediation/notify
DISCORD_CHANNEL_AUTO_REMEDIATION=auto-remediation

# Security Scanners
TRIVY_ENABLED=true
APT_SCANNER_ENABLED=true
NPM_AUDIT_ENABLED=true
PIP_AUDIT_ENABLED=true
CONFIG_AUDITOR_ENABLED=true
CROWDSEC_ENABLED=true
CROWDSEC_API_URL=http://localhost:8080
CROWDSEC_API_KEY=your_key_here
AIDE_ENABLED=true

# Safety Settings
AI_MIN_CONFIDENCE=80
STAGING_HEALTH_CHECK_WAIT=30
ROLLBACK_ON_ERROR=true
MAX_CONCURRENT_REMEDIATIONS=3
```

### Installation

```bash
# Clone repository
git clone https://github.com/Commandershadow9/security-auto-remediation.git
cd security-auto-remediation

# Install dependencies
npm install

# Setup database
npm run db:migrate

# Build application
npm run build

# Start in development mode
npm run start:dev

# Start in production mode
npm run start:prod
```

### Docker Deployment

```bash
# Build image
docker-compose build

# Start services
docker-compose up -d

# View logs
docker-compose logs -f app
```

### Kubernetes Deployment

```bash
# Create namespaces
kubectl apply -f k8s/namespaces/

# Deploy to staging
kubectl apply -f k8s/deployments/ -n auto-remediation-staging

# Deploy to production
kubectl apply -f k8s/deployments/ -n auto-remediation-prod
```

## Usage

### Manual Trigger (CLI)

```bash
# Scan all sources and remediate
npm run remediate:all

# Scan specific source
npm run remediate:docker
npm run remediate:os-packages
npm run remediate:dependencies
npm run remediate:configs
npm run remediate:crowdsec
npm run remediate:aide

# Dry-run (analyze only, no fix)
npm run remediate:all -- --dry-run
```

### Automated (Cron Job)

```bash
# Add to crontab
# Run every 6 hours
0 */6 * * * cd /home/cmdshadow/auto-remediation && npm run remediate:all
```

### API Endpoints

```bash
# Trigger remediation
POST http://localhost:3002/api/remediation/trigger
{
  "sources": ["docker", "os-packages", "dependencies"],
  "dryRun": false
}

# Get status
GET http://localhost:3002/api/remediation/status/:jobId

# Get history
GET http://localhost:3002/api/remediation/history?limit=50

# Rollback
POST http://localhost:3002/api/remediation/rollback/:deploymentId
```

## Discord Live Updates

Alle Schritte werden live in den Discord-Channel `#auto-remediation` gepostet:

```
🤖 [AUTO-REMEDIATION]
━━━━━━━━━━━━━━━━━━━━
📊 Scan gestartet...

🔍 Vulnerabilities gefunden:
├─ Docker: 270 CRITICAL
├─ OS Packages: 12 HIGH
├─ npm: 5 MEDIUM
└─ Config: 2 HIGH

━━━━━━━━━━━━━━━━━━━━
🧠 KI-Analyse läuft...
├─ GPT-4: ████████░░ 80% (Confidence: 85%)
└─ Claude: ████████░░ 80% (Confidence: 87%)

✅ Konsens erreicht! Fix-Strategy validiert.

━━━━━━━━━━━━━━━━━━━━
🔧 Fix-Generierung...
├─ Dockerfile: node:18 → node:20
├─ package.json: 5 Updates
└─ Tests generiert: 12 neue Tests

━━━━━━━━━━━━━━━━━━━━
☸️ Kubernetes Deployment
├─ Staging: ████████░░ 80%
├─ Health Check: ✅ Passed (30s)
├─ Security Re-Scan: ✅ 0 NEW vulnerabilities
└─ Production: ██████████ 100%

━━━━━━━━━━━━━━━━━━━━
✅ REMEDIATION ERFOLGREICH!

Behobene Vulnerabilities:
├─ 270 Docker CRITICAL → 0
├─ 12 OS HIGH → 0
├─ 5 npm MEDIUM → 0
└─ 2 Config HIGH → 0

Deployment: Rolling Update (5 min)
Status: Monitoring aktiv
Rollback: Bereit (bei Bedarf)
```

## Safety & Testing

### Pre-Deployment Tests
- ✅ Unit Tests (>80% Coverage)
- ✅ Integration Tests
- ✅ Security Tests (OWASP ZAP)
- ✅ Performance Tests
- ✅ Contract Tests
- ✅ Health Check Simulation

### Deployment Safety
- ✅ Staging Environment zuerst
- ✅ Health Probes (Liveness/Readiness)
- ✅ Progressive Rollout (25% → 50% → 100%)
- ✅ Metrics Monitoring (5 min)
- ✅ Automatic Rollback bei Fehlern
- ✅ Security Re-Scan nach Fix

### Post-Deployment Monitoring
- ✅ Prometheus Metrics
- ✅ Error Rate Tracking
- ✅ Response Time Monitoring
- ✅ Resource Usage Tracking
- ✅ Security Posture Validation

## Kosten

### Ohne dieses System (manuell)
- **API-Kosten**: ~$200/Monat (GPT-4 + Claude API)
- **Development-Zeit**: ~40h/Monat @ $100/h = $4,000
- **Total**: **$4,200/Monat**

### Mit diesem System
- **API-Kosten**: $0 (nutzt ChatGPT Plus + Claude Pro Abos)
- **Development-Zeit**: $0 (vollautomatisch)
- **Server-Kosten**: ~$20/Monat (zusätzliche Container)
- **Total**: **$20/Monat**

**Ersparnis**: $4,180/Monat = **$50,160/Jahr**

## Timeline

### Week 1-2: Core Infrastructure
- [ ] NestJS Setup
- [ ] Database Schema
- [ ] Scanner Module (alle 6 Typen)
- [ ] poe-api Integration

### Week 3-4: AI Module
- [ ] GPT-4 Service
- [ ] Claude Service
- [ ] Consensus Validator
- [ ] Confidence Scoring

### Week 5-6: Fix Generator
- [ ] Dockerfile Updater
- [ ] Package Updater (npm/pip/composer)
- [ ] Config Updater
- [ ] Test Generator

### Week 7-8: Kubernetes Integration
- [ ] Deployer Service
- [ ] Health Checker
- [ ] Rollback Manager
- [ ] Metrics Integration

### Week 9: Testing & Safety
- [ ] Unit Tests
- [ ] Integration Tests
- [ ] Security Tests
- [ ] Safety Layer Validation

### Week 10: Discord & Deployment
- [ ] ShadowOps Bot RPC Integration
- [ ] Live Update UI
- [ ] Production Deployment
- [ ] Documentation

## Support & Maintenance

### Monitoring
- Prometheus Dashboard: http://localhost:9090
- Grafana: http://localhost:3000
- Logs: `kubectl logs -f deployment/auto-remediation -n production`

### Troubleshooting

**Problem**: KI-Konsens nicht erreicht
**Lösung**: Prüfe AI Service Logs, erhöhe Confidence Threshold

**Problem**: Deployment fehlgeschlagen
**Lösung**: Automatischer Rollback aktiv, prüfe Health Check Logs

**Problem**: Discord Updates kommen nicht an
**Lösung**: Prüfe ShadowOps Bot RPC Endpoint, teste mit `curl http://localhost:3002/api/remediation/notify`

## Contributing

Da dies ein privates Sicherheits-Projekt ist, sind externe Contributions nicht vorgesehen.

## License

Proprietary - Commandershadow9

---

**Entwickelt für maximale Sicherheit und zero-touch Automation.**
