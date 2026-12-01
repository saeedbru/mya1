@echo off
setlocal enabledelayedexpansion

echo ========================================
echo   A1 Platform Shutdown Script
echo ========================================
echo.
echo ========================================
echo   Stopping Services
echo ========================================
echo.

REM Function to kill process on a specific port
call :killPort 3007 "Frontend"
call :killPort 3000 "API Gateway"
call :killPort 3001 "Auth Service"
call :killPort 3002 "Core API"
call :killPort 3003 "Media Service"
call :killPort 3004 "Messaging Service"
call :killPort 3005 "Search Service"
call :killPort 3006 "Notifications Service"
call :killPort 3008 "Network Service"

echo.
echo ========================================
echo   Cleaning Up Remaining Processes
echo ========================================
echo.

REM Kill any remaining node/npm processes from the project directories
echo [INFO] Checking for remaining Node.js processes...
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3001 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3002 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3003 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3004 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3005 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3006 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3007 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1
for /f "tokens=2" %%i in ('netstat -ano ^| findstr :3008 ^| findstr LISTENING') do taskkill /F /PID %%i >nul 2>&1

echo.
echo ========================================
echo   All Services Stopped
echo ========================================
echo.
pause
exit /b 0

:killPort
setlocal enabledelayedexpansion
set "PORT=%~1"
set "NAME=%~2"

echo [INFO] Stopping %NAME% (port %PORT%)...

for /f "tokens=2,5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do (
    set "PID=%%a"
    for /f "tokens=*" %%p in ("!PID!") do (
        tasklist /FI "PID eq %%p" 2>nul | findstr /I "node.exe" >nul
        if !errorlevel! equ 0 (
            echo [OK] Found Node.js process %%p on port %PORT%. Stopping...
            taskkill /F /PID %%p >nul 2>&1
            if !errorlevel! equ 0 (
                echo [OK] %NAME% stopped successfully.
            ) else (
                echo [WARN] Could not stop process %%p. It may require manual termination.
            )
        ) else (
            echo [WARN] No Node.js process found on port %PORT%. %NAME% may already be stopped.
        )
    )
)

endlocal
exit /b 0
