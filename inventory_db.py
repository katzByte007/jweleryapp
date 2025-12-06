# inventory_db.py
import sqlite3
from datetime import datetime
import database

DB_FILENAME = database.DB_FILENAME

def create_tables():
    """
    Create two new tables in the same SQLite DB used by the app:
      - stocks
      - vendor_transactions
    """
    try:
        conn = sqlite3.connect(DB_FILENAME)
        c = conn.cursor()
        c.execute('''
            CREATE TABLE IF NOT EXISTS stocks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_name TEXT,
                item_type TEXT,
                weight REAL,
                remaining_weight REAL,
                purity TEXT,
                quantity INTEGER,
                purchase_price REAL,
                vendor_name TEXT,
                image_path TEXT,
                created_at TEXT
            )
        ''')
        # Add new columns if they don't exist (for migration)
        try:
            c.execute('PRAGMA table_info(stocks)')
            columns = [col[1] for col in c.fetchall()]
            if 'remaining_weight' not in columns:
                c.execute('ALTER TABLE stocks ADD COLUMN remaining_weight REAL')
                c.execute('UPDATE stocks SET remaining_weight = weight WHERE remaining_weight IS NULL')
            if 'image_path' not in columns:
                c.execute('ALTER TABLE stocks ADD COLUMN image_path TEXT')
        except Exception as e:
            print(f"Warning: Could not migrate stocks table: {e}")
        
        c.execute('''
            CREATE TABLE IF NOT EXISTS vendor_transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                vendor_name TEXT,
                date TEXT,
                transaction_type TEXT,
                value REAL,
                mode TEXT,
                notes TEXT
            )
        ''')
        # Vendors master table
        c.execute('''
            CREATE TABLE IF NOT EXISTS vendors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE,
                created_at TEXT
            )
        ''')
        # Add created_at column if it doesn't exist (for migration)
        try:
            c.execute('PRAGMA table_info(vendors)')
            columns = [col[1] for col in c.fetchall()]
            if 'created_at' not in columns:
                c.execute('ALTER TABLE vendors ADD COLUMN created_at TEXT')
        except Exception as e:
            print(f"Warning: Could not migrate vendors table: {e}")
        
        conn.commit()
        conn.close()
        return True
    except Exception as e:
        print(f"Error creating inventory tables: {e}")
        return False

def insert_stock(item_name, item_type, weight, purity, quantity, purchase_price, vendor_name, image_path=None, created_at=None):
    if created_at is None:
        created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    remaining_weight = weight  # Initially, remaining_weight equals weight
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('''
        INSERT INTO stocks (item_name, item_type, weight, remaining_weight, purity, quantity, purchase_price, vendor_name, image_path, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (item_name, item_type, weight, remaining_weight, purity, quantity, purchase_price, vendor_name, image_path, created_at))
    conn.commit()
    conn.close()

def get_all_stocks():
    try:
        # Ensure table exists
        create_tables()
        conn = sqlite3.connect(DB_FILENAME)
        c = conn.cursor()
        c.execute('SELECT id, item_name, item_type, weight, remaining_weight, purity, quantity, purchase_price, vendor_name, image_path, created_at FROM stocks ORDER BY id DESC')
        rows = c.fetchall()
        conn.close()
        return rows
    except sqlite3.OperationalError as e:
        if "no such table" in str(e).lower():
            print(f"Warning: Stocks table does not exist. Creating it now...")
            create_tables()
            return []
        raise

def get_unique_item_names():
    """Get all unique item names from stocks"""
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT DISTINCT item_name FROM stocks WHERE item_name IS NOT NULL AND item_name != "" ORDER BY item_name')
    rows = c.fetchall()
    conn.close()
    return [row[0] for row in rows]

def get_stocks_by_item_name(item_name):
    """Get all stock entries for a specific item name"""
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT id, item_name, item_type, weight, remaining_weight, purity, quantity, purchase_price, vendor_name, image_path, created_at FROM stocks WHERE item_name = ? ORDER BY id DESC', (item_name,))
    rows = c.fetchall()
    conn.close()
    return rows

def get_stock_by_id(stock_id):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT id, item_name, item_type, weight, remaining_weight, purity, quantity, purchase_price, vendor_name, image_path, created_at FROM stocks WHERE id = ?', (stock_id,))
    row = c.fetchone()
    conn.close()
    return row

def update_stock(stock_id, item_name, item_type, weight, purity, quantity, purchase_price, vendor_name, image_path=None, remaining_weight=None):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    # If remaining_weight not provided, keep existing or set to weight
    if remaining_weight is None:
        c.execute('SELECT remaining_weight FROM stocks WHERE id = ?', (stock_id,))
        existing = c.fetchone()
        if existing and existing[0] is not None:
            remaining_weight = existing[0]
        else:
            remaining_weight = weight
    c.execute('''
        UPDATE stocks SET 
            item_name = ?, item_type = ?, weight = ?, remaining_weight = ?, purity = ?, 
            quantity = ?, purchase_price = ?, vendor_name = ?, image_path = ?
        WHERE id = ?
    ''', (item_name, item_type, weight, remaining_weight, purity, quantity, purchase_price, vendor_name, image_path, stock_id))
    conn.commit()
    conn.close()

def deduct_weight_from_stock(item_name, weight_deducted):
    """Deduct weight from stock when item is sold"""
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    # Get all stocks for this item name, ordered by created_at (oldest first)
    c.execute('SELECT id, remaining_weight FROM stocks WHERE item_name = ? AND remaining_weight > 0 ORDER BY created_at ASC', (item_name,))
    stocks = c.fetchall()
    
    remaining = weight_deducted
    for stock_id, rem_weight in stocks:
        if remaining <= 0:
            break
        if rem_weight >= remaining:
            # This stock entry has enough weight
            new_remaining = rem_weight - remaining
            c.execute('UPDATE stocks SET remaining_weight = ? WHERE id = ?', (new_remaining, stock_id))
            remaining = 0
        else:
            # This stock entry doesn't have enough, use all of it
            c.execute('UPDATE stocks SET remaining_weight = 0 WHERE id = ?', (stock_id,))
            remaining -= rem_weight
    
    conn.commit()
    conn.close()
    return remaining == 0  # Returns True if all weight was deducted successfully

def delete_stock(stock_id):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('DELETE FROM stocks WHERE id = ?', (stock_id,))
    conn.commit()
    conn.close()

def insert_transaction(vendor_name, date, transaction_type, value, mode, notes=''):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('''
        INSERT INTO vendor_transactions (vendor_name, date, transaction_type, value, mode, notes)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (vendor_name, date, transaction_type, value, mode, notes))
    conn.commit()
    conn.close()

def get_all_transactions():
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT id, vendor_name, date, transaction_type, value, mode, notes FROM vendor_transactions ORDER BY id DESC')
    rows = c.fetchall()
    conn.close()
    return rows

def get_transactions_by_vendor(vendor_name):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT id, vendor_name, date, transaction_type, value, mode, notes FROM vendor_transactions WHERE vendor_name = ? ORDER BY id DESC', (vendor_name,))
    rows = c.fetchall()
    conn.close()
    return rows

def get_transaction_by_id(transaction_id):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT id, vendor_name, date, transaction_type, value, mode, notes FROM vendor_transactions WHERE id = ?', (transaction_id,))
    row = c.fetchone()
    conn.close()
    return row

def update_transaction(transaction_id, vendor_name, date, transaction_type, value, mode, notes=''):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('''
        UPDATE vendor_transactions SET 
            vendor_name = ?, date = ?, transaction_type = ?, value = ?, mode = ?, notes = ?
        WHERE id = ?
    ''', (vendor_name, date, transaction_type, value, mode, notes, transaction_id))
    conn.commit()
    conn.close()

def delete_transaction(transaction_id):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('DELETE FROM vendor_transactions WHERE id = ?', (transaction_id,))
    conn.commit()
    conn.close()

def get_vendor_balances():
    """
    Returns {vendor_name: {'gold_balance': grams, 'cash_balance': ₹}}
    Borrow adds, Return subtracts. Separate balances for Gold and Cash.
    """
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('SELECT DISTINCT vendor_name FROM vendor_transactions')
    vendors = [r[0] for r in c.fetchall()]
    balances = {}
    for v in vendors:
        c.execute('''SELECT
            SUM(CASE WHEN mode='Gold' AND transaction_type='Borrow' THEN value ELSE 0 END),
            SUM(CASE WHEN mode='Gold' AND transaction_type='Return' THEN value ELSE 0 END),
            SUM(CASE WHEN mode='Cash' AND transaction_type='Borrow' THEN value ELSE 0 END),
            SUM(CASE WHEN mode='Cash' AND transaction_type='Return' THEN value ELSE 0 END)
            FROM vendor_transactions WHERE vendor_name=?''', (v,))
        bg, rg, bc, rc = [r or 0.0 for r in c.fetchone()]
        balances[v] = {'gold_balance': bg - rg, 'cash_balance': bc - rc}
    conn.close()
    return balances

def get_single_vendor_balance(vendor_name):
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('''SELECT
        SUM(CASE WHEN mode='Gold' AND transaction_type='Borrow' THEN value ELSE 0 END),
        SUM(CASE WHEN mode='Gold' AND transaction_type='Return' THEN value ELSE 0 END),
        SUM(CASE WHEN mode='Cash' AND transaction_type='Borrow' THEN value ELSE 0 END),
        SUM(CASE WHEN mode='Cash' AND transaction_type='Return' THEN value ELSE 0 END)
        FROM vendor_transactions WHERE vendor_name=?''', (vendor_name,))
    bg, rg, bc, rc = [r or 0.0 for r in c.fetchone()]
    conn.close()
    return {'gold_balance': bg - rg, 'cash_balance': bc - rc}

def get_vendors():
    try:
        # Ensure table exists
        create_tables()
        conn = sqlite3.connect(DB_FILENAME)
        c = conn.cursor()
        c.execute('SELECT name FROM vendors ORDER BY name ASC')
        rows = c.fetchall()
        conn.close()
        return [r[0] for r in rows]
    except sqlite3.OperationalError as e:
        if "no such table" in str(e).lower():
            print(f"Warning: Vendors table does not exist. Creating it now...")
            create_tables()
            return []
        raise

def add_vendor(name):
    if not name:
        return
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('INSERT OR IGNORE INTO vendors (name, created_at) VALUES (?, ?)', (name, datetime.now().strftime("%Y-%m-%d %H:%M:%S")))
    conn.commit()
    conn.close()

def clear_all_stocks():
    """Delete all stocks from the database."""
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('DELETE FROM stocks')
    conn.commit()
    conn.close()

def clear_all_transactions():
    """Delete all vendor transactions from the database."""
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('DELETE FROM vendor_transactions')
    conn.commit()
    conn.close()
