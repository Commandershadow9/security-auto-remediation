# Deployment Guide - Security Auto-Remediation System

Complete production deployment guide for the KI-powered Security Auto-Remediation System.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Local Development Setup](#local-development-setup)
3. [Docker Deployment](#docker-deployment)
4. [Kubernetes Production Deployment](#kubernetes-production-deployment)
5. [Configuration](#configuration)
6. [Monitoring](#monitoring)
7. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software
- **Node.js**: >= 20.0.0
- **npm**: >= 10.0.0
- **Docker**: >= 24.0
- **Docker Compose**: >= 2.0
- **kubectl**: >= 1.28 (for Kubernetes)
- **PostgreSQL**: >= 14
- **Redis**: >= 7

### Required Accounts
- **poe.com Account** (for AI services)
- **ChatGPT Plus Subscription** ($20/month)
- **Claude Pro Subscription** ($20/month)
- **Kubernetes Cluster** (production)

### System Requirements
- **CPU**: 4+ cores recommended
- **RAM**: 8GB+ minimum, 16GB+ recommended
- **Disk**: 50GB+ available space
- **Network**: Stable internet connection for AI services

---

## Local Development Setup

### Step 1: Clone Repository

\`\`\`bash
git clone https://github.com/Commandershadow9/security-auto-remediation.git
cd security-auto-remediation
\`\`\`

### Step 2: Run Setup Script

\`\`\`bash
chmod +x scripts/setup.sh
./scripts/setup.sh
\`\`\`

This script will:
- Check Node.js version
- Install npm dependencies
- Create .env from template
- Test database connection
- Run migrations
- Build the application
- Test AI connection

### Step 3: Configure Environment

Edit `.env` with your settings:

\`\`\`bash
# Critical settings
DATABASE_URL=postgresql://user:pass@localhost:5432/auto_remediation
POE_COOKIE=your_cookie_here  # See AI_INTEGRATION.md
SHADOWOPS_RPC_URL=http://localhost:3002/api/remediation/notify
\`\`\`

**Extracting POE_COOKIE**: See [AI_INTEGRATION.md](./AI_INTEGRATION.md) for detailed instructions.

### Step 4: Start Development Server

\`\`\`bash
# Option 1: Direct
npm run start:dev

# Option 2: Docker Compose (recommended)
docker-compose -f docker/docker-compose.yml up
\`\`\`

### Step 5: Verify Installation

\`\`\`bash
# Health check
curl http://localhost:3002/api/health

# Test AI connection
npm run test:ai-connection

# Trigger scan
npm run remediate:all -- --dry-run
\`\`\`

---

## Docker Deployment

### Production Docker Build

\`\`\`bash
# Build production image
docker build -t security-auto-remediation:latest -f docker/Dockerfile .

# Tag for registry
docker tag security-auto-remediation:latest your-registry/security-auto-remediation:v1.0.0

# Push to registry
docker push your-registry/security-auto-remediation:v1.0.0
\`\`\`

### Docker Compose Production

\`\`\`bash
# Start all services
docker-compose -f docker/docker-compose.yml up -d

# View logs
docker-compose logs -f app

# Stop services
docker-compose down
\`\`\`

### Docker Health Checks

The container includes built-in health checks:

\`\`\`bash
# Check container health
docker ps
# Should show "healthy" status after ~60s

# Manual health check
docker exec security-auto-remediation curl -f http://localhost:3002/api/health
\`\`\`

---

## Kubernetes Production Deployment

### Step 1: Prepare Cluster

\`\`\`bash
# Verify kubectl connection
kubectl cluster-info

# Create namespaces
kubectl apply -f k8s/namespaces/
\`\`\`

### Step 2: Configure Secrets

\`\`\`bash
# Create secrets from environment
kubectl create secret generic auto-remediation-secrets \
  --from-literal=DATABASE_URL='postgresql://...' \
  --from-literal=POE_COOKIE='your_cookie' \
  --from-literal=POSTGRES_USER='postgres' \
  --from-literal=POSTGRES_PASSWORD='your_secure_password' \
  --from-literal=CROWDSEC_API_KEY='your_key' \
  -n auto-remediation-prod

# Verify secrets
kubectl get secrets -n auto-remediation-prod
\`\`\`

**Security Best Practice**: Use Sealed Secrets or external secret management (Vault, AWS Secrets Manager).

### Step 3: Deploy with Script

\`\`\`bash
chmod +x scripts/deploy-k8s.sh
./scripts/deploy-k8s.sh
\`\`\`

The script will:
1. Create namespaces
2. Apply RBAC
3. Deploy PostgreSQL
4. Deploy Redis
5. Deploy application
6. Wait for readiness
7. Run migrations

### Step 4: Manual Deployment (Alternative)

\`\`\`bash
# Deploy to staging first
kubectl apply -f k8s/rbac/ -n auto-remediation-staging
kubectl apply -f k8s/deployments/postgres.yaml -n auto-remediation-staging
kubectl apply -f k8s/deployments/redis.yaml -n auto-remediation-staging

# Wait for databases
kubectl wait --for=condition=ready pod -l app=postgres -n auto-remediation-staging --timeout=300s
kubectl wait --for=condition=ready pod -l app=redis -n auto-remediation-staging --timeout=300s

# Deploy application
kubectl apply -f k8s/deployments/app.yaml -n auto-remediation-staging

# Verify deployment
kubectl get pods -n auto-remediation-staging
kubectl logs -f deployment/auto-remediation -n auto-remediation-staging

# Run migrations
POD=$(kubectl get pod -l app=auto-remediation -n auto-remediation-staging -o jsonpath='{.items[0].metadata.name}')
kubectl exec -it $POD -n auto-remediation-staging -- npm run db:migrate

# Test in staging
kubectl port-forward svc/auto-remediation 3002:3002 -n auto-remediation-staging
curl http://localhost:3002/api/health

# Deploy to production (after staging verification)
kubectl apply -f k8s/rbac/ -n auto-remediation-prod
kubectl apply -f k8s/deployments/ -n auto-remediation-prod
\`\`\`

### Step 5: Configure Ingress (Optional)

Edit `k8s/deployments/app.yaml` with your domain:

\`\`\`yaml
spec:
  tls:
  - hosts:
    - auto-remediation.yourdomain.com
    secretName: auto-remediation-tls
  rules:
  - host: auto-remediation.yourdomain.com
\`\`\`

### Step 6: Setup Monitoring

\`\`\`bash
# Deploy Prometheus (if not already installed)
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install prometheus prometheus-community/prometheus

# Configure scraping
kubectl apply -f docker/prometheus/prometheus.yml
\`\`\`

---

## Configuration

### Environment Variables

All configuration is done via environment variables. See [.env.example](./.env.example) for complete list.

#### Critical Configuration

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | Yes | Redis connection string |
| `POE_COOKIE` | Yes | poe.com authentication cookie |
| `SHADOWOPS_RPC_URL` | No | Discord bot RPC endpoint |
| `CROWDSEC_API_KEY` | No | CrowdSec API key |

#### Scanner Configuration

\`\`\`bash
# Enable/disable scanners
TRIVY_ENABLED=true
APT_SCANNER_ENABLED=true
NPM_AUDIT_ENABLED=true
CONFIG_AUDITOR_ENABLED=true
CROWDSEC_ENABLED=true
AIDE_ENABLED=true

# Scanner settings
TRIVY_SEVERITY=CRITICAL,HIGH
TRIVY_TIMEOUT=300
\`\`\`

#### AI Configuration

\`\`\`bash
# AI models
CHATGPT_MODEL=GPT-4-Turbo
CLAUDE_MODEL=Claude-3-Opus

# Confidence threshold
AI_MIN_CONFIDENCE=80

# Rate limiting
AI_RATE_LIMIT_REQUESTS=10
AI_RATE_LIMIT_WINDOW_MS=60000
\`\`\`

#### Safety Configuration

\`\`\`bash
# Auto-remediation
ENABLE_AUTO_REMEDIATION=true
MAX_CONCURRENT_REMEDIATIONS=3

# Deployment
STAGING_HEALTH_CHECK_WAIT_SECONDS=30
ROLLBACK_ON_ERROR=true
PROGRESSIVE_ROLLOUT_ENABLED=true
\`\`\`

### Kubernetes Configuration

Edit values in `k8s/deployments/app.yaml`:

- **Replicas**: Default 3 (adjust based on load)
- **Resources**: CPU/Memory limits
- **Health checks**: Timeouts and thresholds
- **Ingress**: Domain and TLS settings

---

## Monitoring

### Health Checks

\`\`\`bash
# Application health
curl http://localhost:3002/api/health

# Readiness
curl http://localhost:3002/api/health/ready

# Liveness
curl http://localhost:3002/api/health/live

# AI services
curl http://localhost:3002/api/ai/health
\`\`\`

### Logs

\`\`\`bash
# Docker Compose
docker-compose logs -f app

# Kubernetes
kubectl logs -f deployment/auto-remediation -n auto-remediation-prod

# Filter errors only
kubectl logs deployment/auto-remediation -n auto-remediation-prod | grep ERROR
\`\`\`

### Metrics

Prometheus metrics available at `/api/metrics`:

- `ai_requests_total`: Total AI requests
- `ai_request_duration_seconds`: AI request latency
- `remediation_jobs_total`: Total remediation jobs
- `remediation_success_rate`: Success rate percentage
- `vulnerabilities_detected_total`: Total vulnerabilities found

### Prometheus Queries

\`\`\`promql
# AI request rate
rate(ai_requests_total[5m])

# Remediation success rate
rate(remediation_jobs_total{status="success"}[1h]) / rate(remediation_jobs_total[1h])

# P99 AI latency
histogram_quantile(0.99, ai_request_duration_seconds_bucket)
\`\`\`

---

## Troubleshooting

### Issue: POE_COOKIE Invalid

**Symptoms**: AI services return authentication errors

**Solution**:
1. Extract fresh cookie from poe.com (see AI_INTEGRATION.md)
2. Update secret in Kubernetes:
   \`\`\`bash
   kubectl create secret generic auto-remediation-secrets \
     --from-literal=POE_COOKIE='new_cookie' \
     --dry-run=client -o yaml | kubectl apply -f -
   \`\`\`
3. Restart pods:
   \`\`\`bash
   kubectl rollout restart deployment/auto-remediation -n auto-remediation-prod
   \`\`\`

### Issue: Database Connection Failed

**Symptoms**: Application fails to start, database errors in logs

**Solution**:
1. Check PostgreSQL is running:
   \`\`\`bash
   kubectl get pods -n auto-remediation-prod | grep postgres
   \`\`\`
2. Verify DATABASE_URL secret
3. Test connection from pod:
   \`\`\`bash
   kubectl exec -it <pod-name> -n auto-remediation-prod -- psql $DATABASE_URL
   \`\`\`

### Issue: High Memory Usage

**Symptoms**: OOM kills, performance degradation

**Solution**:
1. Check current usage:
   \`\`\`bash
   kubectl top pods -n auto-remediation-prod
   \`\`\`
2. Increase memory limits in app.yaml:
   \`\`\`yaml
   resources:
     limits:
       memory: "4Gi"  # Increase from 2Gi
   \`\`\`
3. Reduce concurrent remediations:
   \`\`\`bash
   MAX_CONCURRENT_REMEDIATIONS=1
   \`\`\`

### Issue: Deployment Failed

**Symptoms**: Pods in CrashLoopBackOff

**Solution**:
1. Check pod logs:
   \`\`\`bash
   kubectl logs <pod-name> -n auto-remediation-prod
   \`\`\`
2. Check events:
   \`\`\`bash
   kubectl describe pod <pod-name> -n auto-remediation-prod
   \`\`\`
3. Rollback if needed:
   \`\`\`bash
   kubectl rollout undo deployment/auto-remediation -n auto-remediation-prod
   \`\`\`

### Issue: Discord Updates Not Working

**Symptoms**: No messages in Discord channel

**Solution**:
1. Verify SHADOWOPS_RPC_URL is correct
2. Test endpoint:
   \`\`\`bash
   curl -X POST $SHADOWOPS_RPC_URL \
     -H "Content-Type: application/json" \
     -d '{"test": true}'
   \`\`\`
3. Check ShadowOps bot logs

---

## Backup & Recovery

### Database Backup

\`\`\`bash
# Manual backup
kubectl exec -it postgres-pod -n auto-remediation-prod -- \
  pg_dump -U postgres auto_remediation > backup.sql

# Automated daily backups (cronjob)
kubectl apply -f k8s/cronjobs/backup.yaml
\`\`\`

### Restore from Backup

\`\`\`bash
kubectl exec -i postgres-pod -n auto-remediation-prod -- \
  psql -U postgres auto_remediation < backup.sql
\`\`\`

---

## Scaling

### Horizontal Scaling

\`\`\`bash
# Scale up
kubectl scale deployment/auto-remediation --replicas=5 -n auto-remediation-prod

# Auto-scaling
kubectl autoscale deployment/auto-remediation \
  --cpu-percent=70 \
  --min=3 \
  --max=10 \
  -n auto-remediation-prod
\`\`\`

### Vertical Scaling

Edit resources in `k8s/deployments/app.yaml`:

\`\`\`yaml
resources:
  requests:
    memory: "1Gi"
    cpu: "1000m"
  limits:
    memory: "4Gi"
    cpu: "4000m"
\`\`\`

---

## Security Considerations

1. **Secrets Management**: Use Sealed Secrets or external secret store
2. **Network Policies**: Restrict pod-to-pod communication
3. **RBAC**: Use least-privilege service accounts
4. **Image Security**: Scan Docker images with Trivy
5. **Cookie Rotation**: Rotate POE_COOKIE every 7 days
6. **Audit Logging**: Enable audit logs for all operations
7. **TLS**: Use TLS for all external communications

---

## Support

For issues and questions:
- Check logs first
- Review troubleshooting section
- Open GitHub issue with logs and configuration (sanitized)

---

**Deployment Complete! 🚀**
