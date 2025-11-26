import sys
import json
from PyQt5.QtWidgets import (QApplication, QMainWindow, QWidget, QHBoxLayout, 
                           QVBoxLayout, QFormLayout, QLineEdit, QPushButton, 
                           QLabel, QScrollArea, QFrame, QMessageBox, QFileDialog,
                           QGroupBox, QGridLayout)
from PyQt5.QtCore import Qt, QRect, pyqtSignal
from PyQt5.QtGui import QPainter, QPen, QBrush, QColor, QFont, QPixmap
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.units import cm
import os

class TagWidget(QFrame):
    clicked = pyqtSignal(int)
    
    def __init__(self, tag_id, x, y, width, height):
        super().__init__()
        self.tag_id = tag_id
        self.x = x
        self.y = y
        self.width = width
        self.height = height
        self.is_selected = False
        self.tag_data = {}
        
        # Set geometry and style
        self.setGeometry(x, y, width, height)
        self.setFrameStyle(QFrame.Box)
        self.setLineWidth(2)
        self.setStyleSheet("background-color: white; border: 1px solid gray;")
        
        # Make it clickable
        self.setCursor(Qt.PointingHandCursor)
        
    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton:
            self.clicked.emit(self.tag_id)
    
    def set_selected(self, selected):
        self.is_selected = selected
        if selected:
            self.setStyleSheet("background-color: lightblue; border: 2px solid blue;")
        else:
            self.setStyleSheet("background-color: white; border: 1px solid gray;")
    
    def update_tag_data(self, data):
        self.tag_data = data
        self.update()
    
    def paintEvent(self, event):
        super().paintEvent(event)
        if self.tag_data:
            painter = QPainter(self)
            painter.setRenderHint(QPainter.Antialiasing)
            
            # Set font sizes based on tag size
            small_font = QFont("Arial", 6)
            medium_font = QFont("Arial", 7)
            large_font = QFont("Arial", 8, QFont.Bold)
            
            # Draw tag content with clean layout
            y_offset = 5
            line_height = 7
            
            # LEFT SECTION - Details
            # Shop name (top left)
            painter.setFont(small_font)
            shop_name = self.tag_data.get('shop_name', '')
            painter.drawText(5, y_offset + 5, shop_name[:18])
            y_offset += line_height
            
            # Item name
            painter.setFont(medium_font)
            item_name = self.tag_data.get('item_name', '')
            painter.drawText(5, y_offset + 5, item_name[:15])
            y_offset += line_height
            
            # Code
            painter.setFont(small_font)
            code = self.tag_data.get('code', '')
            painter.drawText(5, y_offset + 5, code[:18])
            y_offset += line_height
            
            # Weight
            painter.setFont(medium_font)
            weight = self.tag_data.get('weight', '')
            if weight:
                painter.drawText(5, y_offset + 5, f"Wt: {weight}g")
            
            # RIGHT SECTION - Logo and HUID
            # Logo placeholder (top right, moved down more) - will be replaced with actual logo if available
            painter.setFont(small_font)
            painter.drawText(self.width - 30, 15, "LOGO")
            
            # HUID (below logo)
            painter.setFont(medium_font)
            painter.drawText(self.width - 50, 25, "91.6 HUID")

class TagSheetWidget(QWidget):
    tag_selected = pyqtSignal(int)
    
    def __init__(self):
        super().__init__()
        self.tags = []
        self.selected_tag = None
        self.setup_tags()
        
    def setup_tags(self):
        # Tag dimensions in pixels (1 cm ≈ 37.8 px for 96 DPI, but use 28.35 for PDF points)
        tag_width = int(3.6 * 28.35)
        tag_height = int(1.1 * 28.35)
        
        # Sheet dimensions
        sheet_width = int(13.7 * 28.35)
        sheet_height = int(17 * 28.35)
        
        # Margins and spacing
        margin_x = int(0.3 * 28.35)
        margin_y = int(0.9 * 28.35)
        spacing_x = int(5.7 * 28.35)
        spacing_y = int(0.1 * 28.35)
        
        cols = 2
        rows = 13
        
        tag_id = 0
        for row in range(rows):
            for col in range(cols):
                x = margin_x + col * (tag_width + spacing_x)
                y = margin_y + row * (tag_height + spacing_y)
                tag = TagWidget(tag_id, x, y, tag_width, tag_height)
                tag.clicked.connect(self.on_tag_clicked)
                tag.setParent(self)
                self.tags.append(tag)
                tag_id += 1
        
        self.setFixedSize(sheet_width, sheet_height)
    
    def on_tag_clicked(self, tag_id):
        # Deselect previous tag
        if self.selected_tag is not None:
            self.tags[self.selected_tag].set_selected(False)
        
        # Select new tag
        self.selected_tag = tag_id
        self.tags[tag_id].set_selected(True)
        self.tag_selected.emit(tag_id)
    
    def update_tag_data(self, tag_id, data):
        if 0 <= tag_id < len(self.tags):
            self.tags[tag_id].update_tag_data(data)
    
    def get_all_tag_data(self):
        return {i: tag.tag_data for i, tag in enumerate(self.tags) if tag.tag_data}

class JewelryTagApp(QMainWindow):
    def __init__(self):
        super().__init__()
        self.current_tag = None
        self.tag_data = {}
        self.initUI()
        
    def initUI(self):
        self.setWindowTitle("Jewelry Tag Printing Application")
        self.setGeometry(100, 100, 1200, 900)
        
        # Central widget
        central_widget = QWidget()
        self.setCentralWidget(central_widget)
        
        # Main layout
        main_layout = QHBoxLayout(central_widget)
        
        # Left side - Tag sheet
        left_widget = QWidget()
        left_layout = QVBoxLayout(left_widget)
        
        # Tag sheet scroll area
        scroll_area = QScrollArea()
        scroll_area.setWidgetResizable(True)
        scroll_area.setMinimumWidth(650)
        
        self.tag_sheet = TagSheetWidget()
        self.tag_sheet.tag_selected.connect(self.on_tag_selected)
        scroll_area.setWidget(self.tag_sheet)
        
        left_layout.addWidget(QLabel("Click on a tag to select and edit:"))
        left_layout.addWidget(scroll_area)
        
        # Right side - Input form
        right_widget = QWidget()
        right_widget.setMaximumWidth(350)
        right_layout = QVBoxLayout(right_widget)
        
        # Fixed details group
        fixed_group = QGroupBox("Fixed Details")
        fixed_layout = QFormLayout(fixed_group)
        
        self.shop_name_input = QLineEdit("MATHAJI JEWELLERS")
        fixed_layout.addRow("Shop Name:", self.shop_name_input)
        
        fixed_info = QLabel("Logo: [Logo will be added]\n91.6 HUID: [Fixed]\nChain: [Fixed if applicable]")
        fixed_info.setStyleSheet("color: gray; font-style: italic;")
        fixed_layout.addRow("Fixed Info:", fixed_info)
        
        # Variable details group
        variable_group = QGroupBox("Variable Details")
        variable_layout = QFormLayout(variable_group)
        
        self.item_name_input = QLineEdit()
        self.item_name_input.setPlaceholderText("e.g., Chain, Ring, Necklace")
        variable_layout.addRow("Item Name:", self.item_name_input)
        
        self.code_input = QLineEdit()
        self.code_input.setPlaceholderText("e.g., NJ98G, 20-670")
        variable_layout.addRow("Code:", self.code_input)
        
        self.weight_input = QLineEdit()
        self.weight_input.setPlaceholderText("e.g., 2.5")
        variable_layout.addRow("Weight (g):", self.weight_input)
        
        # Buttons
        button_layout = QVBoxLayout()
        
        self.update_btn = QPushButton("Update Selected Tag")
        self.update_btn.clicked.connect(self.update_current_tag)
        self.update_btn.setEnabled(False)
        
        self.clear_btn = QPushButton("Clear Selected Tag")
        self.clear_btn.clicked.connect(self.clear_current_tag)
        self.clear_btn.setEnabled(False)
        
        self.save_btn = QPushButton("Save All Tags")
        self.save_btn.clicked.connect(self.save_tags)
        
        self.load_btn = QPushButton("Load Tags")
        self.load_btn.clicked.connect(self.load_tags)
        
        self.print_btn = QPushButton("Generate PDF")
        self.print_btn.clicked.connect(self.generate_pdf)
        self.print_btn.setStyleSheet("QPushButton { background-color: #4CAF50; color: white; font-weight: bold; padding: 10px; }")
        
        button_layout.addWidget(self.update_btn)
        button_layout.addWidget(self.clear_btn)
        button_layout.addWidget(self.save_btn)
        button_layout.addWidget(self.load_btn)
        button_layout.addWidget(self.print_btn)
        
        # Current tag info
        self.current_tag_label = QLabel("No tag selected")
        self.current_tag_label.setStyleSheet("font-weight: bold; color: blue;")
        
        # Assemble right layout
        right_layout.addWidget(self.current_tag_label)
        right_layout.addWidget(fixed_group)
        right_layout.addWidget(variable_group)
        right_layout.addLayout(button_layout)
        right_layout.addStretch()
        
        # Connect input changes to live update
        self.item_name_input.textChanged.connect(self.live_update)
        self.code_input.textChanged.connect(self.live_update)
        self.weight_input.textChanged.connect(self.live_update)
        self.shop_name_input.textChanged.connect(self.live_update)
        
        # Assemble main layout
        main_layout.addWidget(left_widget, 2)
        main_layout.addWidget(right_widget, 1)
    
    def on_tag_selected(self, tag_id):
        self.current_tag = tag_id
        self.current_tag_label.setText(f"Selected: Tag #{tag_id + 1}")
        self.update_btn.setEnabled(True)
        self.clear_btn.setEnabled(True)
        
        # Load existing data if available
        if tag_id in self.tag_data:
            data = self.tag_data[tag_id]
            self.item_name_input.setText(data.get('item_name', ''))
            self.code_input.setText(data.get('code', ''))
            self.weight_input.setText(data.get('weight', ''))
            self.shop_name_input.setText(data.get('shop_name', 'MATHAJI JEWELLERS'))
        else:
            # Clear inputs for new tag
            self.item_name_input.clear()
            self.code_input.clear()
            self.weight_input.clear()
    
    def live_update(self):
        if self.current_tag is not None:
            self.update_current_tag()
    
    def update_current_tag(self):
        if self.current_tag is None:
            return
        
        data = {
            'shop_name': self.shop_name_input.text(),
            'item_name': self.item_name_input.text(),
            'code': self.code_input.text(),
            'weight': self.weight_input.text()
        }
        
        self.tag_data[self.current_tag] = data
        self.tag_sheet.update_tag_data(self.current_tag, data)
    
    def clear_current_tag(self):
        if self.current_tag is None:
            return
        
        self.item_name_input.clear()
        self.code_input.clear()
        self.weight_input.clear()
        
        if self.current_tag in self.tag_data:
            del self.tag_data[self.current_tag]
        
        self.tag_sheet.update_tag_data(self.current_tag, {})
    
    def save_tags(self):
        filename, _ = QFileDialog.getSaveFileName(self, "Save Tags", "", "JSON Files (*.json)")
        if filename:
            try:
                with open(filename, 'w') as f:
                    json.dump(self.tag_data, f, indent=2)
                QMessageBox.information(self, "Success", "Tags saved successfully!")
            except Exception as e:
                QMessageBox.critical(self, "Error", f"Failed to save tags: {str(e)}")
    
    def load_tags(self):
        filename, _ = QFileDialog.getOpenFileName(self, "Load Tags", "", "JSON Files (*.json)")
        if filename:
            try:
                with open(filename, 'r') as f:
                    self.tag_data = json.load(f)
                
                # Update all tags
                for tag_id, data in self.tag_data.items():
                    self.tag_sheet.update_tag_data(int(tag_id), data)
                
                QMessageBox.information(self, "Success", "Tags loaded successfully!")
            except Exception as e:
                QMessageBox.critical(self, "Error", f"Failed to load tags: {str(e)}")
    
    def generate_pdf(self):
        if not self.tag_data:
            QMessageBox.warning(self, "Warning", "No tags to print!")
            return
        
        filename, _ = QFileDialog.getSaveFileName(self, "Save PDF", "jewelry_tags.pdf", "PDF Files (*.pdf)")
        if filename:
            try:
                self.create_pdf(filename)
                QMessageBox.information(self, "Success", f"PDF generated successfully: {filename}")
            except Exception as e:
                QMessageBox.critical(self, "Error", f"Failed to generate PDF: {str(e)}")
    
    def create_pdf(self, filename):
        c = canvas.Canvas(filename, pagesize=(13.7*cm, 17*cm))
        page_width, page_height = 13.7*cm, 17*cm
        
        tag_width = 3.6 * cm
        tag_height = 1.1 * cm
        
        margin_x = 0.3 * cm
        margin_y = 0.9 * cm
        spacing_x = 5.7 * cm
        spacing_y = 0.1 * cm
        
        cols = 2
        rows = 13
        
        for tag_id, data in self.tag_data.items():
            tag_id = int(tag_id)
            row = tag_id // cols
            col = tag_id % cols
            
            x = margin_x + col * (tag_width + spacing_x)
            y = page_height - margin_y - (row + 1) * (tag_height + spacing_y)
            
            c.rect(x, y, tag_width, tag_height, stroke=1, fill=0)
            
            # Clean layout: Left section for details, Right section for logo and HUID
            left_pad = x + 0.1 * cm
            right_pad = x + tag_width - 0.1 * cm
            top_pad = y + tag_height - 0.1 * cm
            line_height = 0.16 * cm
            
            # LEFT SECTION - Details
            text_y = top_pad
            
            # Shop name (top left)
            c.setFont("Helvetica-Bold", 3)
            shop_name = data.get('shop_name', '')[:18]
            c.drawString(left_pad, text_y, shop_name)
            text_y -= line_height
            
            # Item name
            c.setFont("Helvetica-Bold", 4)
            item_name = data.get('item_name', '')[:15]
            c.drawString(left_pad, text_y, item_name)
            text_y -= line_height
            
            # Code
            c.setFont("Helvetica", 3)
            code = data.get('code', '')[:18]
            c.drawString(left_pad, text_y, code)
            text_y -= line_height
            
            # Weight
            c.setFont("Helvetica-Bold", 3)
            weight = data.get('weight', '')
            if weight:
                c.drawString(left_pad, text_y, f"Wt: {weight}g")
            
            # RIGHT SECTION - Logo and HUID
            # Logo placeholder (top right, moved down more)
            c.setFont("Helvetica", 2)
            c.drawString(right_pad - 0.45*cm, top_pad - 0.2*cm, "LOGO")
            
            # HUID (below logo)
            c.setFont("Helvetica-Bold", 2)
            c.drawRightString(right_pad, top_pad - 0.4*cm, "91.6 HUID")
        
        c.save()