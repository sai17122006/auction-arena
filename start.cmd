@echo off
cd /d "%~dp0"
title Auction Arena v2.10
if not defined PORT set "PORT=4173"
echo Auction Arena v2.10 - RTM cards and quick reactions
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" server.js --open
  goto finished
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Extract the complete Windows ZIP, including the runtime folder.
  echo Alternatively install Node.js 18 or newer from https://nodejs.org/
  pause
  exit /b 1
)
node server.js --open
:finished
if errorlevel 1 pause
