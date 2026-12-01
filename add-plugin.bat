@echo off
cd /d "%~dp0"
title Add a plugin to Reqord
node tools\plugins.mjs
if errorlevel 1 pause
