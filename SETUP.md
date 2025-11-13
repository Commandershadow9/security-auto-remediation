# Setup Guide - Security Auto-Remediation

Schritt-für-Schritt Anleitung zur Einrichtung des KI-gestützten Auto-Remediation Systems.

---

## Voraussetzungen

### System Requirements
- **Node.js**: >= 20.0.0
- **npm**: >= 10.0.0
- **PostgreSQL**: >= 14
- **Redis**: >= 7
- **Docker**: >= 24.0
- **Kubernetes**: kubectl configured
- **Git**: >= 2.40

### Accounts & Subscriptions
- ✅ ChatGPT Plus Account ($20/Monat)
- ✅ Claude Pro Account ($20/Monat)
- ✅ poe.com Account (kostenlos)
- ✅ GitHub Account

### Server Access
- SSH-Zugriff auf Production Server
- Sudo-Rechte für System-Scans
- Kubernetes Cluster Admin-Zugriff

---

## Installation

### 1. Repository klonen

```bash
git clone https://github.com/Commandershadow9/security-auto-remediation.git
cd security-auto-remediation
```

### 2. Dependencies installieren

```bash
npm install
```

Bei Fehlern:
```bash
# Clear npm cache
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

### 3. Environment Configuration

```bash
# Kopiere .env.example
cp .env.example .env

# Bearbeite .env
nano .env
```

**Wichtige Variablen**:

```bash
# Database (anpassen!)
DATABASE_URL=postgresql://admin:admin123@localhost:5432/auto_remediation

# poe-api Cookie (siehe AI_INTEGRATION.md)
POE_COOKIE=dein_extrahierter_cookie_hier

# Discord Bot
SHADOWOPS_RPC_URL=http://localhost:3002/api/remediation/notify

# CrowdSec
CROWDSEC_API_KEY=dein_crowdsec_api_key
```

### 4. POE_COOKIE Setup

**Siehe detaillierte Anleitung**: [AI_INTEGRATION.md](./AI_INTEGRATION.md)

**Quick Steps**:
1. Öffne https://poe.com in Chrome
2. Logge dich ein
3. F12 → Application → Cookies → poe.com
4. Kopiere Value von Cookie `p-b`
5. Füge in .env ein: `POE_COOKIE=...`

### 5. Database Setup

```bash
# Erstelle PostgreSQL Database
createdb auto_remediation

# Oder via psql:
psql -U postgres
CREATE DATABASE auto_remediation;
\q

# Run Migrations
npm run db:migrate
```

### 6. Redis Setup

```bash
# Ubuntu/Debian
sudo apt-get install redis-server
sudo systemctl start redis
sudo systemctl enable redis

# macOS
brew install redis
brew services start redis

# Test
redis-cli ping
# Should return: PONG
```

### 7. Kubernetes Setup

```bash
# Namespaces erstellen
kubectl create namespace auto-remediation-staging
kubectl create namespace auto-remediation-prod

# Labels setzen
kubectl label namespace auto-remediation-staging name=auto-remediation-staging
kubectl label namespace auto-remediation-prod name=auto-remediation-prod

# Service Account erstellen
kubectl apply -f k8s/rbac/service-account.yaml
```

### 8. Test AI Connection

```bash
npm run test:ai-connection
```

**Expected Output**:
```
Testing GPT-4...
GPT-4 Response: OK
✅ GPT-4 working!

Testing Claude...
Claude Response: OK
✅ Claude working!

✅ Both AIs operational!
```

---

## Development

### Start Development Server

```bash
npm run start:dev
```

Server läuft auf: http://localhost:3002

### Run Tests

```bash
# Unit Tests
npm test

# Test Coverage
npm run test:cov

# E2E Tests
npm run test:e2e

# Watch Mode
npm run test:watch
```

### Linting & Formatting

```bash
# Lint
npm run lint

# Format
npm run format
```

---

## Production Deployment

### 1. Build Application

```bash
npm run build
```

### 2. Docker Image erstellen

```bash
# Build
docker build -t security-auto-remediation:latest -f docker/Dockerfile .

# Test lokal
docker-compose up -d
docker-compose logs -f app

# Verify
curl http://localhost:3002/health
```

### 3. Deploy to Server

```bash
# Copy to Server
scp -r . cmdshadow@server:/home/cmdshadow/auto-remediation/

# SSH to Server
ssh cmdshadow@server

# Setup
cd /home/cmdshadow/auto-remediation
npm install --production
npm run build
npm run db:migrate

# Start with PM2
pm2 start dist/main.js --name auto-remediation
pm2 save
pm2 startup
```

### 4. Kubernetes Deployment

```bash
# Create Secrets
kubectl create secret generic auto-remediation-secrets \
  --from-literal=DATABASE_URL='postgresql://...' \
  --from-literal=POE_COOKIE='...' \
  --from-literal=CROWDSEC_API_KEY='...' \
  -n auto-remediation-prod

# Deploy
kubectl apply -f k8s/deployments/ -n auto-remediation-prod

# Verify
kubectl get pods -n auto-remediation-prod
kubectl logs -f deployment/auto-remediation -n auto-remediation-prod

# Check Health
kubectl port-forward svc/auto-remediation 3002:3002 -n auto-remediation-prod
curl http://localhost:3002/health
```

---

## Configuration

### Scanner Configuration

Aktiviere/Deaktiviere einzelne Scanner in `.env`:

```bash
# Docker Scanning
TRIVY_ENABLED=true
TRIVY_SEVERITY=CRITICAL,HIGH

# OS Package Scanning
APT_SCANNER_ENABLED=true
APT_UPDATE_BEFORE_SCAN=true

# npm Dependencies
NPM_AUDIT_ENABLED=true
NPM_AUDIT_LEVEL=high

# Python Dependencies
PIP_AUDIT_ENABLED=true
PIP_AUDIT_LEVEL=high

# Config Auditing
CONFIG_AUDITOR_ENABLED=true
CONFIG_AUDIT_SSH=true
CONFIG_AUDIT_NGINX=true
CONFIG_AUDIT_POSTGRES=true

# CrowdSec
CROWDSEC_ENABLED=true
CROWDSEC_API_URL=http://localhost:8080

# AIDE
AIDE_ENABLED=true
```

### AI Configuration

```bash
# Models
CHATGPT_MODEL=GPT-4-Turbo
CLAUDE_MODEL=Claude-3-Opus

# Thresholds
AI_MIN_CONFIDENCE=80
AI_TIMEOUT_SECONDS=120

# Rate Limiting
AI_RATE_LIMIT_REQUESTS=10
AI_RATE_LIMIT_WINDOW_MS=60000
```

### Safety Configuration

```bash
# Auto-Remediation
ENABLE_AUTO_REMEDIATION=true
MAX_CONCURRENT_REMEDIATIONS=3

# Deployment
STAGING_HEALTH_CHECK_WAIT_SECONDS=30
ROLLBACK_ON_ERROR=true
PROGRESSIVE_ROLLOUT_ENABLED=true

# Thresholds
ERROR_RATE_THRESHOLD=0.01
RESPONSE_TIME_P99_THRESHOLD_MS=200
CPU_USAGE_THRESHOLD=0.8
MEMORY_USAGE_THRESHOLD=0.8
```

---

## Usage

### Manual Trigger (CLI)

```bash
# Scan & Remediate ALL sources
npm run remediate:all

# Einzelne Quellen
npm run remediate:docker
npm run remediate:os-packages
npm run remediate:dependencies
npm run remediate:configs
npm run remediate:crowdsec
npm run remediate:aide

# Dry-Run (nur analysieren)
npm run remediate:all -- --dry-run
```

### API Endpoints

**Trigger Remediation**:
```bash
curl -X POST http://localhost:3002/api/remediation/trigger \
  -H "Content-Type: application/json" \
  -d '{
    "sources": ["docker", "os-packages"],
    "dryRun": false
  }'
```

**Check Status**:
```bash
curl http://localhost:3002/api/remediation/status/job-uuid
```

**Get History**:
```bash
curl http://localhost:3002/api/remediation/history?limit=50
```

**Rollback**:
```bash
curl -X POST http://localhost:3002/api/remediation/rollback/deployment-id
```

### Automated (Cron)

```bash
# Edit crontab
crontab -e

# Run every 6 hours
0 */6 * * * cd /home/cmdshadow/auto-remediation && npm run remediate:all >> /var/log/auto-remediation.log 2>&1

# Daily health check (optional, zusätzlich)
0 6 * * * cd /home/cmdshadow/auto-remediation && curl http://localhost:3002/api/health
```

---

## Monitoring

### Health Checks

```bash
# Application Health
curl http://localhost:3002/health

# AI Services Health
curl http://localhost:3002/api/ai/health

# Database Health
curl http://localhost:3002/api/db/health

# Kubernetes Health
kubectl get pods -n auto-remediation-prod
```

### Logs

```bash
# Application Logs
tail -f /var/log/auto-remediation.log

# PM2 Logs
pm2 logs auto-remediation

# Kubernetes Logs
kubectl logs -f deployment/auto-remediation -n auto-remediation-prod

# Filter by level
kubectl logs deployment/auto-remediation -n auto-remediation-prod | grep ERROR
```

### Prometheus Metrics

```bash
# Metrics Endpoint
curl http://localhost:3002/metrics

# Prometheus Query
curl 'http://localhost:9090/api/v1/query?query=ai_requests_total'
```

### Grafana Dashboards

Import Dashboard: `grafana/dashboards/auto-remediation.json`

**Panels**:
- Total Vulnerabilities Detected
- Remediations Success Rate
- AI Confidence Distribution
- Deployment Success Rate
- Error Rate Over Time
- Response Time P99
- Resource Usage

---

## Troubleshooting

### Problem: "Cannot connect to database"

**Check**:
```bash
# Database running?
sudo systemctl status postgresql

# Connection from app server?
psql $DATABASE_URL

# Firewall?
sudo ufw status
```

**Fix**:
```bash
# Allow PostgreSQL port
sudo ufw allow 5432/tcp

# Update pg_hba.conf
sudo nano /etc/postgresql/14/main/pg_hba.conf
# Add: host all all 0.0.0.0/0 md5

sudo systemctl restart postgresql
```

### Problem: "POE_COOKIE invalid"

**Check**:
```bash
# Test cookie
npm run test:ai-connection
```

**Fix**:
- Logge dich neu bei poe.com ein
- Extrahiere Cookie erneut (siehe AI_INTEGRATION.md)
- Update .env mit neuem Cookie

### Problem: "Kubernetes deployment failed"

**Check**:
```bash
# Pod Status
kubectl get pods -n auto-remediation-prod

# Pod Logs
kubectl describe pod <pod-name> -n auto-remediation-prod
kubectl logs <pod-name> -n auto-remediation-prod

# Events
kubectl get events -n auto-remediation-prod --sort-by='.lastTimestamp'
```

**Common Fixes**:
```bash
# Image Pull Error
kubectl create secret docker-registry regcred \
  --docker-server=<registry> \
  --docker-username=<user> \
  --docker-password=<pass>

# Resource Limits
kubectl edit deployment auto-remediation -n auto-remediation-prod
# Increase CPU/Memory limits

# Secrets Missing
kubectl get secrets -n auto-remediation-prod
# Re-create missing secrets
```

### Problem: "Discord updates not working"

**Check**:
```bash
# ShadowOps Bot running?
pm2 list | grep shadowops

# RPC Endpoint reachable?
curl http://localhost:3002/api/remediation/notify -X POST \
  -H "Content-Type: application/json" \
  -d '{"test": true}'
```

**Fix**:
- Prüfe `SHADOWOPS_RPC_URL` in .env
- Restart ShadowOps Bot: `pm2 restart shadowops-bot`
- Check Bot logs: `pm2 logs shadowops-bot`

### Problem: "High error rate after deployment"

**Immediate Action**:
```bash
# Manual Rollback
kubectl rollout undo deployment/auto-remediation -n auto-remediation-prod

# Or via API
curl -X POST http://localhost:3002/api/remediation/rollback/<deployment-id>
```

**Investigation**:
```bash
# Check metrics
curl http://localhost:3002/metrics | grep error_rate

# Check logs for errors
kubectl logs deployment/auto-remediation -n auto-remediation-prod | grep ERROR

# Compare with previous version
kubectl rollout history deployment/auto-remediation -n auto-remediation-prod
```

---

## Maintenance

### Cookie Rotation

**Empfehlung**: Rotiere POE_COOKIE alle 7 Tage

```bash
# 1. Extract new cookie from browser
# 2. Update secret
kubectl create secret generic auto-remediation-secrets \
  --from-literal=POE_COOKIE='new_cookie' \
  --dry-run=client -o yaml | kubectl apply -f -

# 3. Restart pods
kubectl rollout restart deployment/auto-remediation -n auto-remediation-prod
```

### Database Backup

```bash
# Manual Backup
pg_dump $DATABASE_URL > backup-$(date +%Y%m%d).sql

# Automated (cron)
0 2 * * * pg_dump postgresql://admin:admin123@localhost:5432/auto_remediation > /backups/auto-remediation-$(date +\%Y\%m\%d).sql
```

### Log Rotation

```bash
# Configure logrotate
sudo nano /etc/logrotate.d/auto-remediation

/var/log/auto-remediation.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
}
```

### Update Dependencies

```bash
# Check for updates
npm outdated

# Update all
npm update

# Update specific package
npm install <package>@latest

# Run tests
npm test
npm run test:e2e

# Deploy
npm run build
pm2 restart auto-remediation
```

---

## Security Checklist

- [ ] POE_COOKIE stored in Kubernetes Secrets (encrypted)
- [ ] Database credentials in Secrets (not in code)
- [ ] RBAC configured (least privilege)
- [ ] Network Policies active
- [ ] SSL/TLS for all external connections
- [ ] Audit logging enabled
- [ ] Regular security scans (Trivy on our own images)
- [ ] Cookie rotation every 7 days
- [ ] Database backups every 24h
- [ ] Monitoring & Alerting active

---

## Support

### Logs für Support

```bash
# Sammle alle relevanten Logs
mkdir support-logs
kubectl logs deployment/auto-remediation -n auto-remediation-prod > support-logs/app.log
kubectl get events -n auto-remediation-prod > support-logs/events.log
kubectl describe deployment auto-remediation -n auto-remediation-prod > support-logs/deployment.yaml
curl http://localhost:3002/health > support-logs/health.json
curl http://localhost:3002/metrics > support-logs/metrics.txt

# Create archive
tar -czf support-logs-$(date +%Y%m%d).tar.gz support-logs/
```

### Weitere Dokumentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - Detaillierte technische Architektur
- [AI_INTEGRATION.md](./AI_INTEGRATION.md) - poe-api Setup und Troubleshooting
- [README.md](./README.md) - Projekt-Übersicht

---

**Setup abgeschlossen? Starte mit**: `npm run remediate:all --dry-run`
