# Mathaji Jewellers - Flask Web Application

This is a complete web-based billing and inventory management system for Mathaji Jewellers, converted from PyQt5 to Flask web framework.

## Features

- **New Invoice**: Create and manage customer invoices with automatic calculations
- **Bills History**: View and manage all previous bills and transactions
- **Stock Management**: Manage inventory and track stock levels
- **Profit & Loss**: Track vendor transactions and financial reports
- **Tag Printing**: Generate and print jewelry tags for inventory management

## Installation

1. **Install Python Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **Run the Application**:
   ```bash
   python app.py
   ```

3. **Access the Application**:
   Open your web browser and go to `http://localhost:5000`

## File Structure

```
Jewellry_App-main/
├── app.py                          # Main Flask application
├── requirements.txt                 # Python dependencies
├── database.py                     # Database operations (unchanged)
├── billing_logic.py               # Billing calculations (unchanged)
├── inventory_db.py                # Inventory database operations (unchanged)
├── pdf_generator.py               # PDF generation (unchanged)
├── Tags_print.py                  # Tag printing logic (unchanged)
├── bills.db                       # SQLite database
├── templates/                     # HTML templates
│   ├── base.html                  # Base template
│   ├── index.html                 # Home page
│   ├── invoice.html               # Invoice page
│   ├── bills_history.html         # Bills history page
│   ├── stock_management.html      # Stock management page
│   ├── profit_loss.html           # Profit & loss page
│   └── tag_printing.html          # Tag printing page
├── static/                        # Static files
│   ├── css/
│   │   └── style.css              # Custom styles
│   └── js/
│       ├── main.js                # Common JavaScript utilities
│       ├── invoice.js             # Invoice functionality
│       ├── bills_history.js       # Bills history functionality
│       ├── stock_management.js    # Stock management functionality
│       ├── profit_loss.js         # Profit & loss functionality
│       └── tag_printing.js        # Tag printing functionality
├── invoices/                      # Generated invoice PDFs
└── reports/                       # Generated reports
```

## Key Features Preserved

### 1. **Invoice System**
- All billing calculations remain exactly the same
- Automatic calculation of wastage (10%), making charges (6%), and taxes
- Real-time calculation as you type
- PDF generation with the same format as original

### 2. **Bills History**
- View all previous bills in a table format
- Export bills history to PDF
- View detailed bill information in modal

### 3. **Stock Management**
- Add new stock items
- View all stock in table format
- Export stock reports to PDF

### 4. **Profit & Loss**
- Add vendor transactions (Borrow/Return)
- Track Gold and Cash balances separately
- Export profit & loss reports to PDF

### 5. **Tag Printing**
- Visual tag sheet with 26 tags (2 columns, 13 rows)
- Click on tags to edit details
- Save/load tag configurations
- Generate PDF with all tags

## Database

The application uses the same SQLite database (`bills.db`) as the original PyQt5 version, ensuring all existing data is preserved.

## PDF Generation

All PDF generation functionality has been preserved:
- Invoices are generated with the same format and calculations
- Reports are exported as PDF files
- PDFs can be viewed in the browser or downloaded

## Web Interface

The web interface provides:
- Responsive design that works on desktop and mobile
- Bootstrap 5 for modern UI components
- Real-time calculations and updates
- Modal dialogs for detailed views
- File upload/download functionality

## Running the Application

1. Make sure you have Python 3.7+ installed
2. Install dependencies: `pip install -r requirements.txt`
3. Run the application: `python app.py`
4. Open your browser to `http://localhost:5000`

The application will automatically create the necessary database tables and folders on first run.

## Notes

- All existing functionality from the PyQt5 version has been preserved
- The same calculation logic is used for billing
- Database structure remains unchanged
- PDF generation produces identical output
- All reports and invoices are saved to the same folders as before