#!/bin/bash

# Stop Production Servers Script

echo "???? Stopping A1 Production Servers"
echo "================================="

# Read PIDs from files if they exist
if [ -f .backend.pid ]; then
    BACKEND_PID=$(cat .backend.pid)
    if kill -0 $BACKEND_PID 2>/dev/null; then
        kill $BACKEND_PID
        echo "??? Backend stopped (PID: $BACKEND_PID)"
    else
        echo "??????  Backend process not running"
    fi
    rm -f .backend.pid
fi

if [ -f .frontend.pid ]; then
    FRONTEND_PID=$(cat .frontend.pid)
    if kill -0 $FRONTEND_PID 2>/dev/null; then
        kill $FRONTEND_PID
        echo "??? Frontend stopped (PID: $FRONTEND_PID)"
    else
        echo "??????  Frontend process not running"
    fi
    rm -f .frontend.pid
fi

# Kill any remaining processes
echo ""
echo "???? Killing any remaining processes..."
pkill -f "node.*serve-build" && echo "??? Killed serve-build processes"
pkill -f "node.*server.js" && echo "??? Killed server.js processes"
pkill -f "npm.*start" && echo "??? Killed npm start processes"

echo ""
echo "??? All processes stopped"
