(function () {
    const utils = window.MathajiUtils || {};
    let currentLoanId = null;
    let loansCache = [];

    document.addEventListener('DOMContentLoaded', () => {
        const loanForm = document.getElementById('loanForm');
        if (!loanForm) return;

        cacheDomElements();
        bindEvents();
        setDefaultLoanDate();
        updateGuardianLabel();
        fetchLoans();
    });

    const dom = {};

    function cacheDomElements() {
        dom.form = document.getElementById('loanForm');
        dom.submitBtn = document.getElementById('loanSubmitBtn');
        dom.resetBtn = document.getElementById('resetFormBtn');
        dom.gender = document.getElementById('gender');
        dom.maritalStatus = document.getElementById('maritalStatus');
        dom.guardianLabel = document.getElementById('guardianLabel');
        dom.guardianInput = document.getElementById('guardianName');
        dom.loanDate = document.getElementById('loanDate');
        dom.photoInput = document.getElementById('customerPhoto');
        dom.photoPreview = document.getElementById('loanPhotoPreview');
        dom.photoPath = document.getElementById('photoPath');
        dom.clearPhotoBtn = document.getElementById('clearPhotoBtn');
        dom.loanListBody = document.getElementById('loanListBody');
        dom.loanCountBadge = document.getElementById('loanCountBadge');
    }

    function bindEvents() {
        dom.form.addEventListener('submit', handleSubmit);
        dom.resetBtn.addEventListener('click', resetForm);
        dom.gender.addEventListener('change', updateGuardianLabel);
        dom.maritalStatus.addEventListener('change', updateGuardianLabel);
        dom.photoInput.addEventListener('change', handlePhotoUpload);
        dom.clearPhotoBtn.addEventListener('click', clearPhoto);
    }

    function setDefaultLoanDate() {
        if (!dom.loanDate.value) {
            dom.loanDate.value = new Date().toISOString().split('T')[0];
        }
    }

    function updateGuardianLabel() {
        const gender = dom.gender.value;
        const maritalStatus = dom.maritalStatus.value;
        let label = 'Guardian / Spouse Name';

        if (maritalStatus === 'Married') {
            if (gender === 'Female') {
                label = "Husband's Name";
            } else if (gender === 'Male') {
                label = "Wife's Name";
            } else {
                label = 'Spouse Name';
            }
        } else if (gender) {
            label = "Father's Name";
        }

        dom.guardianLabel.textContent = label;
        dom.guardianInput.placeholder = label;
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (!utils.validateForm('loanForm')) {
            utils.showAlert('Please fill all required fields.', 'warning');
            return;
        }

        const payload = collectFormData();
        const requestOptions = {
            method: currentLoanId ? 'PUT' : 'POST',
            body: JSON.stringify(payload),
        };

        const endpoint = currentLoanId ? `/api/loans/${currentLoanId}` : '/api/loans';
        const originalText = utils.showLoading(dom.submitBtn);

        try {
            const response = await utils.apiCall(endpoint, requestOptions);
            utils.showAlert(response.message || 'Loan saved successfully', 'success');
            await fetchLoans();
            resetForm();
        } finally {
            utils.hideLoading(dom.submitBtn, originalText);
        }
    }

    function collectFormData() {
        return {
            customer_name: document.getElementById('customerName').value,
            gender: dom.gender.value,
            marital_status: dom.maritalStatus.value,
            guardian_name: dom.guardianInput.value,
            address: document.getElementById('address').value,
            phone: document.getElementById('phone').value,
            aadhar: document.getElementById('aadhar').value,
            ornament_name: document.getElementById('ornamentName').value,
            ornament_weight_g: document.getElementById('ornamentWeightG').value,
            ornament_weight_mg: document.getElementById('ornamentWeightMg').value,
            loan_date: dom.loanDate.value,
            photo_path: dom.photoPath.value,
        };
    }

    function resetForm() {
        dom.form.reset();
        dom.photoPath.value = '';
        dom.photoPreview.classList.add('d-none');
        dom.clearPhotoBtn.classList.add('d-none');
        dom.photoPreview.removeAttribute('src');
        currentLoanId = null;
        dom.submitBtn.innerHTML = '<i class="fas fa-save me-1"></i>Save Loan';
        utils.clearFormValidation('loanForm');
        setDefaultLoanDate();
        updateGuardianLabel();
    }

    async function fetchLoans() {
        try {
            loansCache = await utils.apiCall('/api/loans');
            renderLoanTable();
        } catch (error) {
            console.error('Failed to load loans', error);
        }
    }

    function renderLoanTable() {
        dom.loanListBody.innerHTML = '';

        if (!loansCache.length) {
            dom.loanListBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted py-4">
                        No loans captured yet. Start by adding a new record.
                    </td>
                </tr>
            `;
        } else {
            loansCache.forEach((loan) => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>
                        <div class="fw-semibold">${loan.customer_name || ''}</div>
                        <div class="text-muted small">${loan.guardian_name || ''}</div>
                    </td>
                    <td>${loan.phone || '-'}</td>
                    <td>
                        <div>${loan.ornament_name || '-'}</div>
                        <div class="text-muted small">${loan.aadhar || ''}</div>
                    </td>
                    <td>${formatWeight(loan)}</td>
                    <td>${formatDate(loan.loan_date)}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary" data-loan-id="${loan.id}">
                            <i class="fas fa-pen me-1"></i>Edit
                        </button>
                    </td>
                `;
                const editBtn = row.querySelector('button');
                editBtn.addEventListener('click', () => populateForm(loan));
                dom.loanListBody.appendChild(row);
            });
        }

        dom.loanCountBadge.textContent = `${loansCache.length} Record${loansCache.length === 1 ? '' : 's'}`;
    }

    function formatWeight(loan) {
        const grams = parseFloat(loan.ornament_weight_g || 0);
        const mgs = parseFloat(loan.ornament_weight_mg || 0);
        if (!grams && !mgs) return '-';
        let result = [];
        if (grams) result.push(`${grams.toFixed(3)} g`);
        if (mgs) result.push(`${mgs.toFixed(0)} mg`);
        return result.join(' / ');
    }

    function formatDate(value) {
        if (!value) return '-';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleDateString('en-GB');
    }

    function populateForm(loan) {
        currentLoanId = loan.id;
        document.getElementById('customerName').value = loan.customer_name || '';
        dom.gender.value = loan.gender || '';
        dom.maritalStatus.value = loan.marital_status || '';
        dom.guardianInput.value = loan.guardian_name || '';
        document.getElementById('address').value = loan.address || '';
        document.getElementById('phone').value = loan.phone || '';
        document.getElementById('aadhar').value = loan.aadhar || '';
        document.getElementById('ornamentName').value = loan.ornament_name || '';
        document.getElementById('ornamentWeightG').value = loan.ornament_weight_g || '';
        document.getElementById('ornamentWeightMg').value = loan.ornament_weight_mg || '';
        dom.loanDate.value = loan.loan_date || '';
        dom.photoPath.value = loan.photo_path || '';
        updateGuardianLabel();
        setPhotoPreview(loan.photo_path);
        dom.submitBtn.innerHTML = '<i class="fas fa-save me-1"></i>Update Loan';
    }

    async function handlePhotoUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('photo', file);

        try {
            const response = await fetch('/api/upload_loan_photo', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Photo upload failed');
            }

            const data = await response.json();
            dom.photoPath.value = data.path;
            setPhotoPreview(data.path);
            utils.showAlert('Photo uploaded successfully', 'success');
        } catch (error) {
            console.error('Photo upload error', error);
            utils.showAlert(error.message, 'danger');
            event.target.value = '';
        }
    }

    function setPhotoPreview(path) {
        if (path) {
            dom.photoPreview.src = path.startsWith('/') ? path : `/${path}`;
            dom.photoPreview.classList.remove('d-none');
            dom.clearPhotoBtn.classList.remove('d-none');
        } else {
            dom.photoPreview.classList.add('d-none');
            dom.clearPhotoBtn.classList.add('d-none');
        }
    }

    function clearPhoto() {
        dom.photoPath.value = '';
        dom.photoPreview.classList.add('d-none');
        dom.photoPreview.removeAttribute('src');
        dom.clearPhotoBtn.classList.add('d-none');
        dom.photoInput.value = '';
    }
})();

