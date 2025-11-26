#!/usr/bin/env python3
"""
Startup script for Mathaji Jewellers Flask Application
"""

import os
import sys
import subprocess

def check_dependencies():
    """Check if required dependencies are installed"""
    try:
        import flask
        import reportlab
        print("✓ All dependencies are installed")
        return True
    except ImportError as e:
        print(f"✗ Missing dependency: {e}")
        print("Please run: pip install -r requirements.txt")
        return False

def ensure_folders():
    """Ensure required folders exist"""
    folders = ["invoices", "reports", "static", "templates"]
    for folder in folders:
        os.makedirs(folder, exist_ok=True)
    print("✓ Required folders created/verified")

def main():
    print("=" * 50)
    print("Mathaji Jewellers - Flask Web Application")
    print("=" * 50)
    
    # Check dependencies
    if not check_dependencies():
        sys.exit(1)
    
    # Ensure folders exist
    ensure_folders()
    
    print("\nStarting Flask application...")
    print("Open your browser and go to: http://localhost:5000")
    print("Press Ctrl+C to stop the application")
    print("=" * 50)
    
    # Import and run the Flask app
    try:
        from app import app
        app.run(debug=True, host='0.0.0.0', port=5000)
    except KeyboardInterrupt:
        print("\n\nApplication stopped by user")
    except Exception as e:
        print(f"\nError starting application: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()