@echo off
title JX Music Web Server
cd /d "%~dp0"
echo Starting JX Music (Neon Edition) Web App on http://localhost:4310 ...
start "" "http://localhost:4310"
npm start
