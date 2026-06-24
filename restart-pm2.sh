#!/bin/bash

# Quick restart script for PM2 processes
echo "🔄 Restarting A1 services..."

# Stop current processes
pm2 delete a1-frontend a1-backend 2>/dev/null || true

# Make sure build is up to date
echo "📦 Checking build..."
if [ ! -d "build" ]; then
    echo "🏗️  No build found, building..."
    npm run build:smart
fi

# Start with PM2
echo "🚀 Starting services..."

# Start backend
pm2 start a1-backend/server.js --name "a1-backend" --env production

# Start frontend
pm2 start serve-build.js --name "a1-frontend" --env production

# Show status
pm2 status

echo "✅ Restart completed!"
echo ""
echo "Check logs with:"
echo "pm2 logs a1-frontend"
echo "pm2 logs a1-backend"