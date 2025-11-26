// Main JavaScript file for Mathaji Jewellers Billing System

// Global variables
let currentDate = new Date();
let currentTag = null;
let tagData = {};

// Initialize date fields
document.addEventListener('DOMContentLoaded', function() {
    // Set current date for invoice
    const dateInput = document.getElementById('invoiceDate');
    if (dateInput) {
        const today = new Date();
        const formattedDate = today.toLocaleDateString('en-GB');
        dateInput.value = formattedDate;
    }
    
    // Set current date for transaction date
    const transactionDateInput = document.getElementById('transactionDate');
    if (transactionDateInput) {
        const today = new Date();
        const formattedDate = today.toISOString().split('T')[0];
        transactionDateInput.value = formattedDate;
    }
});

// Utility functions
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2
    }).format(amount);
}

function formatNumber(number, decimals = 2) {
    return parseFloat(number).toFixed(decimals);
}

function showAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    const container = document.querySelector('.container-fluid');
    container.insertBefore(alertDiv, container.firstChild);
    
    // Auto-dismiss after 5 seconds
    setTimeout(() => {
        if (alertDiv.parentNode) {
            alertDiv.remove();
        }
    }, 5000);
}

function showLoading(element) {
    const originalText = element.innerHTML;
    element.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Loading...';
    element.disabled = true;
    return originalText;
}

function hideLoading(element, originalText) {
    element.innerHTML = originalText;
    element.disabled = false;
}

// API helper functions
async function apiCall(url, options = {}) {
    try {
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'An error occurred');
        }
        
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        showAlert(error.message, 'danger');
        throw error;
    }
}

// Form validation
function validateForm(formId) {
    const form = document.getElementById(formId);
    if (!form) return false;
    
    const requiredFields = form.querySelectorAll('[required]');
    let isValid = true;
    
    requiredFields.forEach(field => {
        if (!field.value.trim()) {
            field.classList.add('is-invalid');
            isValid = false;
        } else {
            field.classList.remove('is-invalid');
            field.classList.add('is-valid');
        }
    });
    
    return isValid;
}

// Clear form validation
function clearFormValidation(formId) {
    const form = document.getElementById(formId);
    if (!form) return;
    
    const fields = form.querySelectorAll('.is-invalid, .is-valid');
    fields.forEach(field => {
        field.classList.remove('is-invalid', 'is-valid');
    });
}

// Table utilities
function createTableRow(data, columns) {
    const row = document.createElement('tr');
    
    columns.forEach(column => {
        const cell = document.createElement('td');
        if (column.type === 'button') {
            const button = document.createElement('button');
            button.className = column.class || 'btn btn-sm btn-outline-primary';
            button.innerHTML = column.text || 'Action';
            if (column.onclick) {
                button.onclick = () => column.onclick(data);
            }
            cell.appendChild(button);
        } else {
            cell.textContent = data[column.key] || '';
        }
        row.appendChild(cell);
    });
    
    return row;
}

// PDF utilities
function showPdfInModal(pdfData, filename) {
    const modal = new bootstrap.Modal(document.getElementById('pdfModal'));
    const pdfViewer = document.getElementById('pdfViewer');
    const downloadBtn = document.getElementById('downloadPdf');
    
    // Create blob URL for PDF
    const blob = new Blob([Uint8Array.from(atob(pdfData), c => c.charCodeAt(0))], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    
    pdfViewer.src = url;
    downloadBtn.onclick = () => {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
    };
    
    modal.show();
}

// File utilities
function downloadFile(data, filename, mimeType = 'application/json') {
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// Tag printing utilities
function createTagElement(tagId, x, y, width, height) {
    const tag = document.createElement('div');
    tag.className = 'tag';
    tag.style.left = x + 'px';
    tag.style.top = y + 'px';
    tag.style.width = width + 'px';
    tag.style.height = height + 'px';
    tag.dataset.tagId = tagId;
    
    tag.innerHTML = `
        <div class="tag-content">
            <div class="tag-header">
                <span class="tag-logo">LOGO</span>
                <span class="tag-huid">91.6 HUID</span>
            </div>
            <div class="tag-shop"></div>
            <div class="tag-item"></div>
            <div class="tag-code"></div>
            <div class="tag-weight"></div>
        </div>
    `;
    
    tag.onclick = () => selectTag(tagId);
    
    return tag;
}

function selectTag(tagId) {
    // Deselect previous tag
    const previousTag = document.querySelector('.tag.selected');
    if (previousTag) {
        previousTag.classList.remove('selected');
    }
    
    // Select new tag
    const tag = document.querySelector(`[data-tag-id="${tagId}"]`);
    if (tag) {
        tag.classList.add('selected');
        currentTag = tagId;
        
        // Update form
        const currentTagLabel = document.getElementById('currentTagLabel');
        const updateBtn = document.getElementById('updateTag');
        const clearBtn = document.getElementById('clearTag');
        
        if (currentTagLabel) currentTagLabel.textContent = `Selected: Tag #${tagId + 1}`;
        if (updateBtn) updateBtn.disabled = false;
        if (clearBtn) clearBtn.disabled = false;
        
        // Load existing data
        if (tagData[tagId]) {
            const data = tagData[tagId];
            const itemNameInput = document.getElementById('itemName');
            const itemCodeInput = document.getElementById('itemCode');
            const itemWeightInput = document.getElementById('itemWeight');
            const shopNameInput = document.getElementById('shopName');
            
            if (itemNameInput) itemNameInput.value = data.item_name || '';
            if (itemCodeInput) itemCodeInput.value = data.code || '';
            if (itemWeightInput) itemWeightInput.value = data.weight || '';
            if (shopNameInput) shopNameInput.value = data.shop_name || 'MATHAJI JEWELLERS';
        } else {
            // Clear form for new tag
            const itemNameInput = document.getElementById('itemName');
            const itemCodeInput = document.getElementById('itemCode');
            const itemWeightInput = document.getElementById('itemWeight');
            
            if (itemNameInput) itemNameInput.value = '';
            if (itemCodeInput) itemCodeInput.value = '';
            if (itemWeightInput) itemWeightInput.value = '';
        }
    }
}

function updateTagDisplay(tagId, data) {
    const tag = document.querySelector(`[data-tag-id="${tagId}"]`);
    if (!tag) return;
    
    const shopElement = tag.querySelector('.tag-shop');
    const itemElement = tag.querySelector('.tag-item');
    const codeElement = tag.querySelector('.tag-code');
    const weightElement = tag.querySelector('.tag-weight');
    
    if (shopElement) shopElement.textContent = (data.shop_name || '').substring(0, 15);
    if (itemElement) itemElement.textContent = (data.item_name || '').substring(0, 12);
    if (codeElement) codeElement.textContent = (data.code || '').substring(0, 15);
    if (weightElement) weightElement.textContent = data.weight ? `Wt: ${data.weight}g` : '';
}

// Export functions for use in other scripts
window.MathajiUtils = {
    formatCurrency,
    formatNumber,
    showAlert,
    showLoading,
    hideLoading,
    apiCall,
    validateForm,
    clearFormValidation,
    createTableRow,
    showPdfInModal,
    downloadFile,
    createTagElement,
    selectTag,
    updateTagDisplay
};