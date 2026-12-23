@echo off
setlocal enabledelayedexpansion

if not defined SKIP_MIGRATE set "SKIP_MIGRATE=0"
if /I "%~1"=="--no-migrate" set "SKIP_MIGRATE=1"

echo ========================================
echo   A1 Platform Startup Script
echo ========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js ^>= 18.0.0 from https://nodejs.org/
    pause
    exit /b 1
)

REM Check if npm is installed
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] npm is not installed or not in PATH.
    pause
    exit /b 1
)

echo [OK] Node.js and npm found.
echo.

REM Check if Docker is available
set "DOCKER_AVAILABLE=0"
where docker >nul 2>nul
if %errorlevel% equ 0 (
    docker info >nul 2>nul
    if %errorlevel% equ 0 (
        set "DOCKER_AVAILABLE=1"
    )
)

if %DOCKER_AVAILABLE% equ 1 (
    echo [OK] Docker is available. Starting PostgreSQL and Redis...
    start "A1 - Databases" cmd /c "cd /d D:\Mya1\backend-new && docker-compose up postgres redis"
    echo [INFO] Waiting for databases to be ready...
    call :waitForDatabases
    if !errorlevel! neq 0 (
        echo [ERROR] Databases did not become ready within 120 seconds.
        pause
        exit /b 1
    )
    echo [OK] Databases are ready.
    echo.
) else (
    echo [WARN] Docker is not available. Skipping database startup.
    echo Make sure PostgreSQL ^>= 15 and Redis ^>= 7 are running manually.
)

echo.
if /I "!SKIP_MIGRATE!"=="1" (
    echo [WARN] Skipping database migrations ^(SKIP_MIGRATE=1 / --no-migrate^).
) else (
    echo [INFO] Running pending database migrations...
    cd /d D:\Mya1\backend-new
    call npm run db:migrate
    if !errorlevel! neq 0 (
        echo [ERROR] Database migrations failed. Fix migrations before starting services.
        echo         You can skip with: start.bat --no-migrate  ^(or set SKIP_MIGRATE=1^)
        pause
        exit /b 1
    )
    echo [OK] Database migrations completed.
)

echo.
echo Checking dependencies...
echo.

REM Install backend dependencies if node_modules doesn't exist
if not exist "D:\Mya1\backend-new\node_modules" (
    echo [INFO] Installing backend dependencies... This may take a few minutes.
    cd /d D:\Mya1\backend-new
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Backend npm install failed.
        pause
        exit /b 1
    )
    echo [OK] Backend dependencies installed.
) else (
    echo [OK] Backend dependencies already installed.
)

REM Install frontend dependencies if node_modules doesn't exist
if not exist "D:\Mya1\frontend-new\node_modules" (
    echo [INFO] Installing frontend dependencies... This may take a few minutes.
    cd /d D:\Mya1\frontend-new
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Frontend npm install failed.
        pause
        exit /b 1
    )
    echo [OK] Frontend dependencies installed.
) else (
    echo [OK] Frontend dependencies already installed.
)

echo.
echo ========================================
echo   Starting Services Sequentially
echo ========================================
echo.

REM Function to start a service and wait for health
call :startService "A1 - API Gateway" "cd /d D:\Mya1\backend-new && npm run start:gateway" 3000 "/health" "API Gateway"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start API Gateway. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Auth Service" "cd /d D:\Mya1\backend-new && npm run start:auth" 3001 "/health" "Auth Service"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Auth Service. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Core API" "cd /d D:\Mya1\backend-new && npm run start:core" 3002 "/health" "Core API"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Core API. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Media Service" "cd /d D:\Mya1\backend-new && npm run start:media" 3003 "/health" "Media Service"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Media Service. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Messaging Service" "cd /d D:\Mya1\backend-new && npm run start:messaging" 3004 "/health" "Messaging Service"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Messaging Service. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Search Service" "cd /d D:\Mya1\backend-new && npm run start:search" 3005 "/health" "Search Service"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Search Service. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Notifications Service" "cd /d D:\Mya1\backend-new && npm run start:notifications" 3006 "/health" "Notifications Service"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Notifications Service. Stopping startup sequence.
    pause
    exit /b 1
)

call :startService "A1 - Network Service" "cd /d D:\Mya1\backend-new && npm run start:network" 3008 "/health" "Network Service"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Network Service. Stopping startup sequence.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   Starting Frontend
echo ========================================
echo.

call :startService "A1 - Frontend" "cd /d D:\Mya1\frontend-new && npm run dev" 3007 "/" "Frontend"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start Frontend.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   All Services Started Successfully!
echo ========================================
echo.
echo Services:
echo   - Frontend:         http://localhost:3007
echo   - API Gateway:      http://localhost:3000
echo   - Auth Service:     http://localhost:3001
echo   - Core API:         http://localhost:3002
echo   - Media Service:    http://localhost:3003
echo   - Messaging Service: http://localhost:3004
echo   - Search Service:   http://localhost:3005
echo   - Notifications:    http://localhost:3006
echo   - Network Service:  http://localhost:3008
echo.
echo Close this window to stop all services.
echo.
pause
exit /b 0

:startService
setlocal enabledelayedexpansion
set "WINDOW_TITLE=%~1"
set "COMMAND=%~2"
set "PORT=%~3"
set "HEALTH_PATH=%~4"
set "SERVICE_NAME=%~5"

echo [INFO] Killing any existing process on port !PORT!...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do (
    taskkill /PID %%a /F >nul 2>&1
)
timeout /t 2 /nobreak >nul

echo [INFO] Starting !SERVICE_NAME!...
start "!WINDOW_TITLE!" cmd /c "!COMMAND!"

echo [INFO] Waiting for !SERVICE_NAME! to start on port !PORT!...
call :waitForPort !PORT! 60
if !errorlevel! neq 0 (
    echo [ERROR] !SERVICE_NAME! did not start on port !PORT! within 60 seconds.
    echo Check the '!WINDOW_TITLE!' window for errors.
    endlocal
    exit /b 1
)

echo [OK] !SERVICE_NAME! is running on port !PORT!.
echo.

endlocal
exit /b 0

:waitForDatabases
set "ELAPSED=0"
set "TIMEOUT=120"
set "POSTGRES_READY=0"
set "REDIS_READY=0"

:waitForDatabasesLoop
if !ELAPSED! geq !TIMEOUT! (
    exit /b 1
)

docker exec a1-postgres pg_isready -U user -d a1platform >nul 2>&1
if !errorlevel! equ 0 set "POSTGRES_READY=1"

docker exec a1-redis redis-cli ping >nul 2>&1
if !errorlevel! equ 0 set "REDIS_READY=1"

if !POSTGRES_READY! equ 1 if !REDIS_READY! equ 1 (
    exit /b 0
)

timeout /t 2 /nobreak >nul
set /a "ELAPSED+=2"
goto waitForDatabasesLoop

:waitForPort
set "PORT=%~1"
set "TIMEOUT=%~2"
set /a "ELAPSED=0"

:waitLoop
if %ELAPSED% geq %TIMEOUT% (
    exit /b 1
)

netstat -ano | findstr :%PORT% | findstr LISTENING >nul 2>&1
if %errorlevel% equ 0 (
    exit /b 0
)

timeout /t 1 /nobreak >nul
set /a "ELAPSED+=1"
goto waitLoop
