// Invoice JavaScript functionality

document.addEventListener('DOMContentLoaded', function() {
    initializeInvoice();
});

function initializeInvoice() {
    // Add event listeners
    document.getElementById('calculateAll').addEventListener('click', calculateAllItems);
    document.getElementById('saveInvoice').addEventListener('click', saveInvoice);
    document.getElementById('printInvoice').addEventListener('click', printInvoice);
    document.getElementById('clearInvoice').addEventListener('click', clearInvoice);
    document.getElementById('discount').addEventListener('input', calculateAllItems);
    
    // Add event listeners for percentage inputs
    document.querySelectorAll('.percentage-input').forEach(input => {
        input.addEventListener('input', function() {
            // Recalculate all rows when percentages change
            const tbody = document.querySelector('#itemsTable tbody');
            const rows = tbody.querySelectorAll('tr');
            rows.forEach(row => {
                const weightInput = row.querySelector('.weight-input');
                const rateInput = row.querySelector('.rate-input');
                if (weightInput && rateInput && weightInput.value && rateInput.value) {
                    calculateRowAmount(row);
                }
            });
            calculateAllItems();
        });
    });
    
    // Add event listeners for weight and rate inputs
    document.addEventListener('input', function(e) {
        if (e.target.classList.contains('weight-input') || e.target.classList.contains('rate-input')) {
            const row = e.target.closest('tr');
            if (row) {
                calculateRowAmount(row);
            }
        }
    });
    
    // Add event listeners for editable amount fields - allow manual override
    document.addEventListener('input', function(e) {
        if (e.target.classList.contains('editable-amount')) {
            // When user manually edits an amount, recalculate totals from all editable amounts
            if (e.target.id === 'subTotal' || e.target.id === 'taxableAmount' || 
                e.target.id === 'sgst' || e.target.id === 'cgst' || e.target.id === 'grandTotal') {
                recalculateTotalsFromEdits();
            }
        }
    });
    
    // Check if we're in edit mode
    const urlParams = new URLSearchParams(window.location.search);
    const editId = urlParams.get('edit');
    const billData = urlParams.get('data');
    
    if (editId && billData) {
        // Load bill data for editing
        loadBillForEditing(editId, JSON.parse(decodeURIComponent(billData)));
    } else {
        // Set default date to current date/time
        const now = new Date();
        const dateInput = document.getElementById('invoiceDate');
        dateInput.value = now.toISOString().slice(0, 16);
    }
    
    // Add more rows to table
    addTableRows(9); // Add 9 more rows to make 10 total
}

function addTableRows(count) {
    const tbody = document.querySelector('#itemsTable tbody');
    const currentRows = tbody.children.length;
    
    for (let i = 0; i < count; i++) {
        const row = document.createElement('tr');
        const rowNum = currentRows + i + 1;
        
        row.innerHTML = `
            <td>${rowNum}</td>
            <td><input type="text" class="form-control form-control-sm" placeholder="Item description"></td>
            <td><input type="number" class="form-control form-control-sm weight-input" step="0.001" placeholder="0.000"></td>
            <td><input type="number" class="form-control form-control-sm wastage-input" step="0.001" placeholder="0.000"></td>
            <td><input type="number" class="form-control form-control-sm rate-input" step="0.01" placeholder="0.00"></td>
            <td><input type="number" class="form-control form-control-sm making-charges-input" step="0.01" placeholder="0.00"></td>
            <td><input type="number" class="form-control form-control-sm amount-input editable-amount" step="0.01" placeholder="0.00"></td>
        `;
        
        tbody.appendChild(row);
    }
}

function calculateRowAmount(row) {
    const weightInput = row.querySelector('.weight-input');
    const rateInput = row.querySelector('.rate-input');
    const wastageInput = row.querySelector('.wastage-input');
    const makingChargesInput = row.querySelector('.making-charges-input');
    const amountInput = row.querySelector('.amount-input');
    
    if (!weightInput || !rateInput) return;
    
    const weight = parseFloat(weightInput.value) || 0;
    const rate = parseFloat(rateInput.value) || 0;
    
    if (weight > 0 && rate > 0) {
        // Get percentages from input fields
        const wastagePct = (parseFloat(document.getElementById('wastagePct').value) || 10) / 100;
        const makingChargesPct = (parseFloat(document.getElementById('makingChargesPct').value) || 6) / 100;
        
        const wastage = weight * wastagePct;
        const goldValue = (weight + wastage) * rate;
        const makingCharges = goldValue * makingChargesPct;
        const amount = goldValue + makingCharges;
        
        if (wastageInput) wastageInput.value = wastage.toFixed(3);
        if (makingChargesInput) makingChargesInput.value = makingCharges.toFixed(2);
        // Only auto-calculate amount if it's empty or hasn't been manually edited
        // We'll track if user has manually edited it
        if (amountInput && (!amountInput.dataset.manualEdit || amountInput.dataset.manualEdit === 'false')) {
            amountInput.value = amount.toFixed(2);
            amountInput.dataset.manualEdit = 'false';
        }
    } else {
        if (wastageInput) wastageInput.value = '';
        if (makingChargesInput) makingChargesInput.value = '';
        // Don't clear amount if manually edited
        if (amountInput && (!amountInput.dataset.manualEdit || amountInput.dataset.manualEdit === 'false')) {
            amountInput.value = '';
        }
    }
}

async function calculateAllItems() {
    const tbody = document.querySelector('#itemsTable tbody');
    const rows = tbody.querySelectorAll('tr');
    
    let totalAmount = 0;
    let totalWeight = 0;
    
    // Calculate each row
    rows.forEach(row => {
        calculateRowAmount(row);
        
        const amountInput = row.querySelector('.amount-input');
        const weightInput = row.querySelector('.weight-input');
        
        if (amountInput && amountInput.value) {
            totalAmount += parseFloat(amountInput.value) || 0;
        }
        if (weightInput && weightInput.value) {
            totalWeight += parseFloat(weightInput.value) || 0;
        }
    });
    
    // Get discount
    const discount = parseFloat(document.getElementById('discount').value) || 0;
    
    // Get percentages from input fields
    const sgstPct = (parseFloat(document.getElementById('sgstPct').value) || 1.5) / 100;
    const cgstPct = (parseFloat(document.getElementById('cgstPct').value) || 1.5) / 100;
    
    // Get sub total - use manual edit if exists, otherwise calculate
    const subTotalInput = document.getElementById('subTotal');
    let subTotal;
    if (subTotalInput.dataset.manualEdit === 'true' && subTotalInput.value) {
        subTotal = parseFloat(subTotalInput.value) || 0;
    } else {
        subTotal = totalAmount;
        subTotalInput.value = subTotal.toFixed(2);
        subTotalInput.dataset.manualEdit = 'false';
    }
    
    const netAmount = subTotal - discount;
    
    // Get taxable amount - use manual edit if exists, otherwise calculate
    const taxableAmountInput = document.getElementById('taxableAmount');
    let taxableAmount;
    if (taxableAmountInput.dataset.manualEdit === 'true' && taxableAmountInput.value) {
        taxableAmount = parseFloat(taxableAmountInput.value) || 0;
    } else {
        taxableAmount = netAmount / 1.03;
        taxableAmountInput.value = taxableAmount.toFixed(2);
        taxableAmountInput.dataset.manualEdit = 'false';
    }
    
    // Calculate taxes using editable percentages
    const sgstInput = document.getElementById('sgst');
    const cgstInput = document.getElementById('cgst');
    let sgst, cgst;
    
    if (sgstInput.dataset.manualEdit === 'true' && sgstInput.value) {
        sgst = parseFloat(sgstInput.value) || 0;
    } else {
        sgst = taxableAmount * sgstPct;
        sgstInput.value = sgst.toFixed(2);
        sgstInput.dataset.manualEdit = 'false';
    }
    
    if (cgstInput.dataset.manualEdit === 'true' && cgstInput.value) {
        cgst = parseFloat(cgstInput.value) || 0;
    } else {
        cgst = taxableAmount * cgstPct;
        cgstInput.value = cgst.toFixed(2);
        cgstInput.dataset.manualEdit = 'false';
    }
    
    // Calculate grand total
    const grandTotalInput = document.getElementById('grandTotal');
    let grandTotal;
    if (grandTotalInput.dataset.manualEdit === 'true' && grandTotalInput.value) {
        grandTotal = parseFloat(grandTotalInput.value) || 0;
    } else {
        grandTotal = taxableAmount + sgst + cgst;
        grandTotalInput.value = grandTotal.toFixed(2);
        grandTotalInput.dataset.manualEdit = 'false';
    }
}

function recalculateTotalsFromEdits() {
    // When user manually edits totals, recalculate dependent fields
    const subTotal = parseFloat(document.getElementById('subTotal').value) || 0;
    const discount = parseFloat(document.getElementById('discount').value) || 0;
    const taxableAmountInput = document.getElementById('taxableAmount');
    const sgstInput = document.getElementById('sgst');
    const cgstInput = document.getElementById('cgst');
    const grandTotalInput = document.getElementById('grandTotal');
    
    const sgstPct = (parseFloat(document.getElementById('sgstPct').value) || 1.5) / 100;
    const cgstPct = (parseFloat(document.getElementById('cgstPct').value) || 1.5) / 100;
    
    const netAmount = subTotal - discount;
    
    // If taxable amount is manually edited, use it; otherwise calculate
    let taxableAmount;
    if (taxableAmountInput.dataset.manualEdit === 'true' && taxableAmountInput.value) {
        taxableAmount = parseFloat(taxableAmountInput.value) || 0;
    } else {
        taxableAmount = netAmount / 1.03;
        taxableAmountInput.value = taxableAmount.toFixed(2);
    }
    
    // Recalculate taxes if not manually edited
    if (sgstInput.dataset.manualEdit !== 'true') {
        const sgst = taxableAmount * sgstPct;
        sgstInput.value = sgst.toFixed(2);
    }
    
    if (cgstInput.dataset.manualEdit !== 'true') {
        const cgst = taxableAmount * cgstPct;
        cgstInput.value = cgst.toFixed(2);
    }
    
    // Recalculate grand total if not manually edited
    if (grandTotalInput.dataset.manualEdit !== 'true') {
        const sgst = parseFloat(sgstInput.value) || 0;
        const cgst = parseFloat(cgstInput.value) || 0;
        const grandTotal = taxableAmount + sgst + cgst;
        grandTotalInput.value = grandTotal.toFixed(2);
    }
}

// Track manual edits
document.addEventListener('DOMContentLoaded', function() {
    // Mark fields as manually edited when user types
    setTimeout(() => {
        document.querySelectorAll('.editable-amount').forEach(input => {
            input.addEventListener('focus', function() {
                this.dataset.manualEdit = 'false'; // Reset on focus
            });
            input.addEventListener('input', function() {
                if (this.value && this.value !== this.defaultValue) {
                    this.dataset.manualEdit = 'true';
                }
            });
        });
    }, 100);
});

async function saveInvoice() {
    try {
        // Gather form data
        const customerName = document.getElementById('customerName').value.trim() || 'Walk-in Customer';
        const address = document.getElementById('customerAddress').value.trim();
        const contact = document.getElementById('customerContact').value.trim();
        const discount = parseFloat(document.getElementById('discount').value) || 0;
        const customDate = document.getElementById('invoiceDate').value;
        const customBillNo = document.getElementById('billNo').value.trim();
        
        // Gather percentages
        const percentages = {
            wastage: parseFloat(document.getElementById('wastagePct').value) || 10,
            making_charges: parseFloat(document.getElementById('makingChargesPct').value) || 6,
            sgst: parseFloat(document.getElementById('sgstPct').value) || 1.5,
            cgst: parseFloat(document.getElementById('cgstPct').value) || 1.5
        };
        
        // Gather totals (may be manually edited)
        const totals = {
            sub_total: parseFloat(document.getElementById('subTotal').value) || 0,
            taxable_amt: parseFloat(document.getElementById('taxableAmount').value) || 0,
            sgst: parseFloat(document.getElementById('sgst').value) || 0,
            cgst: parseFloat(document.getElementById('cgst').value) || 0,
            grand_total: parseFloat(document.getElementById('grandTotal').value) || 0
        };
        
        // Gather items
        const items = gatherItemsFromTable();
        if (items.length === 0) {
            MathajiUtils.showAlert('Please add at least one valid item.', 'warning');
            return;
        }
        
        // Check if we're in edit mode
        const urlParams = new URLSearchParams(window.location.search);
        const editId = urlParams.get('edit');
        
        let response;
        if (editId) {
            // Update existing bill
            response = await MathajiUtils.apiCall(`/api/update_bill/${editId}`, {
                method: 'PUT',
                body: JSON.stringify({
                    customer_name: customerName,
                    address: address,
                    contact: contact,
                    items: items,
                    discount: discount,
                    custom_date: customDate,
                    custom_bill_no: customBillNo,
                    percentages: percentages,
                    totals: totals
                })
            });
        } else {
            // Save new invoice
            response = await MathajiUtils.apiCall('/api/save_invoice', {
                method: 'POST',
                body: JSON.stringify({
                    customer_name: customerName,
                    address: address,
                    contact: contact,
                    items: items,
                    discount: discount,
                    custom_date: customDate,
                    custom_bill_no: customBillNo,
                    percentages: percentages,
                    totals: totals
                })
            });
        }
        
        // Update bill number if it was auto-generated
        if (!customBillNo) {
            document.getElementById('billNo').value = response.bill_no;
        }
        document.getElementById('saveInvoice').disabled = true;
        
        const action = editId ? 'updated' : 'saved';
        MathajiUtils.showAlert(`Invoice ${action} successfully with Bill No: ${response.bill_no}`, 'success');
        
    } catch (error) {
        console.error('Error saving invoice:', error);
    }
}

function gatherItemsFromTable() {
    const tbody = document.querySelector('#itemsTable tbody');
    const rows = tbody.querySelectorAll('tr');
    const items = [];
    
    rows.forEach((row, index) => {
        const descInput = row.querySelector('td:nth-child(2) input');
        const weightInput = row.querySelector('.weight-input');
        const wastageInput = row.querySelector('.wastage-input');
        const rateInput = row.querySelector('.rate-input');
        const makingChargesInput = row.querySelector('.making-charges-input');
        const amountInput = row.querySelector('.amount-input');
        
        // Check if row has valid data
        if ((descInput && descInput.value) || (amountInput && amountInput.value)) {
            try {
                const description = descInput ? descInput.value : '';
                const weight = parseFloat(weightInput ? weightInput.value : 0) || 0;
                const wastage = parseFloat(wastageInput ? wastageInput.value : 0) || 0;
                const rate = parseFloat(rateInput ? rateInput.value : 0) || 0;
                const makingCharges = parseFloat(makingChargesInput ? makingChargesInput.value : 0) || 0;
                const amount = parseFloat(amountInput ? amountInput.value : 0) || 0;
                
                items.push({
                    description: description,
                    weight: weight,
                    wastage: wastage,
                    rate: rate,
                    making_charges: makingCharges,
                    amount: amount
                });
            } catch (error) {
                console.error('Error processing row:', error);
            }
        }
    });
    
    return items;
}

async function printInvoice() {
    try {
        const customerName = document.getElementById('customerName').value.trim();
        const billNo = document.getElementById('billNo').value.trim();
        
        if (!customerName || !billNo) {
            MathajiUtils.showAlert('Customer name and Bill No are required before printing.', 'warning');
            return;
        }
        
        const grandTotal = parseFloat(document.getElementById('grandTotal').value) || 0;
        const discount = parseFloat(document.getElementById('discount').value) || 0;
        
        if (grandTotal === 0) {
            MathajiUtils.showAlert('Please calculate the invoice first.', 'warning');
            return;
        }
        
        // Gather items
        const items = gatherItemsFromTable();
        
        // Gather percentages
        const percentages = {
            wastage: parseFloat(document.getElementById('wastagePct').value) || 10,
            making_charges: parseFloat(document.getElementById('makingChargesPct').value) || 6,
            sgst: parseFloat(document.getElementById('sgstPct').value) || 1.5,
            cgst: parseFloat(document.getElementById('cgstPct').value) || 1.5
        };
        
        // Prepare bill data
        const billData = {
            customer_name: customerName,
            address: document.getElementById('customerAddress').value.trim(),
            contact: document.getElementById('customerContact').value.trim(),
            date: document.getElementById('invoiceDate').value,
            bill_no: billNo,
            items: items,
            percentages: percentages,
            totals: {
                sub_total: document.getElementById('subTotal').value,
                discount: discount,
                taxable_amt: document.getElementById('taxableAmount').value,
                sgst: document.getElementById('sgst').value,
                cgst: document.getElementById('cgst').value,
                grand_total: grandTotal
            },
            payment_modes: {
                cash: document.getElementById('cashPayment').value,
                upi: document.getElementById('upiPayment').value,
                cheque: document.getElementById('chequePayment').value
            }
        };
        
        // Generate PDF
        const response = await MathajiUtils.apiCall('/api/generate_invoice_pdf', {
            method: 'POST',
            body: JSON.stringify(billData)
        });
        
        // Show PDF in modal
        MathajiUtils.showPdfInModal(response.pdf_data, response.filename);
        
    } catch (error) {
        console.error('Error generating PDF:', error);
    }
}

function clearInvoice() {
    if (confirm('Are you sure you want to clear all fields?')) {
        // Clear form fields
        document.getElementById('customerName').value = '';
        document.getElementById('customerAddress').value = '';
        document.getElementById('customerContact').value = '';
        document.getElementById('billNo').value = '';
        
        // Reset date to current date/time
        const now = new Date();
        document.getElementById('invoiceDate').value = now.toISOString().slice(0, 16);
        
        // Clear table
        const tbody = document.querySelector('#itemsTable tbody');
        tbody.innerHTML = '';
        addTableRows(10); // Reset to 10 rows
        
        // Reset percentages to defaults
        document.getElementById('wastagePct').value = '10';
        document.getElementById('makingChargesPct').value = '6';
        document.getElementById('sgstPct').value = '1.5';
        document.getElementById('cgstPct').value = '1.5';
        
        // Clear totals
        document.getElementById('subTotal').value = '';
        document.getElementById('discount').value = '0';
        document.getElementById('taxableAmount').value = '';
        document.getElementById('sgst').value = '';
        document.getElementById('cgst').value = '';
        document.getElementById('grandTotal').value = '';
        
        // Reset manual edit flags
        document.querySelectorAll('.editable-amount').forEach(input => {
            input.dataset.manualEdit = 'false';
        });
        
        // Clear payments
        document.getElementById('cashPayment').value = '';
        document.getElementById('upiPayment').value = '';
        document.getElementById('chequePayment').value = '';
        
        // Re-enable save button
        document.getElementById('saveInvoice').disabled = false;
        
        MathajiUtils.showAlert('Invoice cleared', 'info');
    }
}

function loadBillForEditing(billId, billData) {
    // Populate form fields
    document.getElementById('customerName').value = billData.customer_name || '';
    document.getElementById('customerAddress').value = billData.address || '';
    document.getElementById('customerContact').value = billData.contact || '';
    document.getElementById('billNo').value = billData.bill_no || '';
    
    // Set date
    if (billData.date) {
        try {
            const date = new Date(billData.date);
            document.getElementById('invoiceDate').value = date.toISOString().slice(0, 16);
        } catch (e) {
            console.error('Error parsing date:', e);
        }
    }
    
    // Set discount
    if (billData.totals && billData.totals.discount) {
        document.getElementById('discount').value = billData.totals.discount;
    }
    
    // Clear existing table rows
    const tbody = document.querySelector('#itemsTable tbody');
    tbody.innerHTML = '';
    
    // Load percentages if available
    if (billData.percentages) {
        document.getElementById('wastagePct').value = billData.percentages.wastage || 10;
        document.getElementById('makingChargesPct').value = billData.percentages.making_charges || 6;
        document.getElementById('sgstPct').value = billData.percentages.sgst || 1.5;
        document.getElementById('cgstPct').value = billData.percentages.cgst || 1.5;
    }
    
    // Add items to table
    if (billData.items && billData.items.length > 0) {
        billData.items.forEach((item, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${index + 1}</td>
                <td><input type="text" class="form-control form-control-sm" value="${item.description || ''}" placeholder="Item description"></td>
                <td><input type="number" class="form-control form-control-sm weight-input" step="0.001" value="${item.weight || ''}" placeholder="0.000"></td>
                <td><input type="number" class="form-control form-control-sm wastage-input" step="0.001" value="${item.wastage || ''}" placeholder="0.000"></td>
                <td><input type="number" class="form-control form-control-sm rate-input" step="0.01" value="${item.rate || ''}" placeholder="0.00"></td>
                <td><input type="number" class="form-control form-control-sm making-charges-input" step="0.01" value="${item.making_charges || ''}" placeholder="0.00"></td>
                <td><input type="number" class="form-control form-control-sm amount-input editable-amount" step="0.01" value="${item.amount || ''}" placeholder="0.00"></td>
            `;
            tbody.appendChild(row);
        });
        
        // Add empty rows to fill up to 10 total
        const remainingRows = 10 - billData.items.length;
        if (remainingRows > 0) {
            addTableRows(remainingRows);
        }
    } else {
        addTableRows(10);
    }
    
    // Set totals
    if (billData.totals) {
        document.getElementById('subTotal').value = billData.totals.sub_total || '';
        document.getElementById('taxableAmount').value = billData.totals.taxable_amt || '';
        document.getElementById('sgst').value = billData.totals.sgst || '';
        document.getElementById('cgst').value = billData.totals.cgst || '';
        document.getElementById('grandTotal').value = billData.totals.grand_total || '';
    }
    
    // Update page title to indicate edit mode
    document.title = `Edit Invoice - ${billData.bill_no} - Mathaji Jewellers`;
    
    // Change save button text
    document.getElementById('saveInvoice').innerHTML = '<i class="fas fa-save me-1"></i>Update Bill';
}