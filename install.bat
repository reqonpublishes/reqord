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
node tools\update.mjs || goto failed

echo.
echo   Which Discord should have Reqord? Quit that one first: right-click its
echo   icon by the clock. The others can stay open.
echo.
choice /c 1234 /n /m "  1 Discord   2 Discord PTB   3 Discord Canary   4 None for now: "
set "WHICH="
if errorlevel 4 goto daily
if errorlevel 3 (set "WHICH=canary") else if errorlevel 2 (set "WHICH=ptb") else if errorlevel 1 (set "WHICH=stable")
if not defined WHICH goto failed
node tools\discord.mjs add %WHICH% || goto failed

:daily
node tools\update.mjs --on || goto failed

echo.
echo   Done. In Discord, look for Reqord in Settings.
echo.
pause
exit /b 0

:failed
echo.
echo   Reqord was not fully installed. What went wrong is above.
echo.
pause
exit /b 1
