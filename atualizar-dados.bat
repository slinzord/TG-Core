@echo off
set RAIZ=%~dp0

echo Verificando se o backend esta rodando...
curl -s http://127.0.0.1:8000/ > nul 2>&1

if %ERRORLEVEL% NEQ 0 (
    echo Backend nao encontrado. Iniciando automaticamente...
    start "TG Core - Backend :8000" /d "%RAIZ%backend" cmd /k "%RAIZ%backend\venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000"
    echo Aguardando backend iniciar...

    :WAIT_LOOP
    timeout /t 2 /nobreak > nul
    curl -s http://127.0.0.1:8000/ > nul 2>&1
    if %ERRORLEVEL% NEQ 0 goto WAIT_LOOP

    echo Backend iniciado com sucesso!
    echo.
)

echo Limpando cache do backend...
curl -s -X POST http://127.0.0.1:8000/api/dashboard/cache/limpar
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERRO: nao foi possivel limpar o cache.
    pause
    exit /b 1
)
echo.
echo Cache limpo com sucesso! Recarregue o navegador para ver os dados atualizados.
timeout /t 2 >nul
