#!/bin/bash

# Complete deployment script for VPS server
# This script handles everything: update code, install deps, build, and restart

echo "???? A1 Project - VPS Deployment Script"
echo "======================================"

# Configuration
PROJECT_DIR="$HOME/A1"
BACKUP_DIR="$HOME/A1-backups/$(date +%Y%m%d-%H%M%S)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if we're in the right directory
if [ ! -f "$PROJECT_DIR/package.json" ]; then
    print_error "Project directory not found at $PROJECT_DIR"
    exit 1
fi

cd "$PROJECT_DIR" || exit 1

print_status "Current directory: $(pwd)"

# Step 1: Backup current build
if [ -d "build" ]; then
    print_status "Creating backup of current build..."
    mkdir -p "$BACKUP_DIR"
    cp -r build "$BACKUP_DIR/" 2>/dev/null || true
    print_success "Backup created at: $BACKUP_DIR"
fi

# Step 2: Update from git (optional)
if [ "$1" = "--update" ]; then
    print_status "Updating code from git..."
    git pull origin main || print_warning "Git pull failed, continuing with current code"
fi

# Step 3: Install/Update dependencies
if [ "$1" = "--fresh" ]; then
    print_status "Fresh install: removing node_modules..."
    rm -rf node_modules package-lock.json
    npm cache clean --force
fi

print_status "Installing dependencies..."
if npm install; then
    print_success "Dependencies installed successfully"
else
    print_error "Failed to install dependencies"
    exit 1
fi

# Step 4: Check system resources
print_status "Checking system resources..."
echo "Memory: $(free -h | grep '^Mem:' | awk '{print $3"/"$2}')"
echo "Disk: $(df -h . | tail -1 | awk '{print $3"/"$2" ("$5" used)"}')"

# Step 5: Build the application
print_status "Starting build process..."

# Set environment variables
export NODE_OPTIONS="--max-old-space-size=4096 --no-deprecation"
export GENERATE_SOURCEMAP="false"
export DISABLE_ESLINT_PLUGIN="true"
export TSC_COMPILE_ON_ERROR="true"
export CI="false"

# Remove old build
rm -rf build/

# Start timing
start_time=$(date +%s)

# Build with error handling
if npm run build:vps; then
    end_time=$(date +%s)
    build_time=$((end_time - start_time))
    print_success "Build completed in ${build_time} seconds!"
    
    # Show build info
    if [ -d "build" ]; then
        build_size=$(du -sh build/ 2>/dev/null | cut -f1 || echo "unknown")
        file_count=$(find build -type f | wc -l)
        print_success "Build size: ${build_size}, Files: ${file_count}"
    fi
else
    print_error "Build failed!"
    
    # Restore backup if available
    if [ -d "$BACKUP_DIR/build" ]; then
        print_status "Restoring backup..."
        cp -r "$BACKUP_DIR/build" ./
        print_warning "Backup restored"
    fi
    exit 1
fi

# Step 6: Restart PM2 services
print_status "Restarting PM2 services..."
if command -v pm2 > /dev/null; then
    pm2 restart a1-frontend || print_warning "Failed to restart a1-frontend"
    pm2 restart a1-backend || print_warning "Failed to restart a1-backend"
    pm2 save
    print_success "PM2 services restarted"
else
    print_warning "PM2 not found, skipping service restart"
fi

# Step 7: Final checks
print_status "Performing final checks..."
sleep 3

# Check if services are running
if command -v pm2 > /dev/null; then
    echo ""
    print_status "PM2 Status:"
    pm2 status
fi

# Check if frontend is responding
if curl -s "http://45.84.156.110:3000" > /dev/null; then
    print_success "Frontend is responding on port 3000"
else
    print_warning "Frontend not responding on port 3000"
fi

# Check if backend is responding  
if curl -s "http://45.84.156.110:5000/public/projects" > /dev/null; then
    print_success "Backend is responding on port 5000"
else
    print_warning "Backend not responding on port 5000"
fi

print_success "Deployment completed!"
echo ""
echo "???? Your A1 project has been successfully deployed!"
echo "Frontend: http://45.84.156.110:3000"
echo "Backend:  http://45.84.156.110:5000"
