from flask import Flask, render_template, request, jsonify, send_file, redirect, url_for, flash
import os
import json
from datetime import datetime
import sqlite3
import database
import billing_logic
import inventory_db
import loan_db
from pdf_generator import InvoicePDFGenerator
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfgen import canvas
from reportlab.lib.units import cm
import io
import base64
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Initialize Flask app
app = Flask(__name__)

# Set secret key from environment
app.secret_key = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')

# Ensure folders exist
def ensure_folders():
    """Create necessary folders for uploads and generated files."""
    folders = [
        "invoices",
        "reports",
        "static",
        "templates",
        os.getenv('UPLOAD_FOLDER', 'static/stock_images'),
        os.path.join('static', 'uploads', 'loan_customers')
    ]
    for folder in folders:
        os.makedirs(folder, exist_ok=True)

# Ensure loan table exists on startup
loan_db.create_table()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/invoice')
def invoice():
    return render_template('invoice.html')

@app.route('/bills_history')
def bills_history():
    return render_template('bills_history.html')

@app.route('/stock_management')
def stock_management():
    return render_template('stock_management.html')

@app.route('/profit_loss')
def profit_loss():
    return render_template('profit_loss.html')

@app.route('/tag_printing')
def tag_printing():
    return render_template('tag_printing.html')

@app.route('/loan_management')
def loan_management():
    return render_template('loan_management.html')

@app.route('/analytics')
def analytics():
    return render_template('analytics.html')

# API Routes for Invoice
@app.route('/api/calculate_invoice', methods=['POST'])
def calculate_invoice():
    try:
        data = request.json
        weight = float(data.get('weight', 0))
        rate = float(data.get('rate', 0))
        discount = float(data.get('discount', 0))
        
        result = billing_logic.calculate_invoice(weight, rate, discount)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/save_invoice', methods=['POST'])
def save_invoice():
    try:
        data = request.json
        customer_name = data.get('customer_name', 'Walk-in Customer')
        address = data.get('address', '')
        contact = data.get('contact', '')
        items = data.get('items', [])
        discount = float(data.get('discount', 0))
        custom_date = data.get('custom_date', '')
        custom_bill_no = data.get('custom_bill_no', '')
        percentages = data.get('percentages', {})
        totals = data.get('totals', {})
        
        if not items:
            return jsonify({'error': 'Please add at least one item'}), 400
        
        bill_no = billing_logic.save_bill(
            customer_name=customer_name,
            address=address,
            contact=contact,
            items=items,
            discount=discount,
            custom_date=custom_date,
            custom_bill_no=custom_bill_no,
            percentages=percentages,
            totals=totals
        )
        
        return jsonify({'bill_no': bill_no, 'message': 'Invoice saved successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/generate_invoice_pdf', methods=['POST'])
def generate_invoice_pdf():
    try:
        data = request.json
        generator = InvoicePDFGenerator()
        filename = generator.create_invoice_pdf(data)
        
        # Return the PDF as base64 for display in browser
        with open(filename, 'rb') as f:
            pdf_data = base64.b64encode(f.read()).decode('utf-8')
        
        return jsonify({
            'success': True,
            'filename': os.path.basename(filename),
            'pdf_data': pdf_data
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# API Routes for Bills History
@app.route('/api/get_bills')
def get_bills():
    try:
        bills = database.get_all_bills()
        bills_data = []
        total_grand = 0
        
        for bill in bills:
            bill_id, customer_name, date, bill_number, grand_total, bill_json = bill
            
            sub_total = sgst = cgst = 0.0
            try:
                bill_data = json.loads(bill_json)
                totals = bill_data.get('totals', {})
                sub_total = float(totals.get('sub_total', 0))
                sgst = float(totals.get('sgst', 0))
                cgst = float(totals.get('cgst', 0))
            except:
                pass
            
            rounded_total = round(grand_total)
            total_grand += rounded_total
            
            bills_data.append({
                'id': bill_id,
                'customer_name': customer_name,
                'date': date,
                'bill_number': bill_number,
                'sub_total': sub_total,
                'sgst': sgst,
                'cgst': cgst,
                'grand_total': rounded_total
            })
        
        return jsonify({
            'bills': bills_data,
            'total_grand': total_grand
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/get_bill/<int:bill_id>')
def get_bill(bill_id):
    try:
        bill = database.get_bill_by_id(bill_id)
        if bill:
            bill_data = json.loads(bill[10]) if bill[10] else {}
            return jsonify(bill_data)
        return jsonify({'error': 'Bill not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/delete_bill/<int:bill_id>', methods=['DELETE'])
def delete_bill(bill_id):
    try:
        success = database.delete_bill(bill_id)
        if success:
            return jsonify({'message': 'Bill deleted successfully'})
        else:
            return jsonify({'error': 'Bill not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/update_bill/<int:bill_id>', methods=['PUT'])
def update_bill(bill_id):
    try:
        data = request.json
        customer_name = data.get('customer_name', 'Walk-in Customer')
        address = data.get('address', '')
        contact = data.get('contact', '')
        items = data.get('items', [])
        discount = float(data.get('discount', 0))
        custom_date = data.get('custom_date', '')
        custom_bill_no = data.get('custom_bill_no', '')
        percentages = data.get('percentages', {})
        totals = data.get('totals', {})
        
        if not items:
            return jsonify({'error': 'Please add at least one item'}), 400
        
        bill_no = billing_logic.update_bill(
            bill_id=bill_id,
            customer_name=customer_name,
            address=address,
            contact=contact,
            items=items,
            discount=discount,
            custom_date=custom_date,
            custom_bill_no=custom_bill_no,
            percentages=percentages,
            totals=totals
        )
        
        return jsonify({'bill_no': bill_no, 'message': 'Bill updated successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/export_bills_pdf')
def export_bills_pdf():
    try:
        bills = database.get_all_bills()
        if not bills:
            return jsonify({'error': 'No bills to export'}), 400
        
        # Create PDF in memory
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4)
        story = []
        
        styles = getSampleStyleSheet()
        story.append(Paragraph("<b>Bills History Report</b>", styles['Title']))
        story.append(Spacer(1, 12))
        
        headers = ["ID", "Customer", "Date", "Bill No", "Sub Total", "SGST", "CGST", "Grand Total (₹)"]
        data = [headers]
        
        total_grand = 0
        for bill in bills:
            bill_id, customer_name, date, bill_number, grand_total, bill_json = bill
            
            sub_total = sgst = cgst = 0.0
            try:
                bill_data = json.loads(bill_json)
                totals = bill_data.get('totals', {})
                sub_total = float(totals.get('sub_total', 0))
                sgst = float(totals.get('sgst', 0))
                cgst = float(totals.get('cgst', 0))
            except:
                pass
            
            rounded_total = round(grand_total)
            total_grand += rounded_total
            
            data.append([
                str(bill_id), customer_name, date, bill_number,
                f"₹{sub_total:.2f}", f"{sgst:.2f}", f"{cgst:.2f}", f"₹{rounded_total}"
            ])
        
        data.append(["", "", "", "", "", "", "TOTAL", f"₹{total_grand}"])
        
        table = Table(data)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E9E9E9")),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('ALIGN', (4, 1), (6, -1), 'RIGHT'),
        ]))
        
        story.append(table)
        doc.build(story)
        
        buffer.seek(0)
        return send_file(
            buffer,
            as_attachment=True,
            download_name=f"Bills_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf",
            mimetype='application/pdf'
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# API Routes for Stock Management
@app.route('/api/get_stocks')
def get_stocks():
    try:
        stocks = inventory_db.get_all_stocks()
        # Convert to list of dicts for easier handling
        stocks_data = []
        for stock in stocks:
            stocks_data.append({
                'id': stock[0],
                'item_name': stock[1],
                'item_type': stock[2],
                'weight': stock[3],
                'remaining_weight': stock[4] if len(stock) > 4 else stock[3],
                'purity': stock[5] if len(stock) > 5 else '',
                'quantity': stock[6] if len(stock) > 6 else 0,
                'purchase_price': stock[7] if len(stock) > 7 else 0,
                'vendor_name': stock[8] if len(stock) > 8 else '',
                'image_path': stock[9] if len(stock) > 9 else None,
                'created_at': stock[10] if len(stock) > 10 else ''
            })
        return jsonify(stocks_data)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/get_item_names')
def get_item_names():
    try:
        item_names = inventory_db.get_unique_item_names()
        return jsonify(item_names)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/get_stocks_by_item/<item_name>')
def get_stocks_by_item(item_name):
    try:
        stocks = inventory_db.get_stocks_by_item_name(item_name)
        stocks_data = []
        for stock in stocks:
            stocks_data.append({
                'id': stock[0],
                'item_name': stock[1],
                'item_type': stock[2],
                'weight': stock[3],
                'remaining_weight': stock[4],
                'purity': stock[5],
                'quantity': stock[6],
                'purchase_price': stock[7],
                'vendor_name': stock[8],
                'image_path': stock[9],
                'created_at': stock[10]
            })
        return jsonify(stocks_data)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/upload_stock_image', methods=['POST'])
def upload_stock_image():
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400
        
        file = request.files['image']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        # Create uploads directory if it doesn't exist
        upload_dir = os.path.join('static', 'uploads', 'stock_images')
        os.makedirs(upload_dir, exist_ok=True)
        
        # Generate unique filename
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"{timestamp}_{file.filename}"
        filepath = os.path.join(upload_dir, filename)
        
        # Save file
        file.save(filepath)
        
        # Return relative path for storage in DB
        relative_path = os.path.join('static', 'uploads', 'stock_images', filename).replace('\\', '/')
        return jsonify({'image_path': relative_path})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/add_stock', methods=['POST'])
def add_stock():
    try:
        data = request.json
        item_name = data.get('item_name', '')
        if item_name:
            item_name = item_name.strip()
        if not item_name:
            return jsonify({'error': 'Item name is required'}), 400

        image_path = data.get('image_path', None)

        # Allow minimal stock entries for item name creation
        # Convert empty strings to None for optional fields, and ensure numeric defaults
        item_type = data.get('item_type', '') or ''
        if item_type:
            item_type = item_type.strip()

        weight = float(data.get('weight', 0)) or 0.0

        purity = data.get('purity', '') or ''
        if purity:
            purity = purity.strip()

        quantity = int(data.get('quantity', 0)) or 0
        purchase_price = float(data.get('purchase_price', 0)) or 0.0

        vendor_name = data.get('vendor_name', '') or ''
        if vendor_name:
            vendor_name = vendor_name.strip()
        
        try:
            inventory_db.insert_stock(
                item_name,
                item_type,
                weight,
                purity,
                quantity,
                purchase_price,
                vendor_name,
                image_path
            )
            return jsonify({'message': 'Stock added successfully'})
        except sqlite3.IntegrityError as e:
            return jsonify({'error': f'Database error: {str(e)}'}), 400
        except Exception as db_error:
            return jsonify({'error': f'Failed to save stock: {str(db_error)}'}), 400
    except Exception as e:
        return jsonify({'error': f'Invalid request: {str(e)}'}), 400

@app.route('/api/get_stock/<int:stock_id>')
def get_stock(stock_id):
    try:
        stock = inventory_db.get_stock_by_id(stock_id)
        if stock:
            return jsonify({
                'id': stock[0],
                'item_name': stock[1],
                'item_type': stock[2],
                'weight': stock[3],
                'remaining_weight': stock[4] if len(stock) > 4 else stock[3],
                'purity': stock[5] if len(stock) > 5 else '',
                'quantity': stock[6] if len(stock) > 6 else 0,
                'purchase_price': stock[7] if len(stock) > 7 else 0,
                'vendor_name': stock[8] if len(stock) > 8 else '',
                'image_path': stock[9] if len(stock) > 9 else None,
                'created_at': stock[10] if len(stock) > 10 else ''
            })
        return jsonify({'error': 'Stock not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/update_stock/<int:stock_id>', methods=['PUT'])
def update_stock(stock_id):
    try:
        data = request.json
        inventory_db.update_stock(
            stock_id,
            data['item_name'],
            data.get('item_type', ''),
            float(data.get('weight', 0)),
            data.get('purity', ''),
            int(data.get('quantity', 1)),
            float(data.get('purchase_price', 0)),
            data.get('vendor_name', ''),
            data.get('image_path', None),
            data.get('remaining_weight', None)
        )
        return jsonify({'message': 'Stock updated successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/delete_stock/<int:stock_id>', methods=['DELETE'])
def delete_stock(stock_id):
    try:
        inventory_db.delete_stock(stock_id)
        return jsonify({'message': 'Stock deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/export_stocks_pdf')
def export_stocks_pdf():
    try:
        stocks = inventory_db.get_all_stocks()
        if not stocks:
            return jsonify({'error': 'No stock records to export'}), 400
        
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4)
        story = []
        
        styles = getSampleStyleSheet()
        story.append(Paragraph("<b>Stock Report</b>", styles['Title']))
        story.append(Spacer(1, 12))
        
        headers = ["ID", "Item Name", "Type", "Weight (g)", "Purity", "Quantity", "Purchase Price (₹)", "Vendor", "Created At"]
        data = [headers] + [[str(val) for val in row] for row in stocks]
        
        table = Table(data)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E9E9E9")),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
        ]))
        
        story.append(table)
        doc.build(story)
        
        buffer.seek(0)
        return send_file(
            buffer,
            as_attachment=True,
            download_name=f"Stock_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf",
            mimetype='application/pdf'
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# API Routes for Profit & Loss
@app.route('/api/get_transactions')
def get_transactions():
    try:
        vendor = request.args.get('vendor', '').strip()
        if vendor:
            transactions = inventory_db.get_transactions_by_vendor(vendor)
            balance = inventory_db.get_single_vendor_balance(vendor)
            return jsonify({
                'transactions': transactions,
                'balances': {vendor: balance}
            })
        else:
            transactions = inventory_db.get_all_transactions()
            balances = inventory_db.get_vendor_balances()
            return jsonify({
                'transactions': transactions,
                'balances': balances
            })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/vendors')
def get_vendors():
    try:
        vendors = inventory_db.get_vendors()
        return jsonify(vendors)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/add_vendor', methods=['POST'])
def add_vendor():
    try:
        data = request.json
        name = data.get('name', '').strip()
        if not name:
            return jsonify({'error': 'Vendor name is required'}), 400
        inventory_db.add_vendor(name)
        return jsonify({'message': 'Vendor added successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/add_transaction', methods=['POST'])
def add_transaction():
    try:
        data = request.json
        inventory_db.insert_transaction(
            data['vendor_name'],
            data.get('date', ''),
            data['transaction_type'],
            float(data['value']),
            data['mode'],
            data.get('notes', '')
        )
        return jsonify({'message': 'Transaction added successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/get_transaction/<int:transaction_id>')
def get_transaction(transaction_id):
    try:
        transaction = inventory_db.get_transaction_by_id(transaction_id)
        if transaction:
            return jsonify({
                'id': transaction[0],
                'vendor_name': transaction[1],
                'date': transaction[2],
                'transaction_type': transaction[3],
                'value': transaction[4],
                'mode': transaction[5],
                'notes': transaction[6]
            })
        return jsonify({'error': 'Transaction not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/update_transaction/<int:transaction_id>', methods=['PUT'])
def update_transaction(transaction_id):
    try:
        data = request.json
        inventory_db.update_transaction(
            transaction_id,
            data['vendor_name'],
            data.get('date', ''),
            data['transaction_type'],
            float(data['value']),
            data['mode'],
            data.get('notes', '')
        )
        return jsonify({'message': 'Transaction updated successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/delete_transaction/<int:transaction_id>', methods=['DELETE'])
def delete_transaction(transaction_id):
    try:
        inventory_db.delete_transaction(transaction_id)
        return jsonify({'message': 'Transaction deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/export_profit_loss_pdf')
def export_profit_loss_pdf():
    try:
        transactions = inventory_db.get_all_transactions()
        balances = inventory_db.get_vendor_balances()
        
        if not transactions:
            return jsonify({'error': 'No transactions to export'}), 400
        
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4)
        story = []
        
        styles = getSampleStyleSheet()
        story.append(Paragraph("<b>Profit & Loss Report</b>", styles['Title']))
        story.append(Spacer(1, 12))
        
        # Transactions table
        headers = ["ID", "Vendor", "Date", "Type", "Value", "Mode"]
        data = [headers] + [[str(val) for val in row[:6]] for row in transactions]
        
        table = Table(data)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E9E9E9")),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
        ]))
        
        story.append(table)
        
        # Balances section
        if balances:
            story.append(Spacer(1, 20))
            story.append(Paragraph("<b>Vendor Balances</b>", styles['Heading3']))
            story.append(Spacer(1, 6))
            
            balance_headers = ["Vendor", "Gold Balance (g)", "Cash Balance (₹)"]
            balance_data = [balance_headers] + [[v, f"{b['gold_balance']:.3f}", f"{b['cash_balance']:.2f}"] for v, b in balances.items()]
            
            balance_table = Table(balance_data)
            balance_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EFEFEF")),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ]))
            
            story.append(balance_table)
        
        doc.build(story)
        
        buffer.seek(0)
        return send_file(
            buffer,
            as_attachment=True,
            download_name=f"ProfitLoss_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf",
            mimetype='application/pdf'
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# Clear All API Routes
@app.route('/api/clear_all_bills', methods=['POST'])
def clear_all_bills():
    try:
        from supabase_client import get_supabase_client
        supabase = get_supabase_client()

        # Delete all bills
        supabase.table('bills').delete().neq('id', 0).execute()
        return jsonify({'message': 'All bills cleared successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/clear_all_stocks', methods=['POST'])
def clear_all_stocks():
    try:
        from supabase_client import get_supabase_client
        supabase = get_supabase_client()

        # Delete all stocks
        supabase.table('stocks').delete().neq('id', 0).execute()
        return jsonify({'message': 'All stocks cleared successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/clear_all_transactions', methods=['POST'])
def clear_all_transactions():
    try:
        from supabase_client import get_supabase_client
        supabase = get_supabase_client()

        # Delete all transactions
        supabase.table('vendor_transactions').delete().neq('id', 0).execute()
        return jsonify({'message': 'All transactions cleared successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# API Routes for Tag Printing
@app.route('/api/generate_tags_pdf', methods=['POST'])
def generate_tags_pdf():
    try:
        data = request.json
        tag_data = data.get('tag_data', {})
        logo_data = data.get('logo_data', None)
        
        print(f"Received tag data: {tag_data}")  # Debug log
        
        if not tag_data:
            return jsonify({'error': 'No tags to print'}), 400
        
        buffer = io.BytesIO()
        # Use custom page size (13.7cm x 17cm)
        PAGE_WIDTH = 13.7 * cm
        PAGE_HEIGHT = 17 * cm
        c = canvas.Canvas(buffer, pagesize=(PAGE_WIDTH, PAGE_HEIGHT))
        page_width, page_height = PAGE_WIDTH, PAGE_HEIGHT
        
        # Tag dimensions in points (1 cm = 28.35 points)
        tag_width = 3.6 * cm
        tag_height = 1.1 * cm
        
        # Margins and spacing
        margin_x = 0.3 * cm
        margin_y = 0.9 * cm
        spacing_x = 5.7 * cm
        spacing_y = 0.1 * cm
        
        cols = 2
        rows = 13
        
        for tag_id, data in tag_data.items():
            try:
                tag_id = int(tag_id)
                row = tag_id // cols
                col = tag_id % cols

                x = margin_x + col * (tag_width + spacing_x)
                y = page_height - margin_y - (row + 1) * (tag_height + spacing_y)

                # Clean layout: Left section for shop details, Right section for item details with logo
                left_pad = x + 0.5 * cm
                right_pad = x + tag_width - 0.1 * cm
                top_pad = y + tag_height - 0.1 * cm
                line_height = 0.2 * cm

                # Calculate vertical center for left section content
                tag_center_y = y + (tag_height / 2)
                # Total height for 3 lines (MATHAJI, JEWELLERS, Weight)
                total_content_height = line_height * 2.5
                # Start from center + half of content height
                left_start_y = tag_center_y + (total_content_height / 2)

                # --- LEFT SECTION (Shop Name and Weight) ---
                text_y = left_start_y

                # MATHAJI (centered vertically, bold, smaller)
                c.setFont("Helvetica-Bold", 5)
                c.drawString(left_pad, text_y, "MATHAJI")
                text_y -= line_height

                # JEWELLERS (below MATHAJI, smaller)
                c.setFont("Helvetica", 4)
                c.drawString(left_pad, text_y, "JEWELLERS")
                text_y -= line_height * 1.8

                # Weight section - small label, large value
                weight = data.get('weight', '')
                code = data.get('code', '')
                if weight or code:
                    # "Wt." label - small
                    c.setFont("Helvetica-Bold", 4)
                    c.drawString(left_pad, text_y, "Wt.")
                    
                    # Weight value - much larger and prominent
                    if weight:
                        c.setFont("Helvetica-Bold", 11)
                        # Position weight value slightly to the right of "Wt."
                        weight_x = left_pad + 0.4 * cm
                        c.drawString(weight_x, text_y, str(weight))
                        # "g" unit - small
                        c.setFont("Helvetica-Bold", 4)
                        # Calculate width of weight value to position "g" after it
                        weight_width = c.stringWidth(str(weight), "Helvetica-Bold", 11)
                        g_x = weight_x + weight_width + 0.05 * cm
                        c.drawString(g_x, text_y, "g")
                    elif code:
                        c.setFont("Helvetica-Bold", 11)
                        weight_x = left_pad + 0.4 * cm
                        c.drawString(weight_x, text_y, code)

                # --- RIGHT SECTION (Logo, HUID, Code, Item Name) ---
                # Adjust right padding to move content more right to use empty space
                right_pad_adjusted = right_pad - 0.05 * cm

                # Logo (left side of right section)
                if logo_data:
                    try:
                        # Extract base64 data and decode
                        import base64
                        logo_data_clean = logo_data
                        if logo_data_clean.startswith('data:image'):
                            logo_data_clean = logo_data_clean.split(',')[1]
                        logo_bytes = base64.b64decode(logo_data_clean)

                        # Create a temporary file for the logo
                        import tempfile
                        with tempfile.NamedTemporaryFile(delete=False, suffix='.png') as temp_file:
                            temp_file.write(logo_bytes)
                            temp_file.flush()

                            # Draw logo image - bigger size and centered vertically, positioned to avoid overlapping text
                            logo_x = x + tag_width - 1.6*cm
                            # Center logo vertically in the tag
                            logo_width = 0.55*cm
                            logo_height = 0.5*cm
                            logo_center_y = tag_center_y - (logo_height / 2)
                            c.drawImage(temp_file.name, logo_x, logo_center_y,
                                      width=logo_width, height=logo_height, preserveAspectRatio=True)

                            # Clean up temp file
                            import os
                            os.unlink(temp_file.name)
                    except Exception as e:
                        print(f"Error drawing logo: {e}")

                # Calculate vertical center for right section content
                # Total height for 3 lines (HUID, Code, Item)
                right_total_height = line_height * 2
                # Start from center + half of content height
                right_start_y = tag_center_y + (right_total_height / 2)

                # Right side text (all right-aligned, larger fonts)
                right_text_y = right_start_y
                # Increased spacing between right-side elements for better readability
                right_spacing = line_height * 1.4

                # "91.6 HUID" (top right, centered vertically)
                c.setFont("Helvetica-Bold", 6.5)
                c.drawRightString(right_pad_adjusted, right_text_y, "91.6 HUID")
                right_text_y -= right_spacing

                # Code (middle right)
                c.setFont("Helvetica", 7)
                if code:
                    c.drawRightString(right_pad_adjusted, right_text_y, code[:15])
                right_text_y -= right_spacing

                # Item name (bottom right)
                c.setFont("Helvetica-Bold", 7)
                item_name = data.get('item_name', '')
                if item_name:
                    c.drawRightString(right_pad_adjusted, right_text_y, item_name[:12])
            except Exception as e:
                print(f"Error processing tag {tag_id}: {e}")
                continue
        
        c.save()
        buffer.seek(0)
        
        print(f"PDF generated successfully, size: {buffer.getbuffer().nbytes} bytes")  # Debug log
        
        return send_file(
            buffer,
            as_attachment=True,
            download_name=f"jewelry_tags_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf",
            mimetype='application/pdf'
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# Loan Management API Routes
@app.route('/api/loans', methods=['GET'])
def list_loans():
    try:
        loans = loan_db.get_all_loans()
        return jsonify(loans)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/loans', methods=['POST'])
def create_loan():
    try:
        data = request.json or {}
        if not data.get('customer_name'):
            return jsonify({'error': 'Customer name is required'}), 400
        loan_id = loan_db.insert_loan(data)
        return jsonify({'message': 'Loan saved successfully', 'loan_id': loan_id})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/loans/<int:loan_id>', methods=['GET'])
def get_loan(loan_id):
    try:
        loan = loan_db.get_loan_by_id(loan_id)
        if not loan:
            return jsonify({'error': 'Loan not found'}), 404
        return jsonify(loan)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/loans/<int:loan_id>', methods=['PUT'])
def update_loan(loan_id):
    try:
        data = request.json or {}
        if not data.get('customer_name'):
            return jsonify({'error': 'Customer name is required'}), 400
        loan_db.update_loan(loan_id, data)
        return jsonify({'message': 'Loan updated successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/loans/<int:loan_id>', methods=['DELETE'])
def delete_loan(loan_id):
    try:
        loan_db.delete_loan(loan_id)
        return jsonify({'message': 'Loan deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/upload_loan_photo', methods=['POST'])
def upload_loan_photo():
    try:
        if 'photo' not in request.files:
            return jsonify({'error': 'No photo file provided'}), 400

        file = request.files['photo']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400

        upload_dir = os.path.join('static', 'uploads', 'loan_customers')
        os.makedirs(upload_dir, exist_ok=True)

        _, ext = os.path.splitext(file.filename)
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
        filename = f"loan_{timestamp}{ext.lower()}"
        filepath = os.path.join(upload_dir, filename)

        file.save(filepath)
        relative_path = os.path.join('static', 'uploads', 'loan_customers', filename).replace('\\', '/')

        return jsonify({'path': relative_path, 'message': 'Photo uploaded successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# Analytics API Routes
@app.route('/api/analytics/overview')
def analytics_overview():
    try:
        from datetime import datetime, timedelta
        from supabase_client import get_supabase_client

        supabase = get_supabase_client()

        # Get time frame from query parameter
        time_frame = request.args.get('timeframe', 'monthly')

        # Calculate date range based on time frame
        now = datetime.now()
        if time_frame == 'weekly':
            start_date = now - timedelta(days=7)
        elif time_frame == 'monthly':
            start_date = now - timedelta(days=30)
        else:  # yearly
            start_date = now - timedelta(days=365)

        # Get bills data from Supabase
        result = supabase.table('bills')\
            .select('id, customer_name, date, grand_total, bill_json')\
            .gte('date', start_date.strftime('%Y-%m-%d'))\
            .order('date', desc=True)\
            .execute()

        bills = result.data

        # Calculate metrics
        total_revenue = sum(float(bill['grand_total'] or 0) for bill in bills)
        total_bills = len(bills)
        avg_bill_value = total_revenue / total_bills if total_bills > 0 else 0

        # Calculate profit (simplified - you can enhance this based on your business logic)
        total_profit = total_revenue * 0.12  # Assuming 12% profit margin

        # Get previous period for comparison
        if time_frame == 'weekly':
            prev_start = start_date - timedelta(days=7)
        elif time_frame == 'monthly':
            prev_start = start_date - timedelta(days=30)
        else:
            prev_start = start_date - timedelta(days=365)

        # Get previous period bills
        prev_result = supabase.table('bills')\
            .select('grand_total')\
            .gte('date', prev_start.strftime('%Y-%m-%d'))\
            .lt('date', start_date.strftime('%Y-%m-%d'))\
            .execute()

        prev_bills_data = prev_result.data
        prev_revenue = sum(float(bill['grand_total'] or 0) for bill in prev_bills_data)
        prev_bills = len(prev_bills_data)

        # Calculate growth percentages
        revenue_growth = ((total_revenue - prev_revenue) / prev_revenue * 100) if prev_revenue > 0 else 0
        bills_growth = ((total_bills - prev_bills) / prev_bills * 100) if prev_bills > 0 else 0

        return jsonify({
            'total_revenue': total_revenue,
            'total_profit': total_profit,
            'total_bills': total_bills,
            'avg_bill_value': avg_bill_value,
            'revenue_growth': revenue_growth,
            'bills_growth': bills_growth,
            'time_frame': time_frame
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/analytics/sales_trend')
def analytics_sales_trend():
    try:
        from datetime import datetime, timedelta
        from supabase_client import get_supabase_client
        from collections import defaultdict

        supabase = get_supabase_client()
        time_frame = request.args.get('timeframe', 'monthly')

        # Get bills data from Supabase
        if time_frame == 'weekly':
            start_date = (datetime.now() - timedelta(days=7)).strftime('%Y-%m-%d')
        elif time_frame == 'monthly':
            start_date = (datetime.now() - timedelta(days=365)).strftime('%Y-%m-%d')
        else:  # yearly
            start_date = '1900-01-01'  # Get all data

        result = supabase.table('bills')\
            .select('date, grand_total')\
            .gte('date', start_date)\
            .order('date')\
            .execute()

        bills = result.data

        # Group data by period
        grouped_data = defaultdict(lambda: {'revenue': 0, 'bills': 0})

        for bill in bills:
            bill_date = bill['date']
            revenue = float(bill['grand_total'] or 0)

            if time_frame == 'weekly':
                # Group by day
                period = bill_date
            elif time_frame == 'monthly':
                # Group by month (YYYY-MM)
                period = bill_date[:7]
            else:  # yearly
                # Group by year
                period = bill_date[:4]

            grouped_data[period]['revenue'] += revenue
            grouped_data[period]['bills'] += 1

        # Sort and format the data
        sorted_periods = sorted(grouped_data.keys())

        return jsonify({
            'labels': sorted_periods,
            'revenue': [grouped_data[p]['revenue'] for p in sorted_periods],
            'bills': [grouped_data[p]['bills'] for p in sorted_periods]
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/analytics/payment_methods')
def analytics_payment_methods():
    try:
        from supabase_client import get_supabase_client

        supabase = get_supabase_client()

        # Get payment methods from bill_json
        result = supabase.table('bills')\
            .select('bill_json')\
            .not_.is_('bill_json', 'null')\
            .execute()

        bills = result.data

        payment_data = {'CASH': 0, 'UPI': 0, 'CHEQUE': 0}

        for bill in bills:
            try:
                bill_json = bill.get('bill_json', {})
                # bill_json is already a dict in Supabase (JSONB type)
                if isinstance(bill_json, str):
                    import json
                    bill_json = json.loads(bill_json)

                payment_modes = bill_json.get('payment_modes', {})
                for method, amount in payment_modes.items():
                    if method in payment_data and amount:
                        payment_data[method] += float(amount)
            except:
                continue

        return jsonify(payment_data)

    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/analytics/top_customers')
def analytics_top_customers():
    try:
        from supabase_client import get_supabase_client
        from collections import defaultdict

        supabase = get_supabase_client()

        # Get all bills
        result = supabase.table('bills')\
            .select('customer_name, grand_total')\
            .execute()

        bills = result.data

        # Group by customer name
        customer_data = defaultdict(lambda: {'total_spent': 0, 'total_bills': 0})

        for bill in bills:
            customer_name = bill.get('customer_name', 'Unknown')
            grand_total = float(bill.get('grand_total') or 0)

            customer_data[customer_name]['total_spent'] += grand_total
            customer_data[customer_name]['total_bills'] += 1

        # Sort by total spent and get top 10
        sorted_customers = sorted(
            customer_data.items(),
            key=lambda x: x[1]['total_spent'],
            reverse=True
        )[:10]

        return jsonify({
            'customers': [customer[0] for customer in sorted_customers],
            'amounts': [customer[1]['total_spent'] for customer in sorted_customers],
            'bills': [customer[1]['total_bills'] for customer in sorted_customers]
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/analytics/stock_analysis')
def analytics_stock_analysis():
    try:
        from supabase_client import get_supabase_client
        from collections import defaultdict

        supabase = get_supabase_client()

        # Get all stocks
        result = supabase.table('stocks')\
            .select('item_type, quantity, purchase_price')\
            .execute()

        stocks = result.data

        # Group by item type
        type_data = defaultdict(lambda: {'total_qty': 0, 'total_value': 0})

        for stock in stocks:
            item_type = stock.get('item_type') or 'Unknown'
            quantity = int(stock.get('quantity') or 0)
            purchase_price = float(stock.get('purchase_price') or 0)

            type_data[item_type]['total_qty'] += quantity
            type_data[item_type]['total_value'] += quantity * purchase_price

        # Calculate total value
        total_value = sum(data['total_value'] for data in type_data.values())

        # Build analysis list
        analysis = []
        for item_type, data in sorted(type_data.items(), key=lambda x: x[1]['total_value'], reverse=True):
            percentage = (data['total_value'] / total_value * 100) if total_value > 0 else 0
            analysis.append({
                'type': item_type,
                'quantity': data['total_qty'],
                'value': data['total_value'],
                'percentage': percentage
            })

        return jsonify(analysis)

    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/analytics/profit_loss_analysis')
def analytics_profit_loss_analysis():
    try:
        from datetime import datetime, timedelta
        from supabase_client import get_supabase_client
        from collections import defaultdict

        supabase = get_supabase_client()
        time_frame = request.args.get('timeframe', 'monthly')

        # Get bills data from Supabase
        if time_frame == 'weekly':
            start_date = (datetime.now() - timedelta(days=28)).strftime('%Y-%m-%d')  # 4 weeks
        elif time_frame == 'monthly':
            start_date = (datetime.now() - timedelta(days=365)).strftime('%Y-%m-%d')  # 12 months
        else:  # yearly
            start_date = '1900-01-01'  # Get all data

        result = supabase.table('bills')\
            .select('date, grand_total')\
            .gte('date', start_date)\
            .order('date')\
            .execute()

        bills = result.data

        # Group data by period
        grouped_data = defaultdict(float)

        for bill in bills:
            bill_date = bill['date']
            revenue = float(bill['grand_total'] or 0)

            if time_frame == 'weekly':
                # Group by day
                period = bill_date
            elif time_frame == 'monthly':
                # Group by month (YYYY-MM)
                period = bill_date[:7]
            else:  # yearly
                # Group by year
                period = bill_date[:4]

            grouped_data[period] += revenue

        # Build analysis list
        analysis = []
        for period in sorted(grouped_data.keys()):
            revenue = grouped_data[period]
            profit = revenue * 0.12  # Assuming 12% profit margin
            margin = 12.0  # Fixed margin for now
            analysis.append({
                'period': period,
                'revenue': revenue,
                'profit': profit,
                'margin': margin
            })

        return jsonify(analysis)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 400

if __name__ == '__main__':
    ensure_folders()
    # Use configuration from .env
    debug_mode = os.getenv('DEBUG', 'False').lower() in ('true', '1', 't')
    host = os.getenv('HOST', '0.0.0.0')
    port = int(os.getenv('PORT', 5001))

    print(f"🚀 Starting Mathaji Jewellers Application...")
    print(f"   Debug: {debug_mode}")
    print(f"   Host: {host}")
    print(f"   Port: {port}")
    print(f"   URL: http://{host}:{port}")
    print()

    app.run(debug=debug_mode, host=host, port=port)