@echo off
setlocal
cd /d "%~dp0"
title Reqord

for %%t in (git node pnpm) do (
    where %%t >nul 2>nul || (
        echo.
        echo   Reqord needs %%t, which is not installed.
        goto failed
    )
)

echo.
echo   Building Reqord. The first time takes a few minutes.
echo.
node tools\update.mjs --install || goto failed
node tools\update.mjs --on || goto failed

echo.
echo   Done. Open Reqord from your desktop or the Start menu.
echo.
pause
exit /b 0

:failed
echo.
echo   Reqord was not fully installed. What went wrong is above.
echo.
pause
exit /b 1
