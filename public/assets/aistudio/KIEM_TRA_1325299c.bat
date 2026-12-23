@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Dang kiem tra bo anh...
echo.
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -X utf8 stem_data.py check
) else (
  python -X utf8 stem_data.py check
)
if errorlevel 1 (
  echo.
  echo Ket qua chua dat. Hay sua cac LOI o tren, roi chay lai file nay.
) else (
  echo.
  echo Ket qua DAT. Ban co the nen thu muc de nop.
)
echo.
pause
