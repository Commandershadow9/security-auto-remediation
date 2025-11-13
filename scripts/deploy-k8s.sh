#!/bin/bash

set -e

echo "☸️  Kubernetes Deployment Script"
echo "================================"

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo "❌ kubectl is not installed"
    exit 1
fi

# Check kubectl context
CURRENT_CONTEXT=$(kubectl config current-context)
echo "Current kubectl context: $CURRENT_CONTEXT"
read -p "Deploy to this context? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Aborted"
    exit 1
fi

# Select environment
echo ""
echo "Select deployment environment:"
echo "  1) Staging"
echo "  2) Production"
read -p "Choice (1 or 2): " ENV_CHOICE

if [ "$ENV_CHOICE" == "1" ]; then
    NAMESPACE="auto-remediation-staging"
    ENV="staging"
elif [ "$ENV_CHOICE" == "2" ]; then
    NAMESPACE="auto-remediation-prod"
    ENV="production"
else
    echo "❌ Invalid choice"
    exit 1
fi

echo "Deploying to $ENV ($NAMESPACE)"

# Create namespaces
echo ""
echo "Creating namespaces..."
kubectl apply -f k8s/namespaces/

# Create RBAC
echo ""
echo "Creating RBAC..."
kubectl apply -f k8s/rbac/

# Create secrets (if not exists)
echo ""
if ! kubectl get secret auto-remediation-secrets -n $NAMESPACE &> /dev/null; then
    echo "⚠️  Secret 'auto-remediation-secrets' not found in $NAMESPACE"
    echo "Creating from example (you MUST update with real values!)"
    kubectl apply -f k8s/secrets/secrets.example.yaml -n $NAMESPACE
    echo "⚠️  IMPORTANT: Update the secret with real values:"
    echo "   kubectl edit secret auto-remediation-secrets -n $NAMESPACE"
    read -p "Press Enter after updating the secret..."
else
    echo "✅ Secret already exists"
fi

# Deploy PostgreSQL
echo ""
echo "Deploying PostgreSQL..."
kubectl apply -f k8s/deployments/postgres.yaml -n $NAMESPACE

# Deploy Redis
echo ""
echo "Deploying Redis..."
kubectl apply -f k8s/deployments/redis.yaml -n $NAMESPACE

# Wait for database to be ready
echo ""
echo "Waiting for PostgreSQL to be ready..."
kubectl wait --for=condition=ready pod -l app=postgres -n $NAMESPACE --timeout=300s

# Wait for Redis to be ready
echo "Waiting for Redis to be ready..."
kubectl wait --for=condition=ready pod -l app=redis -n $NAMESPACE --timeout=300s

# Build and push Docker image (if needed)
echo ""
read -p "Build and push new Docker image? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Building Docker image..."
    docker build -t security-auto-remediation:latest -f docker/Dockerfile .

    echo "Tagging image..."
    IMAGE_TAG="security-auto-remediation:$(date +%Y%m%d-%H%M%S)"
    docker tag security-auto-remediation:latest $IMAGE_TAG

    echo "✅ Image built: $IMAGE_TAG"
    echo "⚠️  You may need to push this to your container registry"
fi

# Deploy application
echo ""
echo "Deploying application..."
kubectl apply -f k8s/deployments/app.yaml -n $NAMESPACE

# Wait for deployment
echo ""
echo "Waiting for deployment to be ready..."
kubectl wait --for=condition=available deployment/auto-remediation -n $NAMESPACE --timeout=600s

# Show status
echo ""
echo "Deployment Status:"
kubectl get pods -n $NAMESPACE
echo ""
kubectl get services -n $NAMESPACE

# Run database migrations
echo ""
read -p "Run database migrations? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    POD=$(kubectl get pod -l app=auto-remediation -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')
    echo "Running migrations on pod: $POD"
    kubectl exec -it $POD -n $NAMESPACE -- npm run db:migrate
    echo "✅ Migrations completed"
fi

echo ""
echo "================================"
echo "✅ Deployment completed!"
echo ""
echo "Check status:"
echo "  kubectl get pods -n $NAMESPACE"
echo "  kubectl logs -f deployment/auto-remediation -n $NAMESPACE"
echo ""
echo "Access API:"
echo "  kubectl port-forward svc/auto-remediation 3002:3002 -n $NAMESPACE"
echo "  Then visit: http://localhost:3002/api/health"
echo ""
