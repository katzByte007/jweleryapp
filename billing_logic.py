# billing_logic.py

import sqlite3
import json
from datetime import datetime
import database

DB_FILENAME = database.DB_FILENAME

def calculate_invoice(weight, gold_rate, discount):
    """
    Calculates full billing details for the invoice.
    :param weight: Gold weight (grams)
    :param gold_rate: Rate per gram (₹)
    :param discount: Discount (₹)
    :return: dict of all calculated fields
    """
    wastage_pct = 0.10
    making_charges_pct = 0.06

    wastage = weight * wastage_pct
    gold_value = (weight + wastage) * gold_rate
    making_charges = gold_value * making_charges_pct
    amount = gold_value + making_charges
    sub_total = amount
    net_amount = sub_total - discount
    if net_amount < 0:
        net_amount = 0.0
    taxable_amount = net_amount / 1.03
    sgst = taxable_amount * 0.015
    cgst = taxable_amount * 0.015
    grand_total = taxable_amount + sgst + cgst

    return {
        "Weight": weight,
        "Gold Rate": gold_rate,
        "Wastage (g)": wastage,
        "Gold Value": gold_value,
        "Making Charges": making_charges,
        "Amount": amount,
        "Sub Total": sub_total,
        "Discount": discount,
        "Net Amount": net_amount,
        "Taxable Amount": taxable_amount,
        "SGST": sgst,
        "CGST": cgst,
        "Grand Total": grand_total
    }

# -----------------------
# Bill number generation and DB save helpers
# -----------------------

def generate_bill_no():
    """
    Generate bill number like YYYY-MM-DD-### (reset each day).
    Uses the bills table's bill_number column to find the last suffix for today.
    """
    today = datetime.now().strftime("%Y-%m-%d")
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    # Find latest bill_number that starts with today's date
    c.execute("SELECT bill_number FROM bills WHERE bill_number LIKE ? ORDER BY bill_number DESC LIMIT 1", (today + "%",))
    row = c.fetchone()
    conn.close()

    if row and row[0]:
        try:
            last_no = row[0]
            last_suffix = int(last_no.split("-")[-1])
            new_suffix = last_suffix + 1
        except Exception:
            # if parse fails, start from 1
            new_suffix = 1
    else:
        new_suffix = 1

    return f"{today}-{new_suffix:03d}"

def save_bill(customer_name, address, contact, items, discount=0.0, custom_date='', custom_bill_no='', percentages=None, totals=None):
    """
    Save a bill into the database.
    - items: list of item dicts. Each item dict should contain at least:
        { "description": str, "weight": float, "wastage": float, "rate": float, "making_charges": float, "amount": float }
    - discount: numeric
    - custom_date: custom date string (optional)
    - custom_bill_no: custom bill number (optional)
    - percentages: dict with wastage, making_charges, sgst, cgst percentages (optional)
    - totals: dict with manual totals (optional)
    Returns generated bill_number (string).
    """
    if percentages is None:
        percentages = {}
    if totals is None:
        totals = {}
    
    # compute totals from items to ensure DB values consistent
    total_weight = 0.0
    grand_total = 0.0
    # gold_rate is not uniform when multiple items exist; store 0 or first item's rate
    gold_rate = items[0].get("rate", 0.0) if items else 0.0

    for it in items:
        try:
            w = float(it.get("weight", 0) or 0)
            amt = float(it.get("amount", 0) or 0)
            total_weight += w
            grand_total += amt
        except Exception:
            continue

    # Use manual totals if provided, otherwise calculate
    if totals.get('total_amount'):
        sub_total = float(totals.get('total_amount', 0))
    elif totals.get('sub_total'):
        sub_total = float(totals.get('sub_total', 0))
    else:
        sub_total = grand_total
    
    net_amount = sub_total - (discount or 0.0)
    if net_amount < 0:
        net_amount = 0.0
    
    # Use manual taxable amount if provided, otherwise calculate
    if totals.get('taxable_amt') or totals.get('taxable_amount'):
        taxable_amount = float(totals.get('taxable_amt') or totals.get('taxable_amount', 0))
    else:
        taxable_amount = net_amount / 1.03
    
    # Use manual tax values if provided, otherwise calculate using percentages
    if totals.get('sgst'):
        sgst = float(totals.get('sgst', 0))
    else:
        sgst_pct = float(percentages.get('sgst', 1.5)) if percentages else 1.5
        sgst = taxable_amount * (sgst_pct / 100)
    
    if totals.get('cgst'):
        cgst = float(totals.get('cgst', 0))
    else:
        cgst_pct = float(percentages.get('cgst', 1.5)) if percentages else 1.5
        cgst = taxable_amount * (cgst_pct / 100)
    
    # Use manual grand total if provided, otherwise calculate
    if totals.get('grand_total'):
        grand_total_after_discount = float(totals.get('grand_total', 0))
    else:
        grand_total_after_discount = taxable_amount + sgst + cgst

    # Use custom bill number if provided, otherwise generate one
    if custom_bill_no:
        bill_no = custom_bill_no
    else:
        bill_no = generate_bill_no()
    
    # Use custom date if provided, otherwise use current date/time
    if custom_date:
        # Convert datetime-local format to our format
        try:
            # Parse the datetime-local format (YYYY-MM-DDTHH:MM)
            dt = datetime.strptime(custom_date, "%Y-%m-%dT%H:%M")
            date_str = dt.strftime("%Y-%m-%d %H:%M:%S")
        except ValueError:
            # If parsing fails, use current date/time
            date_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    else:
        date_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    bill_json = {
        "customer_name": customer_name,
        "address": address,
        "contact": contact,
        "date": date_str,
        "bill_no": bill_no,
        "items": items,
        "percentages": percentages,
        "totals": {
            "total_amount": f"{totals.get('total_amount', sub_total):.2f}" if totals.get('total_amount') else f"{sub_total:.2f}",
            "sub_total": f"{sub_total:.2f}",
            "discount": f"{discount:.2f}",
            "taxable_amt": f"{taxable_amount:.2f}",
            "sgst": f"{sgst:.2f}",
            "cgst": f"{cgst:.2f}",
            "grand_total": f"{grand_total_after_discount:.2f}"
        }
    }

    database.insert_bill(
        customer_name=customer_name,
        address=address,
        contact=contact,
        date=date_str,
        bill_number=bill_no,
        weight=total_weight,
        gold_rate=gold_rate,
        discount=discount,
        grand_total=grand_total_after_discount,
        bill_json=json.dumps(bill_json)
    )

    return bill_no

def update_bill(bill_id, customer_name, address, contact, items, discount=0.0, custom_date='', custom_bill_no='', percentages=None, totals=None):
    """
    Update an existing bill in the database.
    - bill_id: ID of the bill to update
    - items: list of item dicts. Each item dict should contain at least:
        { "description": str, "weight": float, "wastage": float, "rate": float, "making_charges": float, "amount": float }
    - discount: numeric
    - custom_date: custom date string (optional)
    - custom_bill_no: custom bill number (optional)
    - percentages: dict with wastage, making_charges, sgst, cgst percentages (optional)
    - totals: dict with manual totals (optional)
    Returns bill_number (string).
    """
    if percentages is None:
        percentages = {}
    if totals is None:
        totals = {}
    
    # compute totals from items to ensure DB values consistent
    total_weight = 0.0
    grand_total = 0.0
    # gold_rate is not uniform when multiple items exist; store 0 or first item's rate
    gold_rate = items[0].get("rate", 0.0) if items else 0.0

    for it in items:
        try:
            w = float(it.get("weight", 0) or 0)
            amt = float(it.get("amount", 0) or 0)
            total_weight += w
            grand_total += amt
        except Exception:
            continue

    # Use manual totals if provided, otherwise calculate
    if totals.get('total_amount'):
        sub_total = float(totals.get('total_amount', 0))
    elif totals.get('sub_total'):
        sub_total = float(totals.get('sub_total', 0))
    else:
        sub_total = grand_total
    
    net_amount = sub_total - (discount or 0.0)
    if net_amount < 0:
        net_amount = 0.0
    
    # Use manual taxable amount if provided, otherwise calculate
    if totals.get('taxable_amt') or totals.get('taxable_amount'):
        taxable_amount = float(totals.get('taxable_amt') or totals.get('taxable_amount', 0))
    else:
        taxable_amount = net_amount / 1.03
    
    # Use manual tax values if provided, otherwise calculate using percentages
    if totals.get('sgst'):
        sgst = float(totals.get('sgst', 0))
    else:
        sgst_pct = float(percentages.get('sgst', 1.5)) if percentages else 1.5
        sgst = taxable_amount * (sgst_pct / 100)
    
    if totals.get('cgst'):
        cgst = float(totals.get('cgst', 0))
    else:
        cgst_pct = float(percentages.get('cgst', 1.5)) if percentages else 1.5
        cgst = taxable_amount * (cgst_pct / 100)
    
    # Use manual grand total if provided, otherwise calculate
    if totals.get('grand_total'):
        grand_total_after_discount = float(totals.get('grand_total', 0))
    else:
        grand_total_after_discount = taxable_amount + sgst + cgst

    # Use custom bill number if provided, otherwise keep existing
    if custom_bill_no:
        bill_no = custom_bill_no
    else:
        # Get existing bill number
        conn = sqlite3.connect(DB_FILENAME)
        c = conn.cursor()
        c.execute('SELECT bill_number FROM bills WHERE id = ?', (bill_id,))
        result = c.fetchone()
        conn.close()
        bill_no = result[0] if result else generate_bill_no()
    
    # Use custom date if provided, otherwise use current date/time
    if custom_date:
        # Convert datetime-local format to our format
        try:
            # Parse the datetime-local format (YYYY-MM-DDTHH:MM)
            dt = datetime.strptime(custom_date, "%Y-%m-%dT%H:%M")
            date_str = dt.strftime("%Y-%m-%d %H:%M:%S")
        except ValueError:
            # If parsing fails, use current date/time
            date_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    else:
        date_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    bill_json = {
        "customer_name": customer_name,
        "address": address,
        "contact": contact,
        "date": date_str,
        "bill_no": bill_no,
        "items": items,
        "percentages": percentages,
        "totals": {
            "total_amount": f"{totals.get('total_amount', sub_total):.2f}" if totals.get('total_amount') else f"{sub_total:.2f}",
            "sub_total": f"{sub_total:.2f}",
            "discount": f"{discount:.2f}",
            "taxable_amt": f"{taxable_amount:.2f}",
            "sgst": f"{sgst:.2f}",
            "cgst": f"{cgst:.2f}",
            "grand_total": f"{grand_total_after_discount:.2f}"
        }
    }

    # Update the bill in database
    conn = sqlite3.connect(DB_FILENAME)
    c = conn.cursor()
    c.execute('''
        UPDATE bills SET 
            customer_name = ?, address = ?, contact = ?, date = ?, bill_number = ?,
            weight = ?, gold_rate = ?, discount = ?, grand_total = ?, bill_json = ?
        WHERE id = ?
    ''', (customer_name, address, contact, date_str, bill_no,
          total_weight, gold_rate, discount, grand_total_after_discount, json.dumps(bill_json), bill_id))
    conn.commit()
    conn.close()

    return bill_no
