@echo off
chcp 65001 >nul
echo ========================================
echo   DaoShu AI - Starting Services
echo ========================================
echo.

REM Check if Docker is running
docker ps >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not running
    echo Please start Docker Desktop first
    pause
    exit /b 1
)

REM Start databases
echo [INFO] Starting databases...
docker compose -f docker-compose-db.yml --env-file .env start

REM Wait a moment
timeout /t 3 /nobreak >nul

REM Start backend
echo [INFO] Starting backend...
cd /d "%~dp0daoshu\server"
start "DaoShu Backend" cmd /k "npm start"

REM Wait a moment
timeout /t 5 /nobreak >nul

REM Start frontend
echo [INFO] Starting frontend...
cd /d "%~dp0daoshu"
start "DaoShu Frontend" cmd /k "npm run dev"

REM Wait for services to start
timeout /t 10 /nobreak >nul

REM Open browser to editor page
echo [INFO] Opening browser...
start http://localhost:5173/editor

echo.
echo [OK] All services started!
echo.
echo Access URLs:
echo   Editor:   http://localhost:5173/editor
echo   Frontend: http://localhost:5173
echo   Backend:  http://localhost:5174
echo   Neo4j:    http://localhost:7474
echo.
pause
