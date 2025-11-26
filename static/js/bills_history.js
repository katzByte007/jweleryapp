// Bills History JavaScript functionality

document.addEventListener('DOMContentLoaded', function() {
    initializeBillsHistory();
});

function initializeBillsHistory() {
    // Add event listeners
    document.getElementById('refreshBills').addEventListener('click', loadBills);
    document.getElementById('exportBills').addEventListener('click', exportBillsPdf);
    document.getElementById('clearAllBills').addEventListener('click', clearAllBills);
    
    // Load bills on page load
    loadBills();
}

async function loadBills() {
    try {
        const response = await MathajiUtils.apiCall('/api/get_bills');
        
        displayBills(response.bills, response.total_grand);
        
    } catch (error) {
        console.error('Error loading bills:', error);
    }
}

function displayBills(bills, totalGrand) {
    const tbody = document.getElementById('billsTableBody');
    tbody.innerHTML = '';
    
    if (bills.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = '<td colspan="9" class="text-center text-muted">No bills found</td>';
        tbody.appendChild(row);
        return;
    }
    
    bills.forEach(bill => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${bill.id}</td>
            <td>${bill.customer_name}</td>
            <td>${bill.date}</td>
            <td>${bill.bill_number}</td>
            <td>₹${bill.sub_total.toFixed(2)}</td>
            <td>${bill.sgst.toFixed(2)}</td>
            <td>${bill.cgst.toFixed(2)}</td>
            <td>₹${bill.grand_total}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary me-1" onclick="viewBill(${bill.id})">
                    <i class="fas fa-eye me-1"></i>View
                </button>
                <button class="btn btn-sm btn-outline-warning me-1" onclick="editBill(${bill.id})">
                    <i class="fas fa-edit me-1"></i>Edit
                </button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteBill(${bill.id})">
                    <i class="fas fa-trash me-1"></i>Delete
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    // Update total row
    const totalRow = document.getElementById('totalRow');
    const totalAmount = document.getElementById('totalAmount');
    totalAmount.textContent = `₹${totalGrand}`;
    totalRow.style.display = '';
}

async function viewBill(billId) {
    try {
        const response = await MathajiUtils.apiCall(`/api/get_bill/${billId}`);
        
        displayBillDetails(response);
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('billDetailsModal'));
        modal.show();
        
    } catch (error) {
        console.error('Error loading bill details:', error);
    }
}

function displayBillDetails(billData) {
    const content = document.getElementById('billDetailsContent');
    
    let html = `
        <div class="row">
            <div class="col-md-6">
                <h6><strong>Customer Information</strong></h6>
                <p><strong>Name:</strong> ${billData.customer_name || 'N/A'}</p>
                <p><strong>Contact:</strong> ${billData.contact || 'N/A'}</p>
                <p><strong>Address:</strong> ${billData.address || 'N/A'}</p>
            </div>
            <div class="col-md-6">
                <h6><strong>Invoice Information</strong></h6>
                <p><strong>Date:</strong> ${billData.date || 'N/A'}</p>
                <p><strong>Bill No:</strong> ${billData.bill_no || 'N/A'}</p>
            </div>
        </div>
        
        <hr>
        
        <h6><strong>Items</strong></h6>
        <div class="table-responsive">
            <table class="table table-sm table-bordered">
                <thead class="table-light">
                    <tr>
                        <th>Sl No.</th>
                        <th>Description</th>
                        <th>Weight (g)</th>
                        <th>W/A</th>
                        <th>Rate (₹/g)</th>
                        <th>M/C</th>
                        <th>Amount (₹)</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    if (billData.items && billData.items.length > 0) {
        billData.items.forEach((item, index) => {
            html += `
                <tr>
                    <td>${index + 1}</td>
                    <td>${item.description || ''}</td>
                    <td>${item.weight || 0}</td>
                    <td>${item.wastage || 0}</td>
                    <td>${item.rate || 0}</td>
                    <td>${item.making_charges || 0}</td>
                    <td>${item.amount || 0}</td>
                </tr>
            `;
        });
    } else {
        html += '<tr><td colspan="7" class="text-center text-muted">No items found</td></tr>';
    }
    
    html += `
                </tbody>
            </table>
        </div>
        
        <hr>
        
        <div class="row">
            <div class="col-md-6">
                <h6><strong>Totals</strong></h6>
                <p><strong>Sub Total:</strong> ₹${billData.totals?.sub_total || '0.00'}</p>
                <p><strong>Discount:</strong> ₹${billData.totals?.discount || '0.00'}</p>
                <p><strong>Taxable Amount:</strong> ₹${billData.totals?.taxable_amt || '0.00'}</p>
                <p><strong>SGST (1.5%):</strong> ₹${billData.totals?.sgst || '0.00'}</p>
                <p><strong>CGST (1.5%):</strong> ₹${billData.totals?.cgst || '0.00'}</p>
                <p><strong>Grand Total:</strong> ₹${billData.totals?.grand_total || '0.00'}</p>
            </div>
        </div>
    `;
    
    content.innerHTML = html;
}

async function clearAllBills() {
    if (!confirm('Are you sure you want to delete ALL bills? This action cannot be undone!')) {
        return;
    }
    
    try {
        await MathajiUtils.apiCall('/api/clear_all_bills', {
            method: 'POST'
        });
        
        // Reload the bills table
        loadBills();
        MathajiUtils.showAlert('All bills have been cleared successfully', 'success');
        
    } catch (error) {
        console.error('Error clearing bills:', error);
    }
}

async function exportBillsPdf() {
    try {
        const response = await fetch('/api/export_bills_pdf');
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Export failed');
        }
        
        // Download the PDF
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Bills_Report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        
        MathajiUtils.showAlert('Bills report exported successfully', 'success');
        
    } catch (error) {
        console.error('Error exporting bills:', error);
    }
}

async function editBill(billId) {
    try {
        const response = await MathajiUtils.apiCall(`/api/get_bill/${billId}`);
        
        // Redirect to invoice page with bill data for editing
        const billData = encodeURIComponent(JSON.stringify(response));
        window.location.href = `/invoice?edit=${billId}&data=${billData}`;
        
    } catch (error) {
        console.error('Error loading bill for editing:', error);
    }
}

async function deleteBill(billId) {
    if (!confirm('Are you sure you want to delete this bill? This action cannot be undone!')) {
        return;
    }
    
    try {
        await MathajiUtils.apiCall(`/api/delete_bill/${billId}`, {
            method: 'DELETE'
        });
        
        // Reload the bills table
        loadBills();
        MathajiUtils.showAlert('Bill deleted successfully', 'success');
        
    } catch (error) {
        console.error('Error deleting bill:', error);
    }
}