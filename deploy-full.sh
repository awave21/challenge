#!/bin/bash

# ChallengeArsenBot Full Deployment Script
# Deploys both frontend and backend changes
# Usage: ./deploy-full.sh

set -e  # Exit on any error

echo "🚀 Starting full ChallengeArsenBot deployment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    print_error "package.json not found. Run this script from the project root directory."
    exit 1
fi

# Step 1: Create backup of frontend
print_status "Creating backup of current production frontend..."
BACKUP_DIR="/var/www/html.backup.$(date +%Y%m%d_%H%M%S)"
if sudo cp -r /var/www/html "$BACKUP_DIR" 2>/dev/null; then
    print_status "Frontend backup created: $BACKUP_DIR"
else
    print_warning "Could not create frontend backup (continuing anyway)"
fi

# Step 2: Build the frontend
print_status "Building production frontend assets..."
if npm run build; then
    print_status "Frontend build completed successfully"
else
    print_error "Frontend build failed!"
    exit 1
fi

# Step 3: Deploy frontend to production
print_status "Deploying frontend to production..."
if sudo cp -r dist/* /var/www/html/; then
    print_status "Frontend files copied to production"
else
    print_error "Frontend deployment failed!"
    exit 1
fi

# Step 4: Set correct permissions for frontend
print_status "Setting correct frontend permissions..."
if sudo chown -R www-data:www-data /var/www/html; then
    print_status "Frontend permissions updated"
else
    print_warning "Could not update frontend permissions"
fi

# Step 5: Restart backend server via PM2
print_status "Restarting backend server via PM2..."
if pm2 restart challengearsenbot-api; then
    print_status "Backend server restarted successfully"
else
    print_error "Failed to restart backend server!"
    exit 1
fi

# Step 6: Wait for server to start
print_status "Waiting for server to start..."
sleep 3

# Step 7: Check server status
print_status "Checking server status..."
if pm2 show challengearsenbot-api | grep -q "online"; then
    print_status "Backend server is running"
else
    print_error "Backend server failed to start!"
    pm2 status
    exit 1
fi

# Step 8: Verify frontend deployment
print_status "Verifying frontend deployment..."
if curl -s -I https://challengearsenbot.integration-ai.ru | grep -q "200 OK"; then
    print_status "Frontend is responding correctly"
else
    print_warning "Frontend verification failed - check manually"
fi

echo ""
echo -e "${GREEN}🎉 Full deployment completed successfully!${NC}"
echo -e "${YELLOW}📍 Site: https://challengearsenbot.integration-ai.ru${NC}"
echo -e "${YELLOW}📁 Frontend backup: $BACKUP_DIR${NC}"
echo -e "${YELLOW}🔧 Backend service: challengearsenbot${NC}"
echo ""
echo -e "${GREEN}Changes deployed:${NC}"
echo -e "  • Выбрана stateless JWT архитектура вместо гибридной системы"
echo -e "  • Исправлена генерация токенов - убраны случайные session_id"
echo -e "  • Синхронизирована схема БД с кодом - удалены ссылки на несуществующие таблицы"
echo -e "  • Очищена система от ролевого мусора и 'костылей'"
echo -e "  • Упрощена архитектура - теперь чистые JWT токены для Telegram бота"
echo ""