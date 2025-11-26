// Profit & Loss JavaScript functionality

document.addEventListener('DOMContentLoaded', function() {
    initializeProfitLoss();
});

function initializeProfitLoss() {
    // Add event listeners
    document.getElementById('addTransactionForm').addEventListener('submit', addTransaction);
    document.getElementById('exportProfitLoss').addEventListener('click', exportProfitLossPdf);
    document.getElementById('clearAllTransactions').addEventListener('click', clearAllTransactions);
    document.getElementById('openAddVendor').addEventListener('click', openAddVendorModal);
    document.getElementById('saveVendor').addEventListener('click', saveVendor);
    // Dynamic field behavior
    document.getElementById('transactionMode').addEventListener('change', updateDynamicFields);
    document.getElementById('transactionType').addEventListener('change', updateDynamicFields);
    document.getElementById('weight').addEventListener('input', maybeComputeValue);
    document.getElementById('rate').addEventListener('input', maybeComputeValue);
    // Vendors navigation
    document.getElementById('backToVendors').addEventListener('click', function() {
        document.getElementById('vendorsSection').style.display = '';
        document.getElementById('vendorDataSection').style.display = 'none';
        const hint = document.getElementById('vendorHint');
        if (hint) hint.style.display = '';
    });
    
    // Load data on page load
    Promise.all([loadVendors()]).then(() => updateDynamicFields());
}

async function loadData() {
    try {
        const currentVendor = document.getElementById('selectedVendorName').value;
        if (!currentVendor) {
            // No vendor selected; don't load data yet
            return;
        }
        const response = await MathajiUtils.apiCall(`/api/get_transactions?vendor=${encodeURIComponent(currentVendor)}`);
        
        displayTransactions(response.transactions);
        displayBalances(response.balances);
        
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

async function loadVendors() {
    try {
        const vendors = await MathajiUtils.apiCall('/api/vendors');
        // Render vendor buttons list
        const container = document.getElementById('vendorsContainer');
        if (container) {
            container.innerHTML = '';
            if (vendors.length === 0) {
                container.innerHTML = '<p class="text-muted">No vendors yet. Click "Add Vendor" to create one.</p>';
            } else {
                vendors.forEach(function(name) {
                    const btn = document.createElement('button');
                    btn.className = 'btn btn-outline-primary btn-lg';
                    btn.innerHTML = '<i class="fas fa-user me-2"></i>' + name;
                    btn.addEventListener('click', function() { selectVendor(name); });
                    container.appendChild(btn);
                });
            }
        }
    } catch (e) {
        console.error('Error loading vendors:', e);
    }
}

function openAddVendorModal() {
    document.getElementById('addVendorForm').reset();
    MathajiUtils.clearFormValidation('addVendorForm');
    const modal = new bootstrap.Modal(document.getElementById('addVendorModal'));
    modal.show();
}

async function saveVendor() {
    try {
        if (!MathajiUtils.validateForm('addVendorForm')) {
            MathajiUtils.showAlert('Please enter a vendor name.', 'warning');
            return;
        }
        const name = document.getElementById('newVendorName').value.trim();
        await MathajiUtils.apiCall('/api/add_vendor', {
            method: 'POST',
            body: JSON.stringify({ name })
        });
        const modal = bootstrap.Modal.getInstance(document.getElementById('addVendorModal'));
        modal.hide();
        await loadVendors();
        // Select newly added vendor
        selectVendor(name);
        MathajiUtils.showAlert('Vendor added successfully', 'success');
    } catch (e) {
        console.error('Error adding vendor:', e);
        MathajiUtils.showAlert('Error adding vendor', 'danger');
    }
}

async function selectVendor(name) {
    document.getElementById('selectedVendorName').value = name;
    document.getElementById('selectedVendorDisplay').value = name;
    document.getElementById('selectedVendorTitle').textContent = 'Transactions: ' + name;
    document.getElementById('vendorsSection').style.display = 'none';
    document.getElementById('vendorDataSection').style.display = '';
    const hint = document.getElementById('vendorHint');
    if (hint) hint.style.display = 'none';
    await loadData();
}

function updateDynamicFields() {
    const mode = document.getElementById('transactionMode').value;
    const type = document.getElementById('transactionType').value;
    const showWeight = true; // weight always shown
    const showRate = (type === 'Borrow');
    const showValue = true; // show value for both modes per request
    const showReturnRate = (mode === 'Gold' && type === 'Return');

    document.getElementById('fieldWeight').style.display = showWeight ? '' : 'none';
    document.getElementById('fieldRate').style.display = showRate ? '' : 'none';
    document.getElementById('fieldValue').style.display = showValue ? '' : 'none';
    document.getElementById('fieldReturnRate').style.display = showReturnRate ? '' : 'none';

    maybeComputeValue();
}

function maybeComputeValue() {
    const mode = document.getElementById('transactionMode').value;
    const type = document.getElementById('transactionType').value;
    const weight = parseFloat(document.getElementById('weight').value || '0');
    const rate = parseFloat(document.getElementById('rate').value || '0');
    const valueInput = document.getElementById('transactionValue');

    if (type === 'Borrow') {
        if (weight > 0 && rate > 0) {
            valueInput.value = (weight * rate).toFixed(2);
        }
    }
}

function displayTransactions(transactions) {
    const tbody = document.getElementById('transactionsTableBody');
    tbody.innerHTML = '';
    
    if (transactions.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = '<td colspan="7" class="text-center text-muted">No transactions found</td>';
        tbody.appendChild(row);
        return;
    }
    
    transactions.forEach(transaction => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${transaction[0]}</td>
            <td>${transaction[1] || ''}</td>
            <td>${transaction[2] || ''}</td>
            <td>${transaction[3] || ''}</td>
            <td>${transaction[4] || ''}</td>
            <td>${transaction[5] || ''}</td>
            <td>
                <button class="btn btn-sm btn-outline-warning me-1" onclick="editTransaction(${transaction[0]})">
                    <i class="fas fa-edit me-1"></i>Edit
                </button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteTransaction(${transaction[0]})">
                    <i class="fas fa-trash me-1"></i>Delete
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function displayBalances(balances) {
    const tbody = document.getElementById('balancesTableBody');
    tbody.innerHTML = '';
    
    if (Object.keys(balances).length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = '<td colspan="3" class="text-center text-muted">No vendor balances found</td>';
        tbody.appendChild(row);
        return;
    }
    
    Object.entries(balances).forEach(([vendor, balance]) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${vendor}</td>
            <td>${balance.gold_balance.toFixed(3)}</td>
            <td>₹${balance.cash_balance.toFixed(2)}</td>
        `;
        tbody.appendChild(row);
    });
}

async function addTransaction(event) {
    event.preventDefault();
    
    try {
        if (!MathajiUtils.validateForm('addTransactionForm')) {
            MathajiUtils.showAlert('Please fill in all required fields.', 'warning');
            return;
        }
        const mode = document.getElementById('transactionMode').value;
        const type = document.getElementById('transactionType').value;
        const weight = parseFloat(document.getElementById('weight').value || '0');
        const rate = parseFloat(document.getElementById('rate').value || '0');
        const returnRate = parseFloat(document.getElementById('returnRate').value || '0');
        const vendor = document.getElementById('selectedVendorName').value;
        const date = document.getElementById('transactionDate').value;

        // Determine stored numeric value
        // For Gold mode, store grams in value; For Cash mode, store ₹ in value
        let numericValue;
        if (mode === 'Gold') {
            numericValue = weight;
        } else {
            numericValue = parseFloat(document.getElementById('transactionValue').value || '0');
        }

        const notesParts = [];
        if (!isNaN(weight) && weight > 0) notesParts.push(`Weight: ${weight} g`);
        if (!isNaN(rate) && rate > 0) notesParts.push(`Rate on day: ₹${rate}/g`);
        if (!isNaN(numericValue) && numericValue > 0) notesParts.push(`Value: ₹${numericValue.toFixed(2)}`);
        if (mode === 'Gold' && type === 'Borrow' && weight > 0 && rate > 0) notesParts.push(`Calc: ₹${(weight * rate).toFixed(2)}`);
        if (mode === 'Gold' && type === 'Return' && returnRate > 0) notesParts.push(`Return rate that day: ₹${returnRate}/g`);

        const transactionData = {
            vendor_name: vendor,
            date: date,
            transaction_type: type,
            value: numericValue,
            mode: mode,
            notes: notesParts.join(' | ')
        };
        
        // Check if we're editing an existing transaction
        const form = document.getElementById('addTransactionForm');
        const editId = form.getAttribute('data-edit-id');
        
        if (editId) {
            // Update existing transaction
            await MathajiUtils.apiCall(`/api/update_transaction/${editId}`, {
                method: 'PUT',
                body: JSON.stringify(transactionData)
            });
        } else {
            // Add new transaction
            await MathajiUtils.apiCall('/api/add_transaction', {
                method: 'POST',
                body: JSON.stringify(transactionData)
            });
        }
        
        // Clear form and refresh data
        document.getElementById('addTransactionForm').reset();
        document.getElementById('transactionValue').value = '';
        updateDynamicFields();
        MathajiUtils.clearFormValidation('addTransactionForm');
        
        // Reset form state
        form.removeAttribute('data-edit-id');
        const submitBtn = form.querySelector('button[type="submit"]');
        submitBtn.innerHTML = '<i class="fas fa-plus me-1"></i>Add';
        
        loadData();
        const action = editId ? 'updated' : 'added';
        MathajiUtils.showAlert(`Transaction ${action} successfully`, 'success');
        
    } catch (error) {
        console.error('Error adding transaction:', error);
    }
}

async function clearAllTransactions() {
    if (!confirm('Are you sure you want to delete ALL transactions? This action cannot be undone!')) {
        return;
    }
    
    try {
        const originalText = MathajiUtils.showLoading(document.getElementById('clearAllTransactions'));
        
        await MathajiUtils.apiCall('/api/clear_all_transactions', {
            method: 'POST'
        });
        
        // Reload the data
        loadData();
        MathajiUtils.showAlert('All transactions have been cleared successfully', 'success');
        
    } catch (error) {
        console.error('Error clearing transactions:', error);
    } finally {
        MathajiUtils.hideLoading(document.getElementById('clearAllTransactions'), originalText);
    }
}

async function exportProfitLossPdf() {
    try {
        const originalText = MathajiUtils.showLoading(document.getElementById('exportProfitLoss'));
        
        const response = await fetch('/api/export_profit_loss_pdf');
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Export failed');
        }
        
        // Download the PDF
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ProfitLoss_Report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        
        MathajiUtils.showAlert('Profit & Loss report exported successfully', 'success');
        
    } catch (error) {
        console.error('Error exporting profit & loss:', error);
    } finally {
        MathajiUtils.hideLoading(document.getElementById('exportProfitLoss'), originalText);
    }
}

async function editTransaction(transactionId) {
    try {
        const response = await MathajiUtils.apiCall(`/api/get_transaction/${transactionId}`);
        
        // Ensure we are viewing the correct vendor
        await loadVendors();
        await selectVendor(response.vendor_name || '');
        // Populate the form with existing data
        document.getElementById('transactionDate').value = response.date || '';
        document.getElementById('transactionType').value = response.transaction_type || '';
        document.getElementById('transactionValue').value = response.value || '';
        document.getElementById('transactionMode').value = response.mode || '';
        updateDynamicFields();
        
        // Change form to edit mode
        const form = document.getElementById('addTransactionForm');
        form.setAttribute('data-edit-id', transactionId);
        
        // Change submit button text
        const submitBtn = form.querySelector('button[type="submit"]');
        submitBtn.innerHTML = '<i class="fas fa-save me-1"></i>Update';
        
        // Scroll to form
        form.scrollIntoView({ behavior: 'smooth' });
        
    } catch (error) {
        console.error('Error loading transaction for editing:', error);
    }
}

async function deleteTransaction(transactionId) {
    if (!confirm('Are you sure you want to delete this transaction? This action cannot be undone!')) {
        return;
    }
    
    try {
        await MathajiUtils.apiCall(`/api/delete_transaction/${transactionId}`, {
            method: 'DELETE'
        });
        
        // Reload the data
        loadData();
        MathajiUtils.showAlert('Transaction deleted successfully', 'success');
        
    } catch (error) {
        console.error('Error deleting transaction:', error);
    }
}