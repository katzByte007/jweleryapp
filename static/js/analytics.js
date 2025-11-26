// Analytics JavaScript functionality

let charts = {};
let currentTimeFrame = 'monthly';

document.addEventListener('DOMContentLoaded', function() {
    initializeAnalytics();
});

function initializeAnalytics() {
    // Add event listeners
    document.getElementById('timeFrame').addEventListener('change', onTimeFrameChange);
    document.getElementById('refreshAnalytics').addEventListener('click', loadAnalytics);
    
    // Load analytics on page load
    loadAnalytics();
}

function onTimeFrameChange() {
    currentTimeFrame = document.getElementById('timeFrame').value;
    loadAnalytics();
}

async function loadAnalytics() {
    try {
        const originalText = MathajiUtils.showLoading(document.getElementById('refreshAnalytics'));
        
        // Load all analytics data in parallel
        const [
            overviewData,
            salesTrendData,
            paymentMethodsData,
            topCustomersData,
            stockAnalysisData,
            profitLossData
        ] = await Promise.all([
            loadOverviewData(),
            loadSalesTrendData(),
            loadPaymentMethodsData(),
            loadTopCustomersData(),
            loadStockAnalysisData(),
            loadProfitLossData()
        ]);
        
        // Update UI with data
        updateOverviewCards(overviewData);
        updateSalesTrendChart(salesTrendData);
        updatePaymentMethodsChart(paymentMethodsData);
        updateTopCustomersChart(topCustomersData);
        updateStockAnalysisTable(stockAnalysisData);
        updateProfitLossTable(profitLossData);
        updateGrowthMetrics(overviewData);
        
    } catch (error) {
        console.error('Error loading analytics:', error);
        MathajiUtils.showAlert('Error loading analytics data', 'danger');
    } finally {
        MathajiUtils.hideLoading(document.getElementById('refreshAnalytics'), originalText);
    }
}

async function loadOverviewData() {
    const response = await MathajiUtils.apiCall(`/api/analytics/overview?timeframe=${currentTimeFrame}`);
    return response;
}

async function loadSalesTrendData() {
    const response = await MathajiUtils.apiCall(`/api/analytics/sales_trend?timeframe=${currentTimeFrame}`);
    return response;
}

async function loadPaymentMethodsData() {
    const response = await MathajiUtils.apiCall('/api/analytics/payment_methods');
    return response;
}

async function loadTopCustomersData() {
    const response = await MathajiUtils.apiCall('/api/analytics/top_customers');
    return response;
}

async function loadStockAnalysisData() {
    const response = await MathajiUtils.apiCall('/api/analytics/stock_analysis');
    return response;
}

async function loadProfitLossData() {
    const response = await MathajiUtils.apiCall(`/api/analytics/profit_loss_analysis?timeframe=${currentTimeFrame}`);
    return response;
}

function updateOverviewCards(data) {
    // Update key metrics cards
    document.getElementById('totalRevenue').textContent = MathajiUtils.formatCurrency(data.total_revenue);
    document.getElementById('totalProfit').textContent = MathajiUtils.formatCurrency(data.total_profit);
    document.getElementById('totalBills').textContent = data.total_bills;
    document.getElementById('avgBillValue').textContent = MathajiUtils.formatCurrency(data.avg_bill_value);
    
    // Update change indicators
    updateChangeIndicator('revenueChange', data.revenue_growth);
    updateChangeIndicator('profitChange', data.revenue_growth); // Same as revenue for now
    updateChangeIndicator('billsChange', data.bills_growth);
    updateChangeIndicator('avgBillChange', 0); // Calculate if needed
}

function updateChangeIndicator(elementId, change) {
    const element = document.getElementById(elementId);
    const isPositive = change >= 0;
    const sign = isPositive ? '+' : '';
    const color = isPositive ? 'text-success' : 'text-danger';
    
    element.textContent = `${sign}${change.toFixed(1)}%`;
    element.className = `small ${color}`;
}

function updateSalesTrendChart(data) {
    const ctx = document.getElementById('salesTrendChart').getContext('2d');
    
    if (charts.salesTrend) {
        charts.salesTrend.destroy();
    }
    
    charts.salesTrend = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.labels,
            datasets: [{
                label: 'Revenue (₹)',
                data: data.revenue,
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.1)',
                tension: 0.4,
                yAxisID: 'y'
            }, {
                label: 'Number of Bills',
                data: data.bills,
                borderColor: 'rgb(255, 99, 132)',
                backgroundColor: 'rgba(255, 99, 132, 0.1)',
                tension: 0.4,
                yAxisID: 'y1'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Revenue (₹)'
                    }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Number of Bills'
                    },
                    grid: {
                        drawOnChartArea: false,
                    },
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                }
            }
        }
    });
}

function updatePaymentMethodsChart(data) {
    const ctx = document.getElementById('paymentMethodsChart').getContext('2d');
    
    if (charts.paymentMethods) {
        charts.paymentMethods.destroy();
    }
    
    const labels = Object.keys(data);
    const values = Object.values(data);
    const colors = ['#FF6384', '#36A2EB', '#FFCE56'];
    
    charts.paymentMethods = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: colors,
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

function updateTopCustomersChart(data) {
    const ctx = document.getElementById('topCustomersChart').getContext('2d');
    
    if (charts.topCustomers) {
        charts.topCustomers.destroy();
    }
    
    charts.topCustomers = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.customers.slice(0, 5), // Top 5 customers
            datasets: [{
                label: 'Total Spent (₹)',
                data: data.amounts.slice(0, 5),
                backgroundColor: 'rgba(54, 162, 235, 0.8)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Amount (₹)'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

function updateMonthlyRevenueChart(data) {
    const ctx = document.getElementById('monthlyRevenueChart').getContext('2d');
    
    if (charts.monthlyRevenue) {
        charts.monthlyRevenue.destroy();
    }
    
    charts.monthlyRevenue = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels,
            datasets: [{
                label: 'Revenue (₹)',
                data: data.revenue,
                backgroundColor: 'rgba(153, 102, 255, 0.8)',
                borderColor: 'rgba(153, 102, 255, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Revenue (₹)'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

function updateStockAnalysisTable(data) {
    const tbody = document.getElementById('stockAnalysisTable');
    tbody.innerHTML = '';
    
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No stock data available</td></tr>';
        return;
    }
    
    data.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${item.type}</td>
            <td>${item.quantity}</td>
            <td>${MathajiUtils.formatCurrency(item.value)}</td>
            <td>${item.percentage.toFixed(1)}%</td>
        `;
        tbody.appendChild(row);
    });
}

function updateProfitLossTable(data) {
    const tbody = document.getElementById('profitLossTable');
    tbody.innerHTML = '';
    
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No data available</td></tr>';
        return;
    }
    
    data.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${item.period}</td>
            <td>${MathajiUtils.formatCurrency(item.revenue)}</td>
            <td>${MathajiUtils.formatCurrency(item.profit)}</td>
            <td>${item.margin.toFixed(1)}%</td>
        `;
        tbody.appendChild(row);
    });
}

function updateGrowthMetrics(data) {
    // Update growth metrics
    document.getElementById('revenueGrowth').textContent = `+${data.revenue_growth.toFixed(1)}%`;
    document.getElementById('customerGrowth').textContent = `+${data.bills_growth.toFixed(1)}%`;
    document.getElementById('profitGrowth').textContent = `+${data.revenue_growth.toFixed(1)}%`;
    document.getElementById('billGrowth').textContent = `+${data.bills_growth.toFixed(1)}%`;
    
    // Update performance indicators (mock data for now)
    updatePerformanceIndicators();
    
    // Update quick stats (mock data for now)
    updateQuickStats();
}

function updatePerformanceIndicators() {
    // Mock data - you can replace with real calculations
    document.getElementById('customerSatisfaction').textContent = '95%';
    document.getElementById('inventoryTurnover').textContent = '8.5x';
    document.getElementById('profitMargin').textContent = '12.5%';
    
    // Update progress bars
    updateProgressBar('customerSatisfaction', 95);
    updateProgressBar('inventoryTurnover', 85);
    updateProgressBar('profitMargin', 75);
}

function updateProgressBar(elementId, percentage) {
    const progressBar = document.querySelector(`#${elementId}`).parentElement.nextElementSibling.querySelector('.progress-bar');
    if (progressBar) {
        progressBar.style.width = `${percentage}%`;
    }
}

function updateQuickStats() {
    // Mock data - you can replace with real calculations
    document.getElementById('bestSellingDay').textContent = 'Monday';
    document.getElementById('peakHour').textContent = '2:00 PM';
    document.getElementById('popularItem').textContent = 'Gold Chain';
    document.getElementById('totalGoldWeight').textContent = '125.5g';
}

// Utility function to format currency
MathajiUtils.formatCurrency = function(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
};

// Export functions for external use
window.AnalyticsUtils = {
    loadAnalytics,
    updateOverviewCards,
    updateSalesTrendChart,
    updatePaymentMethodsChart,
    updateTopCustomersChart,
    updateStockAnalysisTable,
    updateProfitLossTable
};