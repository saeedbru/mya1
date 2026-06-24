#!/bin/bash

# Fast Build Script for Linux/VPS Server
# Usage: ./fast-build-server.sh or bash fast-build-server.sh

echo "???? Starting optimized build process on server..."

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "??? Error: package.json not found. Please run this script from the project root."
    exit 1
fi

# Clean previous build
echo "???? Cleaning previous build..."
rm -rf build/

# Export environment variables for Linux
export NODE_OPTIONS="--max-old-space-size=4096 --no-deprecation"
export GENERATE_SOURCEMAP="false"
export DISABLE_ESLINT_PLUGIN="true" 
export TSC_COMPILE_ON_ERROR="true"
export FAST_REFRESH="false"

echo "??? Building with optimizations..."
start_time=$(date +%s)

# Run the build
if npm run build; then
    end_time=$(date +%s)
    build_time=$((end_time - start_time))
    echo "??? Build completed in ${build_time} seconds!"
    
    # Show build size
    if [ -d "build" ]; then
        build_size=$(du -sh build/ | cut -f1)
        echo "???? Build size: ${build_size}"
    fi
else
    echo "??? Build failed!"
    exit 1
fi
