from reportlab.lib.pagesizes import A4, A5
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
)
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from datetime import datetime
import os

def ensure_min_height(canvas, doc, min_height):
    # If content is less than min_height, add blank space at bottom
    if doc.height < min_height:
        canvas.translate(0, min_height - doc.height)

class InvoicePDFGenerator:
    def __init__(self):
        self.page_width, self.page_height = A4
        self.styles = getSampleStyleSheet()
        self.title_style = ParagraphStyle(
            'Title',
            parent=self.styles['Heading1'],
            fontSize=15,
            leading=18,
            alignment=TA_LEFT,
            textColor=colors.black,
        )
        self.tax_style = ParagraphStyle(
            'Tax',
            parent=self.styles['Heading2'],
            fontSize=13,
            leading=15,
            alignment=TA_RIGHT,
            textColor=colors.black,
        )
        self.small_style = ParagraphStyle(
            'Small',
            parent=self.styles['Normal'],
            fontSize=9,
            leading=10,
            alignment=TA_LEFT
        )
        self.normal_style = ParagraphStyle(
            'Normal10',
            parent=self.styles['Normal'],
            fontSize=10,
            leading=12,
            alignment=TA_LEFT
        )
        self.right_style = ParagraphStyle(
            'Right',
            parent=self.styles['Normal'],
            fontSize=10,
            leading=12,
            alignment=TA_RIGHT
        )
        self.sig_style = ParagraphStyle(
            'Signatory',
            parent=self.styles['Normal'],
            fontSize=8,
            alignment=TA_RIGHT
        )
        self.it_style = ParagraphStyle(
            'Italics',
            parent=self.styles['Normal'],
            fontSize=9,
            leading=10,
            alignment=TA_LEFT,
            fontName='Helvetica-Oblique'
        )

    def create_invoice_pdf(self, invoice_data, filename=None):
        folder = "invoices"
        os.makedirs(folder, exist_ok=True)
        if filename is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            bill_no = str(invoice_data.get('bill_no', 'INVOICE')).replace('/', '_')
            filename = os.path.join(folder, f"Invoice_{bill_no}_{timestamp}.pdf")
        else:
            if not os.path.isabs(filename):
                filename = os.path.join(folder, filename)
        doc = SimpleDocTemplate(
            filename, pagesize=A4, leftMargin=12, rightMargin=12, topMargin=12, bottomMargin=12
        )
        self.page_width, self.page_height = A4
        self.usable_width = self.page_width - doc.leftMargin - doc.rightMargin

        # --- Merge customer info and items ---
        merged_table = self._merged_customer_items_table(invoice_data)

        # --- Payment and totals table (merged border) ---
        payment_totals_table = self._payment_and_totals(invoice_data, wide=True)

        # --- Compose main table ---
        main_table_data = [
            [self._header(invoice_data)],
            [merged_table],
            [Paragraph("<i>HSN Code: 711329</i>", self.it_style)],
            [payment_totals_table],
            [self._footer()[0]],
            [self._footer()[2]],
        ]

        main_table = Table(main_table_data, colWidths=[self.usable_width])
        main_table.setStyle(TableStyle([
            ('BOX', (0, 0), (-1, -1), 1.2, colors.black),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))

        # --- Ensure bill occupies 75% of A4 ---
        min_height = self.page_height * 0.75
        story = [Spacer(1, 0), main_table]
        doc.build(story, onFirstPage=lambda canvas, doc: ensure_min_height(canvas, doc, min_height))
        return filename

    def _header(self, data):
        styles = getSampleStyleSheet()
        title_style = styles['Title']
        title_style.fontSize = 16
        title_style.leading = 20

        # Add padding to the right header cell
        right_style = ParagraphStyle(
            'right',
            alignment=TA_RIGHT,
            fontSize=12,
            leftIndent=8,
            rightIndent=8,
            spaceBefore=4,
            spaceAfter=4,
        )

        # Changed the column width ratio - increased right column width
        header_table = Table([
            [
                Paragraph("<b>Mathaji Jewellers & Bankers</b>", title_style),
                Paragraph("<b>Tax Invoice</b><br/><font size=10>ORIGINAL / DUPLICATE</font>", right_style)
            ]
        ], colWidths=[self.usable_width*0.55, self.usable_width*0.45])  # Changed from 0.65/0.35 to 0.55/0.45
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (0, 0), (0, 0), 'LEFT'),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('LEFTPADDING', (1, 0), (1, 0), 8),
            ('RIGHTPADDING', (1, 0), (1, 0), 8),
        ]))

        info_table = Table([
            [
                Paragraph(
                    "GSTIN: 29AJNPR1733P1ZD<br/>"
                    "Contact: 7019726404 / 6360208091<br/>"
                    "#Kuntegowda Complex, Opp Police Station, Kaggalipura,<br/>"
                    "Kanakapura Main Road Bangalore 560116",
                    ParagraphStyle('left', fontSize=9)
                ),
                Paragraph(
                    "State Code: Karnataka (29)",
                    ParagraphStyle('right', alignment=TA_RIGHT, fontSize=9, leftIndent=8, rightIndent=8)
                )
            ]
        ], colWidths=[self.usable_width*0.55, self.usable_width*0.45])  # Changed from 0.65/0.35 to 0.55/0.45
        info_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (0, 0), (0, 0), 'LEFT'),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (1, 0), (1, 0), 8),
            ('RIGHTPADDING', (1, 0), (1, 0), 8),
        ]))

        return Table([
            [header_table],
            [info_table]
        ], colWidths=[self.usable_width])

    def _merged_customer_items_table(self, data):
        # Use non-breaking space and increase column widths for label and value
        customer_grid = [
            [Paragraph("<b>Name:&nbsp;</b>", self.small_style), Paragraph(data.get('customer_name',''), self.normal_style),
             Paragraph("<b>Date:&nbsp;</b>", self.small_style), Paragraph(data.get('date',''), self.normal_style), '', ''],
            [Paragraph("<b>Address:&nbsp;</b>", self.small_style), Paragraph(data.get('address',''), self.normal_style),
             Paragraph("<b>Bill No:&nbsp;</b>", self.small_style), Paragraph(data.get('bill_no',''), self.normal_style), '', ''],
            [Paragraph("<b>Contact:&nbsp;</b>", self.small_style), Paragraph(data.get('contact',''), self.normal_style),
             Paragraph("<b>Gold Price:&nbsp;</b>", self.small_style), Paragraph(data.get('gold_price',''), self.normal_style), '', ''],
        ]
        # Increase first two columns width so labels and values fit in one line
        col_widths = [
            self.usable_width*0.30,  # left label (wider)
            self.usable_width*0.27,  # left value (wider)
            self.usable_width*0.13,  # right label
            self.usable_width*0.30,  # merged right value cell (spans 3 columns)
            0, 0
        ]

        # Items header and rows
        items_header = ['Sl No.', 'Description', 'Weight', 'W/A', 'Rate', 'M/C', 'Amount']
        items = data.get('items', [])
        import billing_logic
        def calc_row(item, idx):
            weight = float(item.get('weight', 0) or 0)
            rate = float(item.get('rate', 0) or 0)
            discount = float(item.get('discount', 0) or 0)
            calc = billing_logic.calculate_invoice(weight, rate, discount)
            return [
                str(idx),
                item.get('description', f'Item {idx}'),
                f"{weight:.2f}",
                f"{calc['Wastage (g)']:.2f}",
                f"{rate:.2f}",
                f"{calc['Making Charges']:.2f}",
                f"{calc['Amount']:.2f}",
            ]
        item_rows = [calc_row(item, i+1) for i, item in enumerate(items)]
        for _ in range(8 - len(item_rows)):
            item_rows.append([''] * 7)
        table_data = customer_grid + [items_header] + item_rows

        # Increase width of "Sl No." column to prevent wrapping
        item_col_widths = [
            self.usable_width*0.10,  # Sl No. wider
            self.usable_width*0.32,  # Description
            self.usable_width*0.10,  # Weight
            self.usable_width*0.10,  # W/A
            self.usable_width*0.10,  # Rate
            self.usable_width*0.10,  # M/C
            self.usable_width*0.18   # Amount
        ]

        # Build merged table
        t = Table(table_data,
                  colWidths=item_col_widths if len(table_data) > 3 else col_widths)
        t.setStyle(TableStyle([
            # Customer info rows
            ('FONTNAME', (0, 0), (-1, 2), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, 2), 10),
            ('VALIGN', (0, 0), (-1, 2), 'MIDDLE'),
            # Only outer box, no inner grid lines
            ('BOX', (0, 0), (-1, 2), 1, colors.black),
            # Merge columns 3, 4, 5 into one cell for each row
            ('SPAN', (3, 0), (5, 0)),
            ('SPAN', (3, 1), (5, 1)),
            ('SPAN', (3, 2), (5, 2)),
            # Remove all inner grid lines
            ('INNERGRID', (0, 0), (-1, 2), 0, colors.white),
            # Add padding to all cells
            ('LEFTPADDING', (0, 0), (-1, 2), 8),
            ('RIGHTPADDING', (0, 0), (-1, 2), 8),
            ('TOPPADDING', (0, 0), (-1, 2), 6),
            ('BOTTOMPADDING', (0, 0), (-1, 2), 6),
            # Items header
            ('BACKGROUND', (0, 3), (-1, 3), colors.HexColor('#E9E9E9')),
            ('FONTNAME', (0, 3), (-1, 3), 'Helvetica-Bold'),
            ('ALIGN', (0, 3), (-1, 3), 'CENTER'),
            ('FONTSIZE', (0, 3), (-1, 3), 10),
            # Items rows
            ('FONTNAME', (0, 4), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 4), (-1, -1), 9),
            ('ALIGN', (0, 4), (0, -1), 'CENTER'),
            ('ALIGN', (2, 4), (6, -1), 'RIGHT'),
            ('ALIGN', (1, 4), (1, -1), 'LEFT'),
            ('BOX', (0, 3), (-1, -1), 1, colors.black),
            ('INNERGRID', (0, 3), (-1, -1), 0.5, colors.black),
            ('VALIGN', (0, 4), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 4), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 4), (-1, -1), 6),
        ]))
        return t

    def _payment_and_totals(self, data, wide=False):
        # Payment left column: blank rows for manual entry
        pay_rows = [
            [Paragraph("<b>Payment Mode</b>", self.normal_style), ''],
            [Paragraph("CASH:", self.small_style), ''],
            [Paragraph("UPI:", self.small_style), ''],
            [Paragraph("CARD:", self.small_style), ''],
        ]
        # Totals right column: vertical stack
        totals = data.get('totals', {})
        totals_rows = [
            [Paragraph("Sub Total:", self.small_style), Paragraph(self._money(totals.get('sub_total')), self.right_style)],
            [Paragraph("Discount:", self.small_style), Paragraph(self._money(totals.get('discount')), self.right_style)],
            [Paragraph("Taxable Amt:", self.small_style), Paragraph(self._money(totals.get('taxable_amt')), self.right_style)],
            [Paragraph("SGST 1.5 %:", self.small_style), Paragraph(self._money(totals.get('sgst')), self.right_style)],
            [Paragraph("CGST 1.5 %:", self.small_style), Paragraph(self._money(totals.get('cgst')), self.right_style)],
            ['', ''],
            [Paragraph("<b>Grand Total:</b>", self.normal_style), Paragraph(f"<b>{self._money(totals.get('grand_total'))}</b>", self.right_style)],
        ]
        # Wider right column for totals
        pay_col = self.usable_width*0.45
        totals_col = self.usable_width*0.55
        pay_table = Table(pay_rows, colWidths=[pay_col*0.6, pay_col*0.4])
        pay_table.setStyle(TableStyle([
            ('SPAN', (0, 0), (1, 0)),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOX', (0, 0), (-1, -1), 1, colors.black),
            ('INNERGRID', (0, 1), (-1, -1), 0.5, colors.black),
            ('BACKGROUND', (0, 0), (-1, 0), colors.whitesmoke),
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        totals_table = Table(totals_rows, colWidths=[totals_col*0.6, totals_col*0.4])
        totals_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (0, -1), 'RIGHT'),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOX', (0, 0), (-1, -1), 1, colors.black),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('LINEABOVE', (0, -1), (-1, -1), 1.5, colors.black),
            ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#F2F2F2')),
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        # Merge payment and totals into one wide table
        parent = Table([
            [pay_table, totals_table]
        ], colWidths=[pay_col, totals_col])
        parent.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('BOX', (0, 0), (-1, -1), 1, colors.black),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        return parent

    def _footer(self):
        terms = Paragraph(
            "<b>Terms & Conditions:</b><br/>"
            "1. Goods once sold can be exchanged within 1 day only.<br/>"
            "2. Subject to Bangalore Jurisdiction.<br/>"
            "3. Timings: 9:00 AM to 8:00 PM<br/><br/>"
            "<b>THANK YOU VISIT AGAIN!</b>",
            self.small_style
        )
        sign = Table([['', Paragraph("Authorised Signatory", self.sig_style)]],
                     colWidths=[self.usable_width - 2.2 * inch, 2.2 * inch])
        sign.setStyle(TableStyle([
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('TOPPADDING', (0, 0), (-1, -1), 15),
        ]))
        return [terms, Spacer(1, 8), sign]

    def _to_float(self, v):
        try:
            return float(str(v).replace('₹', '').strip())
        except Exception:
            return 0.0
    def _money(self, v):
        f = self._to_float(v)
        return f"{f:,.2f}"

# ----------------------------- SAMPLE RUN -----------------------------
def generate_sample_invoice():
    sample_data = {
        'customer_name': 'Rajesh',
        'address': '123 Main Street, Bangalore',
        'contact': '9876543210',
        'date': '18.08.2025',
        'bill_no': '11057',
        'gold_price': '9400.00',
        'items': [
            {'description': '1 one gold ornament', 'weight': 0.95, 'rate': 9400.0},
        ],
        'totals': {
            'sub_total': '10412.38',
            'discount': '412.38',
            'taxable_amt': '10000.00',
            'sgst': '145.63',
            'cgst': '145.63',
            'grand_total': '10000.00'
        },
        'payment_modes': {
            'cash': '9000.00',
            'upi': '1000.00',
            'card': ''
        }
    }
    gen = InvoicePDFGenerator()
    out = gen.create_invoice_pdf(sample_data)
    print("Sample generated:", out)
    return out

if __name__ == "__main__":
    generate_sample_invoice()