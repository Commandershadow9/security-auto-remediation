#!/bin/bash

set -e

echo "🚀 Security Auto-Remediation System - Setup Script"
echo "=================================================="

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 20+"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
    echo "❌ Node.js version must be >= 20 (current: $NODE_VERSION)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Check for required tools
echo ""
echo "Checking for required tools..."

MISSING_TOOLS=()

if ! command -v docker &> /dev/null; then
    MISSING_TOOLS+=("docker")
fi

if ! command -v kubectl &> /dev/null; then
    MISSING_TOOLS+=("kubectl")
fi

if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL client (psql) not found - database operations may fail"
fi

if [ ${#MISSING_TOOLS[@]} -gt 0 ]; then
    echo "❌ Missing required tools: ${MISSING_TOOLS[*]}"
    echo "   Please install them and try again"
    exit 1
fi

echo "✅ All required tools are installed"

# Install npm dependencies
echo ""
echo "Installing npm dependencies..."
npm install

echo "✅ Dependencies installed"

# Check for .env file
echo ""
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "📝 Please edit .env with your configuration"
    echo "   Especially important:"
    echo "   - DATABASE_URL"
    echo "   - POE_COOKIE (see AI_INTEGRATION.md)"
    echo ""
    read -p "Press Enter to continue after configuring .env..."
fi

echo "✅ .env file exists"

# Test database connection
echo ""
echo "Testing database connection..."
if ! npm run db:test 2>/dev/null; then
    echo "⚠️  Could not connect to database"
    echo "   Please ensure PostgreSQL is running and DATABASE_URL is correct"
    echo "   You can skip this for now and run migrations later"
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    echo "✅ Database connection successful"

    # Run migrations
    echo ""
    echo "Running database migrations..."
    npm run db:migrate
    echo "✅ Migrations completed"
fi

# Build application
echo ""
echo "Building application..."
npm run build
echo "✅ Build successful"

# Test AI connection (optional)
echo ""
read -p "Test AI connection (poe-api)? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    if ! npm run test:ai-connection; then
        echo "⚠️  AI connection test failed"
        echo "   Please check POE_COOKIE in .env (see AI_INTEGRATION.md)"
    else
        echo "✅ AI connection successful"
    fi
fi

echo ""
echo "=================================================="
echo "✅ Setup completed successfully!"
echo ""
echo "Next steps:"
echo "  1. Review and configure .env file"
echo "  2. Start development: npm run start:dev"
echo "  3. Or use Docker: docker-compose up"
echo "  4. Access API: http://localhost:3002/api"
echo "  5. Check health: http://localhost:3002/api/health"
echo ""
echo "For Kubernetes deployment:"
echo "  ./scripts/deploy-k8s.sh"
echo ""
