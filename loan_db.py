"""Utility functions for managing gold/silver loan records."""

import sqlite3
from datetime import datetime
import database

DB_FILENAME = database.DB_FILENAME

LOAN_FIELDS = [
    "id",
    "customer_name",
    "gender",
    "marital_status",
    "guardian_name",
    "address",
    "phone",
    "aadhar",
    "ornament_name",
    "ornament_weight_g",
    "ornament_weight_mg",
    "loan_date",
    "photo_path",
    "created_at",
    "updated_at",
]


def create_table():
    """Create the loans table if it doesn't exist."""
    try:
        conn = sqlite3.connect(DB_FILENAME)
        cursor = conn.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS loans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                gender TEXT,
                marital_status TEXT,
                guardian_name TEXT,
                address TEXT,
                phone TEXT,
                aadhar TEXT,
                ornament_name TEXT,
                ornament_weight_g REAL,
                ornament_weight_mg REAL,
                loan_date TEXT,
                photo_path TEXT,
                created_at TEXT,
                updated_at TEXT
            )
            """
        )
        conn.commit()
        conn.close()
        return True
    except Exception as e:
        print(f"Error creating loans table: {e}")
        return False


def _row_to_dict(row):
    if not row:
        return None
    return dict(zip(LOAN_FIELDS, row))


def _normalize_float(value):
    try:
        if value is None or value == "":
            return 0.0
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _prepare_payload(data):
    return {
        "customer_name": (data.get("customer_name") or "").strip(),
        "gender": (data.get("gender") or "").strip(),
        "marital_status": (data.get("marital_status") or "").strip(),
        "guardian_name": (data.get("guardian_name") or "").strip(),
        "address": (data.get("address") or "").strip(),
        "phone": (data.get("phone") or "").strip(),
        "aadhar": (data.get("aadhar") or "").strip(),
        "ornament_name": (data.get("ornament_name") or "").strip(),
        "ornament_weight_g": _normalize_float(data.get("ornament_weight_g")),
        "ornament_weight_mg": _normalize_float(data.get("ornament_weight_mg")),
        "loan_date": (data.get("loan_date") or datetime.now().strftime("%Y-%m-%d")).strip(),
        "photo_path": (data.get("photo_path") or "").strip(),
    }


def insert_loan(data):
    payload = _prepare_payload(data)
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    conn = sqlite3.connect(DB_FILENAME)
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO loans (
            customer_name, gender, marital_status, guardian_name, address,
            phone, aadhar, ornament_name, ornament_weight_g, ornament_weight_mg,
            loan_date, photo_path, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload["customer_name"],
            payload["gender"],
            payload["marital_status"],
            payload["guardian_name"],
            payload["address"],
            payload["phone"],
            payload["aadhar"],
            payload["ornament_name"],
            payload["ornament_weight_g"],
            payload["ornament_weight_mg"],
            payload["loan_date"],
            payload["photo_path"],
            timestamp,
            timestamp,
        ),
    )
    conn.commit()
    loan_id = cursor.lastrowid
    conn.close()
    return loan_id


def update_loan(loan_id, data):
    payload = _prepare_payload(data)
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = sqlite3.connect(DB_FILENAME)
    cursor = conn.cursor()
    cursor.execute(
        """
        UPDATE loans SET
            customer_name = ?, gender = ?, marital_status = ?, guardian_name = ?, address = ?,
            phone = ?, aadhar = ?, ornament_name = ?, ornament_weight_g = ?, ornament_weight_mg = ?,
            loan_date = ?, photo_path = ?, updated_at = ?
        WHERE id = ?
        """,
        (
            payload["customer_name"],
            payload["gender"],
            payload["marital_status"],
            payload["guardian_name"],
            payload["address"],
            payload["phone"],
            payload["aadhar"],
            payload["ornament_name"],
            payload["ornament_weight_g"],
            payload["ornament_weight_mg"],
            payload["loan_date"],
            payload["photo_path"],
            timestamp,
            loan_id,
        ),
    )
    conn.commit()
    conn.close()


def get_all_loans():
    try:
        # Ensure table exists
        create_table()
        conn = sqlite3.connect(DB_FILENAME)
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT
                id, customer_name, gender, marital_status, guardian_name, address,
                phone, aadhar, ornament_name, ornament_weight_g, ornament_weight_mg,
                loan_date, photo_path, created_at, updated_at
            FROM loans
            ORDER BY id DESC
            """
        )
        rows = cursor.fetchall()
        conn.close()
        return [_row_to_dict(row) for row in rows]
    except sqlite3.OperationalError as e:
        if "no such table" in str(e).lower():
            print(f"Warning: Loans table does not exist. Creating it now...")
            create_table()
            return []
        raise


def get_loan_by_id(loan_id):
    conn = sqlite3.connect(DB_FILENAME)
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT
            id, customer_name, gender, marital_status, guardian_name, address,
            phone, aadhar, ornament_name, ornament_weight_g, ornament_weight_mg,
            loan_date, photo_path, created_at, updated_at
        FROM loans
        WHERE id = ?
        """,
        (loan_id,),
    )
    row = cursor.fetchone()
    conn.close()
    return _row_to_dict(row)


def delete_loan(loan_id):
    conn = sqlite3.connect(DB_FILENAME)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM loans WHERE id = ?", (loan_id,))
    conn.commit()
    conn.close()

