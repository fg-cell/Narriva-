@echo off
rem Narriva launcher: starts the Expo dev server so you can scan the QR code with Expo Go.
cd /d "%~dp0mobile"
if not exist "node_modules" (
  echo Installing dependencies for the first time...
  call npm install
  if errorlevel 1 (
    echo npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
call npx expo start %*
