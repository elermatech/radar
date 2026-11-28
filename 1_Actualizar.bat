@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto ready
set "PY="
py -3 --version >nul 2>&1 && set "PY=py -3"
if not defined PY python --version >nul 2>&1 && set "PY=python"
if not defined PY (
  echo No encuentro Python. Instalalo desde https://www.python.org/downloads/
  echo y marca la casilla "Add python.exe to PATH". Luego vuelve a hacer doble clic.
  pause
  exit /b 1
)
echo Preparando el entorno por primera vez...
%PY% -m venv .venv || goto fail
:ready
".venv\Scripts\python.exe" -c "import requests, yaml" >nul 2>&1 && goto installed
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto fail
:installed

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo Pega tus claves en el fichero que se abre, guarda y cierralo.
  notepad ".env"
)
".venv\Scripts\python.exe" run.py update
pause
exit /b 0

:fail
echo Algo ha fallado. Copia los mensajes de esta ventana y pegalos en el chat.
pause
exit /b 1
