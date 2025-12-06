#!/usr/bin/env python3
"""
Script to fix database issues and clear Python cache.
Run this script to ensure all database tables are created properly.
"""

import os
import shutil
import sqlite3
import sys

# Database filename
DB_FILENAME = "bills.db"

def clear_python_cache():
    """Clear all Python cache files."""
    cache_dir = "__pycache__"
    if os.path.exists(cache_dir):
        try:
            shutil.rmtree(cache_dir)
            print(f"✓ Cleared {cache_dir} directory")
            return True
        except Exception as e:
            print(f"✗ Error clearing cache: {e}")
            return False
    else:
        print("✓ No cache directory found")
        return True

def verify_database_tables():
    """Verify that all required tables exist in the database."""
    if not os.path.exists(DB_FILENAME):
        print(f"✗ Database file {DB_FILENAME} does not exist. It will be created when tables are created.")
        return False
    
    try:
        conn = sqlite3.connect(DB_FILENAME)
        cursor = conn.cursor()
        
        # Check for required tables
        required_tables = ['bills', 'stocks', 'vendors', 'vendor_transactions', 'loans']
        missing_tables = []
        
        for table in required_tables:
            cursor.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
                (table,)
            )
            if not cursor.fetchone():
                missing_tables.append(table)
        
        conn.close()
        
        if missing_tables:
            print(f"✗ Missing tables: {', '.join(missing_tables)}")
            return False
        else:
            print(f"✓ All required tables exist in {DB_FILENAME}")
            return True
            
    except Exception as e:
        print(f"✗ Error verifying database: {e}")
        return False

def create_all_tables():
    """Import and call all table creation functions."""
    try:
        import database
        import inventory_db
        import loan_db
        
        print("\nCreating database tables...")
        
        result1 = database.create_tables()
        result2 = inventory_db.create_tables()
        result3 = loan_db.create_table()
        
        if result1 and result2 and result3:
            print("✓ All tables created successfully")
            return True
        else:
            print("✗ Some tables failed to create")
            return False
            
    except Exception as e:
        print(f"✗ Error creating tables: {e}")
        import traceback
        traceback.print_exc()
        return False

def main():
    """Main function to fix database issues."""
    print("=" * 50)
    print("Database Fix Script")
    print("=" * 50)
    
    # Step 1: Clear Python cache
    print("\n[1/3] Clearing Python cache...")
    clear_python_cache()
    
    # Step 2: Create all tables
    print("\n[2/3] Creating database tables...")
    create_all_tables()
    
    # Step 3: Verify tables
    print("\n[3/3] Verifying database tables...")
    verify_database_tables()
    
    print("\n" + "=" * 50)
    print("Fix script completed!")
    print("=" * 50)
    print("\nYou can now run your Flask app with: python app.py")

if __name__ == "__main__":
    main()

