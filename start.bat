@echo off
title Dashboard TG Core - Inicializando...
echo.
echo  ============================================
echo   Dashboard TG Core — Iniciando servidores
echo  ============================================
echo.

:: Diretorio raiz do projeto — aspas no set para lidar com espacos no caminho
set "RAIZ=%~dp0"

:: ── Backend (FastAPI + uvicorn) ───────────────────────────────────────────
echo [1/2] Iniciando Backend (FastAPI)...
start "TG Core - Backend :8000" cmd /k "cd /d ""%RAIZ%backend"" && ""%RAIZ%backend\venv\Scripts\python.exe"" -m uvicorn main:app --reload --port 8000"

:: Aguarda 3 segundos para o backend subir
timeout /t 3 /nobreak > nul

:: ── Frontend (Vite / React) ───────────────────────────────────────────────
echo [2/2] Iniciando Frontend (React / Vite)...
if not exist "%RAIZ%node_modules" (
    echo     node_modules nao encontrado. Instalando dependencias...
    pushd "%RAIZ%"
    call npm install
    popd
)
start "TG Core - Frontend :5173" cmd /k "cd /d ""%RAIZ%"" && npm run dev"

:: Aguarda mais 3 segundos e abre o navegador
timeout /t 3 /nobreak > nul
echo.
echo  ============================================
echo   Servidores no ar!
echo   Backend  ^> http://localhost:8000
echo   Frontend ^> http://localhost:5173
echo  ============================================
echo.
start "" "http://localhost:5173"
