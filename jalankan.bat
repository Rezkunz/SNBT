@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Tracker Beasiswa dan PTN
where python >nul 2>nul
if errorlevel 1 (
  echo Python belum terpasang. Unduh di https://www.python.org/downloads/ lalu centang "Add python.exe to PATH".
  pause
  exit /b 1
)
python -c "import openpyxl" 2>nul
if errorlevel 1 (
  echo Modul openpyxl belum ada. Modul ini dipakai untuk membaca sheet .xlsx.
  choice /c YT /m "Pasang sekarang"
  if not errorlevel 2 python -m pip install openpyxl
)
python server.py %*
pause
