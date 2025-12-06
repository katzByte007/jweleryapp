// Tag Printing JavaScript functionality

// Global variables for tag printing
let logoData = null; // Store logo as base64 data

document.addEventListener('DOMContentLoaded', function() {
    initializeTagPrinting();
});

function initializeTagPrinting() {
    // Add event listeners
    document.getElementById('updateTag').addEventListener('click', updateCurrentTag);
    document.getElementById('clearTag').addEventListener('click', clearCurrentTag);
    document.getElementById('saveTags').addEventListener('click', saveTags);
    document.getElementById('loadTags').addEventListener('click', loadTags);
    document.getElementById('generatePdf').addEventListener('click', generatePdf);
    document.getElementById('downloadPdf').addEventListener('click', downloadPdf);
    document.getElementById('loadTagsInput').addEventListener('change', handleLoadTags);
    document.getElementById('testData').addEventListener('click', testTagData);
    
    // Add input change listeners for live update
    document.getElementById('itemName').addEventListener('input', liveUpdate);
    document.getElementById('itemCode').addEventListener('input', liveUpdate);
    document.getElementById('itemWeight').addEventListener('input', liveUpdate);
    document.getElementById('shopName').addEventListener('input', liveUpdate);
    document.getElementById('huidText').addEventListener('input', liveUpdate);
    document.getElementById('logoUpload').addEventListener('change', handleLogoUpload);
    
    // Initialize tag sheet
    createTagSheet();
}

function createTagSheet() {
    const tagSheet = document.getElementById('tagSheet');
    tagSheet.innerHTML = '';
    
    // Tag dimensions in pixels (scaled from cm)
    const tagWidth = 102; // 3.6cm * 28.35 pixels/cm
    const tagHeight = 31; // 1.1cm * 28.35 pixels/cm
    
    // Sheet dimensions - Custom 13.7cm × 17cm
    const sheetWidth = 388; // 13.7cm * 28.35 pixels/cm
    const sheetHeight = 482; // 17cm * 28.35 pixels/cm
    
    // Calculate margins and spacing
    const marginX = 8; // 0.3cm * 28.35 pixels/cm
    const marginY = 26; // 0.9cm * 28.35 pixels/cm
    const spacingX = 162; // 5.7cm * 28.35 pixels/cm (changed from 60)
    const spacingY = 3; // 0.1cm * 28.35 pixels/cm
    
    // Calculate available space
    const availableWidth = sheetWidth - 2 * marginX;
    const availableHeight = sheetHeight - 2 * marginY;
    
    // Calculate grid
    const cols = 2;
    const rows = 13; // 26 tags / 2 columns
    
    const actualTagWidth = tagWidth;
    const actualTagHeight = tagHeight;
    
    // Create 26 tags (2 columns, 13 rows)
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const tagId = row * cols + col;
            const x = marginX + col * (actualTagWidth + spacingX);
            const y = marginY + row * (actualTagHeight + spacingY);
            
            const tag = MathajiUtils.createTagElement(tagId, x, y, actualTagWidth, actualTagHeight);
            tagSheet.appendChild(tag);
        }
    }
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
            document.getElementById('itemName').value = data.item_name || '';
            document.getElementById('itemCode').value = data.code || '';
            document.getElementById('itemWeight').value = data.weight || '';
            document.getElementById('shopName').value = data.shop_name || 'MATHAJI JEWELLERS';
            document.getElementById('huidText').value = data.huid || '91.6 HUID';
        } else {
            // Clear form for new tag
            document.getElementById('itemName').value = '';
            document.getElementById('itemCode').value = '';
            document.getElementById('itemWeight').value = '';
            // Keep HUID and shop name as defaults
            document.getElementById('huidText').value = document.getElementById('huidText').value || '91.6 HUID';
        }
    }
}

function liveUpdate() {
    if (currentTag !== null) {
        updateCurrentTag();
    } else {
        // If no tag is selected but HUID changed, update all tags with data
        const huidValue = document.getElementById('huidText').value || '91.6 HUID';
        Object.keys(tagData).forEach(tagId => {
            if (tagData[tagId]) {
                tagData[tagId].huid = huidValue;
                MathajiUtils.updateTagDisplay(parseInt(tagId), tagData[tagId]);
            }
        });
    }
}

function handleLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
        MathajiUtils.showAlert('Please select a valid image file (JPG, PNG, GIF)', 'warning');
        return;
    }
    
    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
        MathajiUtils.showAlert('Logo file size should be less than 2MB', 'warning');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        logoData = e.target.result;
        MathajiUtils.showAlert('Logo uploaded successfully!', 'success');
        
        // Update all existing tags with the new logo
        Object.keys(tagData).forEach(tagId => {
            MathajiUtils.updateTagDisplay(parseInt(tagId), tagData[tagId]);
        });
    };
    reader.readAsDataURL(file);
}

function updateCurrentTag() {
    if (currentTag === null) return;
    
    const data = {
        shop_name: document.getElementById('shopName').value || '',
        item_name: document.getElementById('itemName').value || '',
        code: document.getElementById('itemCode').value || '',
        weight: document.getElementById('itemWeight').value || '',
        huid: document.getElementById('huidText').value || '91.6 HUID'
    };
    
    // Only store tag data if it has meaningful content
    if (data.item_name || data.code || data.weight) {
        tagData[currentTag] = data;
    } else {
        // Remove empty tag data
        delete tagData[currentTag];
    }
    
    MathajiUtils.updateTagDisplay(currentTag, data);
}

function clearCurrentTag() {
    if (currentTag === null) return;
    
    document.getElementById('itemName').value = '';
    document.getElementById('itemCode').value = '';
    document.getElementById('itemWeight').value = '';
    
    if (tagData[currentTag]) {
        delete tagData[currentTag];
    }
    
    MathajiUtils.updateTagDisplay(currentTag, {});
}

function saveTags() {
    if (Object.keys(tagData).length === 0) {
        MathajiUtils.showAlert('No tags to save!', 'warning');
        return;
    }
    
    const dataStr = JSON.stringify(tagData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const filename = `jewelry_tags_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    MathajiUtils.downloadFile(dataStr, filename, 'application/json');
    
    MathajiUtils.showAlert('Tags saved successfully!', 'success');
}

function loadTags() {
    document.getElementById('loadTagsInput').click();
}

function handleLoadTags(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const loadedData = JSON.parse(e.target.result);
            tagData = loadedData;
            
            // Update all tags
            Object.entries(tagData).forEach(([tagId, data]) => {
                MathajiUtils.updateTagDisplay(parseInt(tagId), data);
            });
            
            MathajiUtils.showAlert('Tags loaded successfully!', 'success');
        } catch (error) {
            MathajiUtils.showAlert('Failed to load tags: Invalid file format', 'danger');
        }
    };
    reader.readAsText(file);
    
    // Reset file input
    event.target.value = '';
}

function validateTagData() {
    const validTags = {};
    let hasValidData = false;
    const huidValue = document.getElementById('huidText').value || '91.6 HUID';
    
    for (const [tagId, data] of Object.entries(tagData)) {
        if (data && (data.item_name || data.code || data.weight)) {
            // Ensure all required fields have default values
            validTags[tagId] = {
                shop_name: data.shop_name || 'MATHAJI JEWELLERS',
                item_name: data.item_name || '',
                code: data.code || '',
                weight: data.weight || '',
                huid: data.huid || huidValue
            };
            hasValidData = true;
        }
    }
    
    return { validTags, hasValidData };
}

function testTagData() {
    console.log('Current tagData:', tagData);
    const { validTags, hasValidData } = validateTagData();
    console.log('Valid tags:', validTags);
    console.log('Has valid data:', hasValidData);
    
    // Add some test data if none exists
    if (!hasValidData) {
        const huidValue = document.getElementById('huidText').value || '91.6 HUID';
        tagData[0] = {
            shop_name: 'MATHAJI JEWELLERS',
            item_name: 'Gold Chain',
            code: 'GC001',
            weight: '2.5',
            huid: huidValue
        };
        tagData[1] = {
            shop_name: 'MATHAJI JEWELLERS',
            item_name: 'Gold Ring',
            code: 'GR002',
            weight: '1.8',
            huid: huidValue
        };
        
        // Update the display
        MathajiUtils.updateTagDisplay(0, tagData[0]);
        MathajiUtils.updateTagDisplay(1, tagData[1]);
        
        MathajiUtils.showAlert('Test data added to tags 1 and 2', 'info');
    } else {
        MathajiUtils.showAlert(`Found ${Object.keys(validTags).length} valid tags ready for PDF generation`, 'info');
    }
}

async function downloadPdf() {
    const { validTags, hasValidData } = validateTagData();
    
    if (!hasValidData) {
        MathajiUtils.showAlert('No tags with valid data to print! Please add item details to at least one tag.', 'warning');
        return;
    }
    
    try {
        // Use fetch directly to handle PDF response
        const response = await fetch('/api/generate_tags_pdf', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                tag_data: validTags,
                logo_data: logoData
            })
        });
        
        if (!response.ok) {
            let errorMessage = 'PDF generation failed';
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorMessage;
            } catch (e) {
                errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            }
            throw new Error(errorMessage);
        }
        
        // Download the PDF directly
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jewelry_tags_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        MathajiUtils.showAlert('PDF downloaded successfully!', 'success');
        
    } catch (error) {
        console.error('Error downloading PDF:', error);
        MathajiUtils.showAlert('Error downloading PDF: ' + error.message, 'danger');
    }
}

async function generatePdf() {
    const { validTags, hasValidData } = validateTagData();
    
    if (!hasValidData) {
        MathajiUtils.showAlert('No tags with valid data to print! Please add item details to at least one tag.', 'warning');
        return;
    }
    
    try {
        // Debug: Log the tag data being sent
        console.log('Sending valid tag data:', validTags);
        
        // Use fetch directly instead of apiCall to handle PDF response
        const response = await fetch('/api/generate_tags_pdf', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                tag_data: validTags,
                logo_data: logoData
            })
        });
        
        if (!response.ok) {
            // Try to get error message
            let errorMessage = 'PDF generation failed';
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorMessage;
            } catch (e) {
                errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            }
            throw new Error(errorMessage);
        }
        
        // Check if response is PDF
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/pdf')) {
            throw new Error('Invalid response format. Expected PDF but got: ' + contentType);
        }
        
        // Show PDF in modal
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        
        // Show PDF in modal
        const modal = new bootstrap.Modal(document.getElementById('tagPdfModal'));
        const pdfViewer = document.getElementById('tagPdfViewer');
        const downloadBtn = document.getElementById('downloadTagPdf');
        
        pdfViewer.src = url;
        downloadBtn.onclick = () => {
            const a = document.createElement('a');
            a.href = url;
            a.download = `jewelry_tags_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.pdf`;
            a.click();
        };
        
        modal.show();
        
        // Clean up URL when modal is closed
        document.getElementById('tagPdfModal').addEventListener('hidden.bs.modal', function() {
            window.URL.revokeObjectURL(url);
        });
        
        MathajiUtils.showAlert('PDF generated successfully!', 'success');
        
    } catch (error) {
        console.error('Error generating PDF:', error);
        MathajiUtils.showAlert('Error generating PDF: ' + error.message, 'danger');
    }
}

// Override the createTagElement function to work with our specific implementation
MathajiUtils.createTagElement = function(tagId, x, y, width, height) {
    const tag = document.createElement('div');
    tag.className = 'tag';
    tag.style.left = x + 'px';
    tag.style.top = y + 'px';
    tag.style.width = width + 'px';
    tag.style.height = height + 'px';
    tag.dataset.tagId = tagId;
    
    tag.innerHTML = `
        <div class="tag-content">
            <div class="tag-left-section">
                <div class="tag-shop"></div>
                <div class="tag-item"></div>
                <div class="tag-code"></div>
                <div class="tag-weight"></div>
            </div>
            <div class="tag-right-section">
                <div class="tag-logo-container">
                    <img class="tag-logo-img" style="display: none; max-width: 20px; max-height: 16px; object-fit: contain;">
                </div>
                <div class="tag-huid">91.6 HUID</div>
            </div>
        </div>
    `;
    
    tag.onclick = () => selectTag(tagId);
    
    return tag;
};

MathajiUtils.updateTagDisplay = function(tagId, data) {
    const tag = document.querySelector(`[data-tag-id="${tagId}"]`);
    if (!tag) return;
    
    const shopElement = tag.querySelector('.tag-shop');
    const itemElement = tag.querySelector('.tag-item');
    const codeElement = tag.querySelector('.tag-code');
    const weightElement = tag.querySelector('.tag-weight');
    const huidElement = tag.querySelector('.tag-huid');
    const logoImg = tag.querySelector('.tag-logo-img');
    
    // Update logo display
    if (logoData && logoImg) {
        logoImg.src = logoData;
        logoImg.style.display = 'block';
    } else if (logoImg) {
        logoImg.style.display = 'none';
    }
    
    // Get current HUID value from input or use data
    const huidValue = document.getElementById('huidText') ? document.getElementById('huidText').value : (data.huid || '91.6 HUID');
    
    if (shopElement) shopElement.textContent = (data.shop_name || '').substring(0, 15);
    if (itemElement) itemElement.textContent = (data.item_name || '').substring(0, 12);
    if (codeElement) codeElement.textContent = (data.code || '').substring(0, 15);
    if (weightElement) weightElement.textContent = data.weight ? `Wt: ${data.weight}g` : '';
    if (huidElement) huidElement.textContent = huidValue;
};