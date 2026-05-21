# DaoShu AI Local Installer (Enhanced with Password Setup)
# Use Docker for databases, Node.js for frontend and backend

param(
    [switch]$SkipDockerCheck = $false
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

function Write-ColorOutput {
    param([string]$Message, [string]$Color = "White")
    Write-Host $Message -ForegroundColor $Color
}

function Write-Header {
    param([string]$Title)
    Write-Host ""
    Write-ColorOutput "========================================" "Cyan"
    Write-ColorOutput "  $Title" "Cyan"
    Write-ColorOutput "========================================" "Cyan"
    Write-Host ""
}

function Write-Success {
    param([string]$Message)
    Write-ColorOutput "[OK] $Message" "Green"
}

function Write-Error {
    param([string]$Message)
    Write-ColorOutput "[ERROR] $Message" "Red"
}

function Write-Warning {
    param([string]$Message)
    Write-ColorOutput "[WARNING] $Message" "Yellow"
}

function Write-Info {
    param([string]$Message)
    Write-ColorOutput "[INFO] $Message" "Cyan"
}

function Test-NodeInstalled {
    try {
        $nodeVersion = node --version 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Success "Node.js installed: $nodeVersion"
            return $true
        }
        return $false
    }
    catch {
        return $false
    }
}

function Test-DockerInstalled {
    try {
        $dockerPath = Get-Command docker -ErrorAction SilentlyContinue
        if ($dockerPath) { return $true }
        return $false
    }
    catch { return $false }
}

function Test-DockerRunning {
    try {
        $result = docker ps 2>&1
        return $LASTEXITCODE -eq 0
    }
    catch { return $false }
}

function Start-DockerDesktop {
    Write-Info "Starting Docker Desktop..."
    $dockerPaths = @(
        "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe",
        "${env:ProgramFiles(x86)}\Docker\Docker\Docker Desktop.exe"
    )
    foreach ($path in $dockerPaths) {
        if (Test-Path $path) {
            Start-Process -FilePath $path
            Write-Success "Docker Desktop started"
            return $true
        }
    }
    Write-Error "Docker Desktop executable not found"
    return $false
}

function Wait-DockerReady {
    Write-Info "Waiting for Docker to start..."
    $maxAttempts = 60
    $attempt = 0
    while ($attempt -lt $maxAttempts) {
        if (Test-DockerRunning) {
            Write-Success "Docker is ready"
            return $true
        }
        $attempt++
        Write-Host "." -NoNewline
        Start-Sleep -Seconds 2
    }
    Write-Host ""
    Write-Error "Docker startup timeout"
    return $false
}

function Get-SecurePassword {
    param([string]$Prompt)
    Write-Host ""
    Write-ColorOutput $Prompt "Yellow"
    Write-ColorOutput "Password requirement: At least 8 characters" "Gray"
    Write-Host ""
    while ($true) {
        $password = Read-Host "Enter password"
        if ($password.Length -lt 8) {
            Write-Warning "Password too short! At least 8 characters required"
            continue
        }
        $confirmPassword = Read-Host "Confirm password"
        if ($password -ne $confirmPassword) {
            Write-Warning "Passwords do not match, please try again"
            continue
        }
        return $password
    }
}

function Install-Dependencies {
    Write-Header "Install Dependencies"
    $projectRoot = $PSScriptRoot

    Write-Info "Installing backend dependencies..."
    $serverPath = Join-Path $projectRoot "daoshu\server"
    if (Test-Path $serverPath) {
        Set-Location $serverPath
        npm install
        if ($LASTEXITCODE -ne 0) {
            Write-Error "Backend dependencies installation failed"
            return $false
        }
        Write-Success "Backend dependencies installed"
    }

    Write-Info "Installing frontend dependencies..."
    $frontendPath = Join-Path $projectRoot "daoshu"
    Set-Location $frontendPath
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Frontend dependencies installation failed"
        return $false
    }
    Write-Success "Frontend dependencies installed"

    Set-Location $projectRoot
    return $true
}

function Start-Databases {
    param($Neo4jPassword, $PgPassword)

    Write-Header "Start Databases"
    $projectRoot = $PSScriptRoot

    # 创建 .env 文件供 docker-compose 读取（不再硬编码密码到 compose 文件）
    $dockerEnvPath = Join-Path $projectRoot ".env"
    $dockerEnvContent = @"
PG_PASSWORD=$PgPassword
NEO4J_PASSWORD=$Neo4jPassword
"@
    Set-Content -Path $dockerEnvPath -Value $dockerEnvContent -Encoding UTF8
    Write-Success "Docker environment file created"

    Write-Info "Cleaning up old containers..."
    docker rm -f daoshu-postgres daoshu-neo4j 2>$null
    docker volume rm daoshu_postgres_data daoshu_neo4j_data 2>$null

    Write-Info "Starting databases..."
    Push-Location $projectRoot
    docker compose -f docker-compose-db.yml --env-file .env up -d
    Pop-Location

    if ($LASTEXITCODE -ne 0) {
        Write-Error "Database startup failed"
        return $false
    }

    Write-Success "Databases started"
    Write-Info "Waiting for databases to initialize..."
    Start-Sleep -Seconds 15

    return $true
}

function Create-StartScript {
    $projectRoot = $PSScriptRoot

    $startScript = @"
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
"@

    $startScriptPath = Join-Path $projectRoot "start-daoshu-local.bat"
    Set-Content -Path $startScriptPath -Value $startScript -Encoding UTF8
    Write-Success "Start script created: start-daoshu-local.bat"
}

function Create-StopScript {
    $projectRoot = $PSScriptRoot

    $stopScript = @"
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
"@

    $stopScriptPath = Join-Path $projectRoot "stop-daoshu-local.bat"
    Set-Content -Path $stopScriptPath -Value $stopScript -Encoding UTF8
    Write-Success "Stop script created: stop-daoshu-local.bat"
}

function Show-AccessInfo {
    Write-Header "Installation Complete"

    Write-Success "DaoShu AI installed successfully!"
    Write-Host ""
    Write-ColorOutput "To start DaoShu AI:" "Yellow"
    Write-ColorOutput "  Double-click: start-daoshu-local.bat" "White"
    Write-Host ""
    Write-ColorOutput "Access URLs:" "Yellow"
    Write-ColorOutput "  Editor:        http://localhost:5173/editor" "White"
    Write-ColorOutput "  Frontend:      http://localhost:5173" "White"
    Write-ColorOutput "  Backend API:   http://localhost:5174" "White"
    Write-ColorOutput "  Neo4j Browser: http://localhost:7474" "White"
    Write-Host ""
    Write-ColorOutput "Database passwords are stored in daoshu/server/.env" "Gray"
    Write-ColorOutput "Docker env vars are in .env (project root)" "Gray"
    Write-Host ""
    Write-ColorOutput "To stop services:" "Yellow"
    Write-ColorOutput "  Double-click: stop-daoshu-local.bat" "White"
    Write-Host ""
}

function Main {
    Write-Header "DaoShu AI Local Installer v3.0"

    Write-Info "Starting DaoShu AI installation..."
    Write-Host ""

    # Check Node.js
    if (-not (Test-NodeInstalled)) {
        Write-Error "Node.js not installed"
        Write-Info "Please install Node.js from: https://nodejs.org/"
        Write-Info "Recommended version: Node.js 18 or higher"
        Read-Host "Press Enter to exit"
        exit 1
    }

    # Check Docker
    if (-not $SkipDockerCheck) {
        if (-not (Test-DockerInstalled)) {
            Write-Error "Docker Desktop not installed"
            Write-Info "Please install Docker Desktop from: https://www.docker.com/products/docker-desktop"
            Read-Host "Press Enter to exit"
            exit 1
        }
        if (-not (Test-DockerRunning)) {
            Write-Warning "Docker Desktop not running"
            if (Start-DockerDesktop) {
                if (-not (Wait-DockerReady)) {
                    Write-Error "Docker startup failed"
                    exit 1
                }
            }
            else {
                Write-Error "Cannot start Docker Desktop"
                exit 1
            }
        }
        else {
            Write-Success "Docker Desktop running"
        }
    }

    # Setup passwords
    Write-Header "Database Password Setup"
    $neo4jPassword = Get-SecurePassword "Step 1/2: Set Neo4j Database Password"
    Write-Success "Neo4j password set"

    $pgPassword = Get-SecurePassword "Step 2/2: Set PostgreSQL Database Password"
    Write-Success "PostgreSQL password set"

    # Create backend .env file
    $serverEnvPath = Join-Path $PSScriptRoot "daoshu\server\.env"
    $jwtSecret = -join ((65..90) + (97..122) + (48..57) | Get-Random -Count 32 | ForEach-Object {[char]$_})
    $envContent = @"
PG_HOST=localhost
PG_PORT=5432
PG_DATABASE=daoshu_db
PG_USER=postgres
PG_PASSWORD=$pgPassword

JWT_SECRET=$jwtSecret

NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=$neo4jPassword

HOST=127.0.0.1
PORT=5174
NODE_ENV=development
"@
    Set-Content -Path $serverEnvPath -Value $envContent -Encoding UTF8
    Write-Success "Backend configuration file created"

    # Install dependencies
    if (-not (Install-Dependencies)) {
        Write-Error "Dependency installation failed"
        exit 1
    }

    # Start databases with custom passwords (writes .env for docker compose)
    if (-not (Start-Databases -Neo4jPassword $neo4jPassword -PgPassword $pgPassword)) {
        Write-Error "Database startup failed"
        exit 1
    }

    # Create management scripts
    Create-StartScript
    Create-StopScript

    # Show access info
    Show-AccessInfo

    Write-Host ""
    $startNow = Read-Host "Start DaoShu AI now? (y/n)"
    if ($startNow -eq 'y' -or $startNow -eq 'Y') {
        $startScriptPath = Join-Path $PSScriptRoot "start-daoshu-local.bat"
        Start-Process -FilePath $startScriptPath
    }

    Write-Host ""
    Read-Host "Press Enter to exit"
}

Main
