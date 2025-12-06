// Stock Management JavaScript functionality

let currentItemName = null;

document.addEventListener('DOMContentLoaded', function() {
    initializeStockManagement();
});

function initializeStockManagement() {
    // Add event listeners
    document.getElementById('addStockBtn').addEventListener('click', handleAddStockClick);
    document.getElementById('refreshStock').addEventListener('click', loadItemNames);
    document.getElementById('exportStock').addEventListener('click', exportStockPdf);
    document.getElementById('saveStock').addEventListener('click', saveStock);
    document.getElementById('saveItemName').addEventListener('click', saveItemName);
    document.getElementById('clearAllStock').addEventListener('click', clearAllStock);
    document.getElementById('backToItemsBtn').addEventListener('click', showItemNamesView);
    document.getElementById('itemImage').addEventListener('change', handleImagePreview);
    
    // Load item names on page load
    loadItemNames();
}

function handleAddStockClick() {
    // If we're viewing stock details for an item, show add stock modal for that item
    if (currentItemName) {
        showAddStockModal();
    } else {
        // Otherwise, show add item name modal
        showAddItemNameModal();
    }
}

async function loadItemNames() {
    const refreshBtn = document.getElementById('refreshStock');
    let originalText = null;
    
    try {
        if (refreshBtn) {
            originalText = MathajiUtils.showLoading(refreshBtn);
        }
        
        const itemNames = await MathajiUtils.apiCall('/api/get_item_names');
        
        displayItemNames(itemNames);
        
    } catch (error) {
        console.error('Error loading item names:', error);
        MathajiUtils.showAlert('Error loading item names', 'danger');
    } finally {
        if (refreshBtn && originalText !== null) {
            MathajiUtils.hideLoading(refreshBtn, originalText);
        }
    }
}

function displayItemNames(itemNames) {
    const container = document.getElementById('itemNamesContainer');
    container.innerHTML = '';
    
    if (itemNames.length === 0) {
        container.innerHTML = '<p class="text-muted">No items added yet. Click "Add Stock" to add your first item name.</p>';
        return;
    }
    
    itemNames.forEach(itemName => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-outline-primary btn-lg';
        btn.innerHTML = `<i class="fas fa-box me-2"></i>${itemName}`;
        btn.addEventListener('click', () => showStockDetailsForItem(itemName));
        container.appendChild(btn);
    });
}

function showItemNamesView() {
    document.getElementById('itemNamesSection').style.display = 'block';
    document.getElementById('stockDetailsSection').style.display = 'none';
    currentItemName = null;
    document.getElementById('addStockBtnText').textContent = 'Add Item Name';
    loadItemNames();
}

async function showStockDetailsForItem(itemName) {
    currentItemName = itemName;
    
    // Hide item names section, show stock details section
    document.getElementById('itemNamesSection').style.display = 'none';
    document.getElementById('stockDetailsSection').style.display = 'block';
    document.getElementById('selectedItemName').textContent = `Stock Details: ${itemName}`;
    document.getElementById('addStockBtnText').textContent = 'Add Stock';
    
    // Add "Add Stock" button for this item
    const stockDetailsSection = document.getElementById('stockDetailsSection');
    let addStockBtn = document.querySelector('#stockDetailsSection .btn-primary');
    if (!addStockBtn) {
        addStockBtn = document.createElement('button');
        addStockBtn.className = 'btn btn-primary btn-sm';
        addStockBtn.innerHTML = '<i class="fas fa-plus me-1"></i>Add Stock';
        addStockBtn.addEventListener('click', showAddStockModal);
        const headerDiv = document.querySelector('#stockDetailsSection .d-flex');
        if (headerDiv) {
            headerDiv.insertBefore(addStockBtn, headerDiv.firstChild);
        }
    }
    
    // Load stock details for this item
    await loadStockDetailsForItem(itemName);
}

async function loadStockDetailsForItem(itemName) {
    try {
        const stocks = await MathajiUtils.apiCall(`/api/get_stocks_by_item/${encodeURIComponent(itemName)}`);
        displayStockDetails(stocks);
    } catch (error) {
        console.error('Error loading stock details:', error);
        MathajiUtils.showAlert('Error loading stock details', 'danger');
    }
}

function displayStockDetails(stocks) {
    const tbody = document.getElementById('stockTableBody');
    tbody.innerHTML = '';
    
    if (stocks.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="12" class="text-center text-muted">No stock records found for this item. Click "Add Stock" to add stock details.</td>`;
        tbody.appendChild(row);
        return;
    }
    
    stocks.forEach(stock => {
        const row = document.createElement('tr');
        const imageCell = stock.image_path 
            ? `<img src="/${stock.image_path}" alt="Stock Image" style="max-width: 50px; max-height: 50px; border-radius: 4px;" onerror="this.style.display='none'">`
            : '<span class="text-muted">No image</span>';
        
        const remainingWeight = parseFloat(stock.remaining_weight || stock.weight || 0);
        const maxWeight = parseFloat(stock.weight || 0);
        const soldWeight = maxWeight - remainingWeight;
        
        row.innerHTML = `
            <td>${stock.id}</td>
            <td>${stock.item_type || ''}</td>
            <td><strong>${maxWeight.toFixed(3)}</strong></td>
            <td>
                <div class="d-flex flex-column gap-1" style="min-width: 200px;">
                    <div class="d-flex align-items-center gap-1">
                        <small class="text-muted" style="min-width: 60px;">Remaining:</small>
                        <input type="number" 
                               class="form-control form-control-sm" 
                               id="remaining_weight_input_${stock.id}" 
                               value="${remainingWeight.toFixed(3)}" 
                               step="0.001" 
                               min="0" 
                               max="${maxWeight}"
                               style="width: 90px; text-align: center;"
                               onchange="updateRemainingWeightFromInput(${stock.id})"
                               onkeypress="if(event.key === 'Enter') updateRemainingWeightFromInput(${stock.id})">
                        <small class="text-muted">g</small>
                    </div>
                    <div class="d-flex align-items-center gap-1">
                        <small class="text-muted" style="min-width: 60px;">Deduct:</small>
                        <input type="number" 
                               class="form-control form-control-sm" 
                               id="sold_weight_input_${stock.id}" 
                               value="" 
                               step="0.001" 
                               min="0" 
                               max="${remainingWeight}"
                               style="width: 90px; text-align: center; background-color: #fff3cd;"
                               placeholder="0.000"
                               onkeypress="if(event.key === 'Enter') deductSoldWeight(${stock.id})">
                        <small class="text-muted">g</small>
                        <button class="btn btn-sm btn-primary" onclick="deductSoldWeight(${stock.id})" title="Deduct this weight from stock">
                            <i class="fas fa-minus"></i> Deduct
                        </button>
                    </div>
                    <div class="d-flex align-items-center gap-1">
                        <small class="text-muted" style="font-size: 0.75rem;">
                            <i class="fas fa-info-circle"></i> Total sold: <strong>${soldWeight.toFixed(3)}g</strong>
                        </small>
                    </div>
                </div>
            </td>
            <td>${stock.purity || ''}</td>
            <td>${stock.quantity || ''}</td>
            <td>₹${parseFloat(stock.purchase_price || 0).toFixed(2)}</td>
            <td>${stock.vendor_name || ''}</td>
            <td>${imageCell}</td>
            <td>${stock.created_at || ''}</td>
            <td>
                <button class="btn btn-sm btn-outline-warning me-1" onclick="editStock(${stock.id})">
                    <i class="fas fa-edit me-1"></i>Edit
                </button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteStock(${stock.id})">
                    <i class="fas fa-trash me-1"></i>Delete
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function showAddItemNameModal() {
    // Clear form
    document.getElementById('addItemNameForm').reset();
    MathajiUtils.clearFormValidation('addItemNameForm');
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('addItemNameModal'));
    modal.show();
}

async function saveItemName() {
    const saveBtn = document.getElementById('saveItemName');
    let originalText = null;
    
    try {
        if (!MathajiUtils.validateForm('addItemNameForm')) {
            MathajiUtils.showAlert('Please enter an item name.', 'warning');
            return;
        }
        
        if (saveBtn) {
            originalText = MathajiUtils.showLoading(saveBtn);
        }
        
        const itemName = document.getElementById('newItemName').value.trim();
        if (!itemName) {
            MathajiUtils.showAlert('Please enter an item name.', 'warning');
            if (saveBtn && originalText !== null) {
                MathajiUtils.hideLoading(saveBtn, originalText);
            }
            return;
        }
        
        // Create a minimal stock entry just to add the item name
        // This allows the item name to appear in the list
        const stockData = {
            item_name: itemName,
            item_type: '',
            weight: 0,
            purity: '',
            quantity: 0,
            purchase_price: 0,
            vendor_name: ''
        };
        
        await MathajiUtils.apiCall('/api/add_stock', {
            method: 'POST',
            body: JSON.stringify(stockData)
        });
        
        // Close modal and refresh item names
        const modalElement = document.getElementById('addItemNameModal');
        if (modalElement) {
            const modal = bootstrap.Modal.getInstance(modalElement);
            if (modal) {
                modal.hide();
            }
        }
        
        // Automatically show stock details for the new item
        await loadItemNames();
        await showStockDetailsForItem(itemName);
        
        // Automatically open the add stock modal
        setTimeout(() => {
            showAddStockModal();
        }, 500);
        
        MathajiUtils.showAlert('Item name added successfully. Now add stock details.', 'success');
        
    } catch (error) {
        console.error('Error saving item name:', error);
        const errorMessage = error.message || 'Unknown error occurred';
        MathajiUtils.showAlert(`Error saving item name: ${errorMessage}`, 'danger');
    } finally {
        if (saveBtn && originalText !== null) {
            MathajiUtils.hideLoading(saveBtn, originalText);
        }
    }
}

function showAddStockModal() {
    // If we're viewing an item's details, use that item name
    const itemName = currentItemName || document.getElementById('itemName').value;
    
    if (!itemName) {
        MathajiUtils.showAlert('Please select an item first or add a new item name.', 'warning');
        showAddItemNameModal();
        return;
    }
    
    // Clear form
    document.getElementById('addStockForm').reset();
    document.getElementById('itemImagePath').value = '';
    document.getElementById('imagePreview').style.display = 'none';
    MathajiUtils.clearFormValidation('addStockForm');
    
    // Set item name
    document.getElementById('itemName').value = itemName;
    document.getElementById('stockItemName').value = itemName;
    document.querySelector('#addStockModal .modal-title').textContent = `Add Stock Details: ${itemName}`;
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('addStockModal'));
    modal.show();
}

function handleImagePreview(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('previewImg').src = e.target.result;
            document.getElementById('imagePreview').style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else {
        document.getElementById('imagePreview').style.display = 'none';
    }
}

async function saveStock() {
    const saveBtn = document.getElementById('saveStock');
    let originalText = null;
    
    try {
        if (!MathajiUtils.validateForm('addStockForm')) {
            MathajiUtils.showAlert('Please fill in all required fields.', 'warning');
            return;
        }
        
        originalText = MathajiUtils.showLoading(saveBtn);
        
        // Upload image if provided
        let imagePath = document.getElementById('itemImagePath').value;
        const imageFile = document.getElementById('itemImage').files[0];
        
        if (imageFile && !imagePath) {
            const formData = new FormData();
            formData.append('image', imageFile);
            
            const uploadResponse = await fetch('/api/upload_stock_image', {
                method: 'POST',
                body: formData
            });
            
            if (uploadResponse.ok) {
                const uploadData = await uploadResponse.json();
                imagePath = uploadData.image_path;
            } else {
                throw new Error('Failed to upload image');
            }
        }
        
        const stockData = {
            item_name: document.getElementById('itemName').value.trim(),
            item_type: document.getElementById('itemType').value.trim(),
            weight: parseFloat(document.getElementById('itemWeight').value) || 0,
            purity: document.getElementById('itemPurity').value.trim(),
            quantity: parseInt(document.getElementById('itemQuantity').value) || 1,
            purchase_price: parseFloat(document.getElementById('itemPrice').value) || 0,
            vendor_name: document.getElementById('vendorName').value.trim(),
            image_path: imagePath || null
        };
        
        // Check if we're editing an existing stock item
        const editId = saveBtn.getAttribute('data-edit-id');
        
        if (editId) {
            // Update existing stock item
            await MathajiUtils.apiCall(`/api/update_stock/${editId}`, {
                method: 'PUT',
                body: JSON.stringify(stockData)
            });
        } else {
            // Add new stock item
            await MathajiUtils.apiCall('/api/add_stock', {
                method: 'POST',
                body: JSON.stringify(stockData)
            });
        }
        
        // Close modal and refresh data
        const modal = bootstrap.Modal.getInstance(document.getElementById('addStockModal'));
        modal.hide();
        
        // Reset form and button state
        document.getElementById('addStockForm').reset();
        document.getElementById('itemImagePath').value = '';
        document.getElementById('imagePreview').style.display = 'none';
        document.querySelector('#addStockModal .modal-title').textContent = 'Add Stock Details';
        saveBtn.innerHTML = '<i class="fas fa-save me-1"></i>Save';
        saveBtn.removeAttribute('data-edit-id');
        
        // Reload stock details if we're viewing an item
        if (currentItemName) {
            await loadStockDetailsForItem(currentItemName);
        } else {
            loadItemNames();
        }
        
        const action = editId ? 'updated' : 'added';
        MathajiUtils.showAlert(`Stock item ${action} successfully`, 'success');
        
    } catch (error) {
        console.error('Error saving stock:', error);
        MathajiUtils.showAlert('Error saving stock: ' + (error.message || 'Unknown error'), 'danger');
    } finally {
        if (saveBtn && originalText) {
            MathajiUtils.hideLoading(saveBtn, originalText);
        }
    }
}

async function clearAllStock() {
    if (!confirm('Are you sure you want to delete ALL stock records? This action cannot be undone!')) {
        return;
    }
    
    const clearBtn = document.getElementById('clearAllStock');
    let originalText = null;
    
    try {
        originalText = MathajiUtils.showLoading(clearBtn);
        
        await MathajiUtils.apiCall('/api/clear_all_stocks', {
            method: 'POST'
        });
        
        // Reload the item names
        loadItemNames();
        showItemNamesView();
        MathajiUtils.showAlert('All stock records have been cleared successfully', 'success');
        
    } catch (error) {
        console.error('Error clearing stock:', error);
        MathajiUtils.showAlert('Error clearing stock: ' + (error.message || 'Unknown error'), 'danger');
    } finally {
        if (clearBtn && originalText) {
            MathajiUtils.hideLoading(clearBtn, originalText);
        }
    }
}

async function exportStockPdf() {
    const exportBtn = document.getElementById('exportStock');
    let originalText = null;
    
    try {
        originalText = MathajiUtils.showLoading(exportBtn);
        
        const response = await fetch('/api/export_stocks_pdf');
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Export failed');
        }
        
        // Download the PDF
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Stock_Report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        
        MathajiUtils.showAlert('Stock report exported successfully', 'success');
        
    } catch (error) {
        console.error('Error exporting stock:', error);
        MathajiUtils.showAlert('Error exporting stock: ' + (error.message || 'Unknown error'), 'danger');
    } finally {
        if (exportBtn && originalText) {
            MathajiUtils.hideLoading(exportBtn, originalText);
        }
    }
}

async function editStock(stockId) {
    try {
        const response = await MathajiUtils.apiCall(`/api/get_stock/${stockId}`);
        
        // Populate the form with existing data
        document.getElementById('itemName').value = response.item_name || '';
        document.getElementById('stockItemName').value = response.item_name || '';
        document.getElementById('itemType').value = response.item_type || '';
        document.getElementById('itemWeight').value = response.weight || '';
        document.getElementById('itemPurity').value = response.purity || '';
        document.getElementById('itemQuantity').value = response.quantity || '';
        document.getElementById('itemPrice').value = response.purchase_price || '';
        document.getElementById('vendorName').value = response.vendor_name || '';
        
        // Handle image
        if (response.image_path) {
            document.getElementById('itemImagePath').value = response.image_path;
            document.getElementById('previewImg').src = '/' + response.image_path;
            document.getElementById('imagePreview').style.display = 'block';
        } else {
            document.getElementById('itemImagePath').value = '';
            document.getElementById('imagePreview').style.display = 'none';
        }
        
        // Change modal title and save button
        document.querySelector('#addStockModal .modal-title').textContent = `Edit Stock Item: ${response.item_name}`;
        document.getElementById('saveStock').innerHTML = '<i class="fas fa-save me-1"></i>Update';
        document.getElementById('saveStock').setAttribute('data-edit-id', stockId);
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('addStockModal'));
        modal.show();
        
    } catch (error) {
        console.error('Error loading stock for editing:', error);
        MathajiUtils.showAlert('Error loading stock for editing', 'danger');
    }
}

async function deleteStock(stockId) {
    if (!confirm('Are you sure you want to delete this stock item? This action cannot be undone!')) {
        return;
    }
    
    try {
        await MathajiUtils.apiCall(`/api/delete_stock/${stockId}`, {
            method: 'DELETE'
        });
        
        // Reload stock details if viewing an item
        if (currentItemName) {
            await loadStockDetailsForItem(currentItemName);
        } else {
            loadItemNames();
        }
        MathajiUtils.showAlert('Stock item deleted successfully', 'success');
        
    } catch (error) {
        console.error('Error deleting stock:', error);
        MathajiUtils.showAlert('Error deleting stock', 'danger');
    }
}

async function updateRemainingWeight(stockId, change) {
    try {
        // Get current stock data
        const stock = await MathajiUtils.apiCall(`/api/get_stock/${stockId}`);
        const currentRemaining = parseFloat(stock.remaining_weight || stock.weight || 0);
        const maxWeight = parseFloat(stock.weight || 0);
        
        // Calculate new remaining weight
        let newRemaining = currentRemaining + change;
        
        // Validate: remaining weight cannot be negative or exceed original weight
        if (newRemaining < 0) {
            newRemaining = 0;
            MathajiUtils.showAlert('Remaining weight cannot be negative', 'warning');
        }
        if (newRemaining > maxWeight) {
            newRemaining = maxWeight;
            MathajiUtils.showAlert(`Remaining weight cannot exceed original weight (${maxWeight}g)`, 'warning');
        }
        
        // Update the stock
        const stockData = {
            item_name: stock.item_name,
            item_type: stock.item_type || '',
            weight: stock.weight,
            purity: stock.purity || '',
            quantity: stock.quantity || 1,
            purchase_price: stock.purchase_price || 0,
            vendor_name: stock.vendor_name || '',
            image_path: stock.image_path || null,
            remaining_weight: newRemaining
        };
        
        await MathajiUtils.apiCall(`/api/update_stock/${stockId}`, {
            method: 'PUT',
            body: JSON.stringify(stockData)
        });
        
        // Update the display immediately
        const inputElement = document.getElementById(`remaining_weight_input_${stockId}`);
        if (inputElement) {
            inputElement.value = newRemaining.toFixed(3);
        }
        
        MathajiUtils.showAlert(`Remaining weight updated to ${newRemaining.toFixed(3)}g`, 'success');
        
    } catch (error) {
        console.error('Error updating remaining weight:', error);
        MathajiUtils.showAlert('Error updating remaining weight', 'danger');
    }
}

async function updateRemainingWeightFromInput(stockId) {
    try {
        const inputElement = document.getElementById(`remaining_weight_input_${stockId}`);
        if (!inputElement) return;
        
        const newValue = parseFloat(inputElement.value);
        if (isNaN(newValue)) {
            MathajiUtils.showAlert('Please enter a valid number', 'warning');
            // Reset to current value
            const stock = await MathajiUtils.apiCall(`/api/get_stock/${stockId}`);
            inputElement.value = parseFloat(stock.remaining_weight || stock.weight || 0).toFixed(3);
            return;
        }
        
        // Get current stock data
        const stock = await MathajiUtils.apiCall(`/api/get_stock/${stockId}`);
        const maxWeight = parseFloat(stock.weight || 0);
        
        // Validate: remaining weight cannot be negative or exceed original weight
        let finalValue = newValue;
        if (finalValue < 0) {
            finalValue = 0;
            MathajiUtils.showAlert('Remaining weight cannot be negative', 'warning');
        }
        if (finalValue > maxWeight) {
            finalValue = maxWeight;
            MathajiUtils.showAlert(`Remaining weight cannot exceed original weight (${maxWeight}g)`, 'warning');
        }
        
        // Update the stock
        const stockData = {
            item_name: stock.item_name,
            item_type: stock.item_type || '',
            weight: stock.weight,
            purity: stock.purity || '',
            quantity: stock.quantity || 1,
            purchase_price: stock.purchase_price || 0,
            vendor_name: stock.vendor_name || '',
            image_path: stock.image_path || null,
            remaining_weight: finalValue
        };
        
        await MathajiUtils.apiCall(`/api/update_stock/${stockId}`, {
            method: 'PUT',
            body: JSON.stringify(stockData)
        });
        
        // Update the input value
        inputElement.value = finalValue.toFixed(3);
        
        MathajiUtils.showAlert(`Remaining weight updated to ${finalValue.toFixed(3)}g`, 'success');
        
    } catch (error) {
        console.error('Error updating remaining weight:', error);
        MathajiUtils.showAlert('Error updating remaining weight', 'danger');
    }
}

async function deductSoldWeight(stockId) {
    try {
        const soldInput = document.getElementById(`sold_weight_input_${stockId}`);
        if (!soldInput) return;
        
        const weightToDeduct = parseFloat(soldInput.value) || 0;
        
        if (weightToDeduct <= 0) {
            MathajiUtils.showAlert('Please enter a weight to deduct (greater than 0)', 'warning');
            return;
        }
        
        // Get current stock data
        const stock = await MathajiUtils.apiCall(`/api/get_stock/${stockId}`);
        const maxWeight = parseFloat(stock.weight || 0);
        const currentRemaining = parseFloat(stock.remaining_weight || stock.weight || 0);
        
        // Validate: cannot deduct more than currently available
        if (weightToDeduct > currentRemaining) {
            MathajiUtils.showAlert(`Cannot deduct ${weightToDeduct.toFixed(3)}g. Only ${currentRemaining.toFixed(3)}g available.`, 'warning');
            soldInput.value = '';
            return;
        }
        
        // Calculate new remaining = current remaining - weight to deduct
        const newRemaining = currentRemaining - weightToDeduct;
        
        if (newRemaining < 0) {
            MathajiUtils.showAlert('Cannot deduct more than available weight', 'warning');
            soldInput.value = '';
            return;
        }
        
        // Update the stock
        const stockData = {
            item_name: stock.item_name,
            item_type: stock.item_type || '',
            weight: stock.weight,
            purity: stock.purity || '',
            quantity: stock.quantity || 1,
            purchase_price: stock.purchase_price || 0,
            vendor_name: stock.vendor_name || '',
            image_path: stock.image_path || null,
            remaining_weight: newRemaining
        };
        
        await MathajiUtils.apiCall(`/api/update_stock/${stockId}`, {
            method: 'PUT',
            body: JSON.stringify(stockData)
        });
        
        // Clear the sold weight input after successful deduction
        soldInput.value = '';
        
        // Reload stock details to refresh the display
        if (currentItemName) {
            await loadStockDetailsForItem(currentItemName);
        }
        
        MathajiUtils.showAlert(`Deducted ${weightToDeduct.toFixed(3)}g. Remaining: ${newRemaining.toFixed(3)}g (out of ${maxWeight.toFixed(3)}g)`, 'success');
        
    } catch (error) {
        console.error('Error deducting sold weight:', error);
        MathajiUtils.showAlert('Error deducting sold weight: ' + (error.message || 'Unknown error'), 'danger');
    }
}

// Make functions available globally for onclick handlers
window.editStock = editStock;
window.deleteStock = deleteStock;
window.updateRemainingWeight = updateRemainingWeight;
window.updateRemainingWeightFromInput = updateRemainingWeightFromInput;
window.deductSoldWeight = deductSoldWeight;
