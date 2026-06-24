#!/bin/bash

# Complete Production Deployment Script
# Fixes the localhost API URL issue

SERVER_IP=${SERVER_IP:-"45.84.156.110"}
FRONTEND_URL="http://${SERVER_IP}:3000"
BACKEND_URL="http://${SERVER_IP}:5000"

echo "???? A1 Production Deployment"
echo "==========================="
echo "Server IP: $SERVER_IP"
echo "Frontend: $FRONTEND_URL"
echo "Backend: $BACKEND_URL"
echo ""

# Step 1: Stop existing processes
echo "1?????? Stopping existing processes..."
pkill -f "node.*serve-build" 2>/dev/null || true
pkill -f "node.*server.js" 2>/dev/null || true
pkill -f "npm.*start" 2>/dev/null || true
sleep 2
echo "??? Processes stopped"

# Step 2: Clean previous build
echo ""
echo "2?????? Cleaning previous build..."
rm -rf build/
rm -rf node_modules/.cache/ 2>/dev/null || true
echo "??? Clean completed"

# Step 3: Environment setup
echo ""
echo "3?????? Setting up environment..."

# Create/update frontend .env.production
cat > .env.production << EOF
# Production Environment - Frontend
REACT_APP_API_URL=$BACKEND_URL
REACT_APP_ENV=production
REACT_APP_DEBUG=false
GENERATE_SOURCEMAP=false
DISABLE_ESLINT_PLUGIN=true
TSC_COMPILE_ON_ERROR=true
CI=false
FAST_REFRESH=false
EOF

# Create/update backend .env.production
cat > a1-backend/.env.production << EOF
# Production Environment - Backend
PORT=5000
NODE_ENV=production
DB_URL=mongodb://$SERVER_IP:27017/a1_prod
DB_NAME=a1_prod
FRONTEND_URL=$FRONTEND_URL,https://$SERVER_IP:3000,http://localhost:3000,http://127.0.0.1:3000
JWT_SECRET=your_very_secure_secret_key_for_production_change_this_immediately
UPLOADS_DIR=./a1-backend/uploads
MAX_FILE_SIZE=10485760
EMAIL_HOST=smtp.your-email-provider.com
EMAIL_PORT=587
EMAIL_USER=your_production_email@domain.com
EMAIL_PASS=your_production_email_password
DEBUG=false
LOG_LEVEL=error
COMPRESSION=true
HELMET=true
RATE_LIMIT=true
SERVER_IP=$SERVER_IP
EOF

echo "??? Environment files created"

# Step 4: Build frontend
echo ""
echo "4?????? Building frontend..."

export NODE_ENV=production
export REACT_APP_API_URL=$BACKEND_URL
export GENERATE_SOURCEMAP=false
export DISABLE_ESLINT_PLUGIN=true
export TSC_COMPILE_ON_ERROR=true
export CI=false
export FAST_REFRESH=false

# Try optimized build script first
if [ -f "fast-build-vps.js" ]; then
    echo "Using optimized build script..."
    if node fast-build-vps.js; then
        echo "??? Optimized build successful"
    else
        echo "??????  Optimized build failed, trying standard build..."
        NODE_OPTIONS="--max-old-space-size=4096 --no-deprecation" npm run build
    fi
else
    echo "Using standard build..."
    NODE_OPTIONS="--max-old-space-size=4096 --no-deprecation" npm run build
fi

if [ ! -d "build" ]; then
    echo "??? Build failed - no build directory created"
    exit 1
fi

echo "??? Frontend build completed"

# Step 5: Start backend
echo ""
echo "5?????? Starting backend..."
cd a1-backend || exit 1

# Ensure data directory and files exist
mkdir -p data uploads
if [ ! -f data/users.json ]; then
    echo "[]" > data/users.json
fi
if [ ! -f data/projects.json ]; then
    echo "[]" > data/projects.json
fi

NODE_ENV=production nohup node server.js > ../backend.log 2>&1 &
BACKEND_PID=$!
cd ..

# Wait a moment and check if backend started
sleep 3
if kill -0 $BACKEND_PID 2>/dev/null; then
    echo "??? Backend started (PID: $BACKEND_PID)"
else
    echo "??? Backend failed to start"
    echo "Backend log:"
    tail -20 backend.log
    exit 1
fi

# Step 6: Start frontend server
echo ""
echo "6?????? Starting frontend server..."
nohup node serve-build.js > frontend.log 2>&1 &
FRONTEND_PID=$!

# Wait and check frontend
sleep 3
if kill -0 $FRONTEND_PID 2>/dev/null; then
    echo "??? Frontend started (PID: $FRONTEND_PID)"
else
    echo "??? Frontend failed to start"
    echo "Frontend log:"
    tail -20 frontend.log
    exit 1
fi

# Step 7: Health check
echo ""
echo "7?????? Running health check..."
sleep 5

# Test backend
if curl -s "$BACKEND_URL/health" >/dev/null; then
    echo "??? Backend health check passed"
else
    echo "??? Backend health check failed"
fi

# Test frontend
if curl -s "$FRONTEND_URL" >/dev/null; then
    echo "??? Frontend health check passed"
else
    echo "??? Frontend health check failed"
fi

# Step 8: Summary
echo ""
echo "???? Deployment Summary"
echo "===================="
echo "Frontend: $FRONTEND_URL (PID: $FRONTEND_PID)"
echo "Backend:  $BACKEND_URL (PID: $BACKEND_PID)"
echo ""
echo "???? Useful Commands:"
echo "  Check backend logs: tail -f backend.log"
echo "  Check frontend logs: tail -f frontend.log"
echo "  Stop backend: kill $BACKEND_PID"
echo "  Stop frontend: kill $FRONTEND_PID"
echo "  Test login: ./debug-login.sh"
echo ""
echo "???? Access your application:"
echo "  Frontend: $FRONTEND_URL"
echo "  Backend API: $BACKEND_URL"
echo "  Health Check: $BACKEND_URL/health"

# Save PIDs for easy management
echo "$BACKEND_PID" > .backend.pid
echo "$FRONTEND_PID" > .frontend.pid
echo ""
echo "??? Deployment completed successfully!"
