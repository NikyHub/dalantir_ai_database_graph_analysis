@echo off
chcp 65001 >nul
echo ========================================
echo   DaoShu AI - Stopping Services
echo ========================================
echo.

REM Stop databases
echo [INFO] Stopping databases...
docker compose -f docker-compose-db.yml --env-file .env stop

echo.
echo [OK] Databases stopped
echo.
echo Note: Frontend and backend windows can be closed manually
pause
