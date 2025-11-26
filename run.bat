@echo off
echo ==================================================
echo Mathaji Jewellers - Flask Web Application
echo ==================================================
echo.

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo Error: Python is not installed or not in PATH
    echo Please install Python 3.7+ and try again
    pause
    exit /b 1
)

REM Check if requirements are installed
python -c "import flask, reportlab" >nul 2>&1
if errorlevel 1 (
    echo Installing required dependencies...
    pip install -r requirements.txt
    if errorlevel 1 (
        echo Error: Failed to install dependencies
        pause
        exit /b 1
    )
)

REM Create required folders
if not exist "invoices" mkdir invoices
if not exist "reports" mkdir reports
if not exist "static" mkdir static
if not exist "templates" mkdir templates

echo.
echo Starting Flask application...
echo Open your browser and go to: http://localhost:5000
echo Press Ctrl+C to stop the application
echo ==================================================
echo.

REM Run the Flask application
python app.py

pause