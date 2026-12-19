@echo off
rem Library of Limu - open the app through a small local server, so the share page can read the book files.
rem (Opened straight from the folder as file://, the browser blocks the sound and picture files, so a book
rem cannot be packed for sending.) Double-click, send from the page that opens, close this window when done.
cd /d "%~dp0"
set PORT=8780
echo.
echo  Library of Limu - sending books
echo  The app opens at http://127.0.0.1:%PORT%/#/settings
echo  Keep this window open while sending. Close it when you are done.
echo.
rem open the browser a moment after the server has started
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & explorer http://127.0.0.1:%PORT%/#/settings"
python -m http.server %PORT% --bind 127.0.0.1
echo.
echo  The server stopped. If it never started: is Python installed, or is this already open in another window?
pause
