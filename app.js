/**
 * Aura Finance - Main Application Logic
 */

// Conversion Rate: 1 USD = 83 INR
const USD_TO_INR = 83;

// Initial Data Mockup (Values converted to INR)
const initialTransactions = [
    { id: 1, date: '2026-03-01', description: 'Housing Loan', amount: 1500 * USD_TO_INR, category: 'Housing', type: 'expense' },
    { id: 2, date: '2026-03-05', description: 'Grocery Store', amount: 120.50 * USD_TO_INR, category: 'Food', type: 'expense' },
    { id: 3, date: '2026-03-10', description: 'Salary Deposit', amount: 4500 * USD_TO_INR, category: 'Salary', type: 'income' },
    { id: 4, date: '2026-03-12', description: 'Gas Station', amount: 65 * USD_TO_INR, category: 'Transport', type: 'expense' },
    { id: 5, date: '2026-03-15', description: 'Netflix Subscription', amount: 15.99 * USD_TO_INR, category: 'Entertainment', type: 'expense' },
    { id: 6, date: '2026-03-20', description: 'YouTube Income', amount: 800 * USD_TO_INR, category: 'Other', type: 'income' },
    { id: 7, date: '2026-03-25', description: 'Restaurant Dinner', amount: 85 * USD_TO_INR, category: 'Food', type: 'expense' },
    { id: 8, date: '2026-03-28', description: 'Internet Bill', amount: 75 * USD_TO_INR, category: 'Utility', type: 'expense' },
];

// State Store
const Store = {
    transactions: JSON.parse(localStorage.getItem('transactions')) || initialTransactions,
    role: localStorage.getItem('role') || 'viewer',
    currentView: 'dashboard',
    charts: {
        balance: null,
        category: null
    },
    filters: {
        search: '',
        category: 'all',
        type: 'all'
    },

    save() {
        localStorage.setItem('transactions', JSON.stringify(this.transactions));
        localStorage.setItem('role', this.role);
    },

    setRole(role) {
        this.role = role;
        this.save();
        updateRoleUI();
    },

    addTransaction(txn) {
        txn.id = Date.now();
        this.transactions.push(txn);
        this.save();
        refreshAll();
    },

    deleteTransaction(id) {
        this.transactions = this.transactions.filter(t => t.id !== id);
        this.save();
        refreshAll();
    }
};

// UI DOM Elements
const elements = {
    totalBalance: document.getElementById('totalBalance'),
    totalIncome: document.getElementById('totalIncome'),
    totalExpenses: document.getElementById('totalExpenses'),
    txnTableBody: document.getElementById('txnTableBody'),
    roleSelect: document.getElementById('roleSelect'),
    currentRoleLabel: document.getElementById('currentRoleLabel'),
    navItems: document.querySelectorAll('.nav-item'),
    views: document.querySelectorAll('.view'),
    viewTitle: document.getElementById('viewTitle'),
    viewSubtitle: document.getElementById('viewSubtitle'),
    txnModal: document.getElementById('txnModal'),
    txnForm: document.getElementById('txnForm'),
    addTxnBtn: document.getElementById('addTxnBtn'),
    txnSearch: document.getElementById('txnSearch'),
    insightsContainer: document.getElementById('insightsContainer'),
    categoryFilter: document.getElementById('categoryFilter'),
    // Summary Card Containers
    cardBalance: document.querySelector('.summary-card.balance'),
    cardIncome: document.querySelector('.summary-card.income'),
    cardExpenses: document.querySelector('.summary-card.expenses')
};

// --- Core Functions ---

function init() {
    // Migration: Replace 'Freelance Project' with 'YouTube Income' for existing users
    Store.transactions.forEach(t => {
        if (t.description === 'Monthly Rent' || t.description === 'Rent') {
            t.description = 'Housing Loan';
        }
    });
    Store.save();

    setupEventListeners();
    updateRoleUI();
    refreshAll();
    
    // Set initial role select value
    elements.roleSelect.value = Store.role;
}

function setupEventListeners() {
    console.log('Setting up event listeners...');
    
    // Role Switching
    elements.roleSelect.addEventListener('change', (e) => {
        console.log('Role changed to:', e.target.value);
        Store.setRole(e.target.value);
    });

    // Navigation
    elements.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = item.getAttribute('data-view');
            console.log('Switching to view:', view);
            switchView(view);
        });
    });

    // Transactions Filtering
    elements.txnSearch.addEventListener('input', (e) => {
        Store.filters.search = e.target.value.toLowerCase();
        renderTransactions();
    });

    elements.categoryFilter.addEventListener('change', (e) => {
        Store.filters.category = e.target.value;
        Store.filters.type = 'all'; // Reset type filter when using other filters
        renderTransactions();
    });

    // Summary Card Click Filtering
    elements.cardIncome.addEventListener('click', () => {
        console.log('Filtering by Income...');
        Store.filters.type = 'income';
        switchView('transactions');
        renderTransactions();
    });

    elements.cardExpenses.addEventListener('click', () => {
        console.log('Filtering by Expenses...');
        Store.filters.type = 'expense';
        switchView('transactions');
        renderTransactions();
    });

    elements.cardBalance.addEventListener('click', () => {
        console.log('Clearing filters...');
        Store.filters.type = 'all';
        switchView('transactions');
        renderTransactions();
    });

    // Modal - Using click instead of pointers for reliability
    elements.addTxnBtn.onclick = (e) => {
        console.log('Add Transaction clicked');
        elements.txnModal.classList.add('show');
    };

    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.onclick = () => {
            elements.txnModal.classList.remove('show');
        };
    });

    // Event delegation for table actions
    elements.txnTableBody.addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.action-btn.delete');
        if (deleteBtn) {
            const id = parseInt(deleteBtn.getAttribute('data-id'));
            console.log('Delete requested for ID:', id);
            handleDelete(id);
        }
    });

    elements.txnForm.addEventListener('submit', (e) => {
        e.preventDefault();
        console.log('Submitting new transaction...');
        const txn = {
            date: document.getElementById('fDate').value,
            description: document.getElementById('fDesc').value,
            amount: parseFloat(document.getElementById('fAmount').value),
            type: document.getElementById('fType').value,
            category: document.getElementById('fCategory').value
        };
        Store.addTransaction(txn);
        elements.txnModal.classList.remove('show');
        elements.txnForm.reset();
    });
}

function refreshAll() {
    calculateFinancials();
    renderTransactions();
    renderCharts();
    renderInsights();
}

function switchView(viewName) {
    Store.currentView = viewName;
    
    // Update navigation active state
    elements.navItems.forEach(item => {
        if (item.getAttribute('data-view') === viewName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Update visibility
    elements.views.forEach(view => {
        if (view.id === `${viewName}View`) {
            view.classList.remove('hidden');
        } else {
            view.classList.add('hidden');
        }
    });

    // Update headers
    const meta = {
        'dashboard': { title: 'Dashboard', subtitle: "Welcome back! Here's your financial overview." },
        'transactions': { title: 'Transactions', subtitle: 'Manage and explore your recent activity.' },
        'insights': { title: 'Insights', subtitle: 'Detailed observations of your spending patterns.' }
    };
    elements.viewTitle.textContent = meta[viewName].title;
    elements.viewSubtitle.textContent = meta[viewName].subtitle;
}

function updateRoleUI() {
    const isAdmin = Store.role === 'admin';
    elements.currentRoleLabel.textContent = isAdmin ? 'Administrator' : 'Viewer';
    
    document.querySelectorAll('.admin-only').forEach(el => {
        if (isAdmin) el.classList.remove('hidden');
        else el.classList.add('hidden');
    });

    // Re-render transactions to show/hide delete buttons
    renderTransactions();
}

function calculateFinancials() {
    let income = 0;
    let expenses = 0;

    Store.transactions.forEach(t => {
        if (t.type === 'income') income += t.amount;
        else expenses += t.amount;
    });

    const balance = income - expenses;

    elements.totalBalance.textContent = formatCurrency(balance);
    elements.totalIncome.textContent = formatCurrency(income);
    elements.totalExpenses.textContent = formatCurrency(expenses);
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount);
}

function renderTransactions() {
    const filteredTxns = Store.transactions.filter(t => {
        const matchesSearch = t.description.toLowerCase().includes(Store.filters.search);
        const matchesCategory = Store.filters.category === 'all' || t.category === Store.filters.category;
        const matchesType = Store.filters.type === 'all' || t.type === Store.filters.type;
        return matchesSearch && matchesCategory && matchesType;
    });

    // Sort by date descending
    filteredTxns.sort((a, b) => new Date(b.date) - new Date(a.date));

    elements.txnTableBody.innerHTML = filteredTxns.map(t => `
        <tr>
            <td>${t.date}</td>
            <td>${t.description}</td>
            <td><span class="category-tag">${t.category}</span></td>
            <td class="txn-amount ${t.type}">${t.type === 'expense' ? '-' : '+'}${formatCurrency(t.amount)}</td>
            <td class="admin-only ${Store.role !== 'admin' ? 'hidden' : ''}">
                <div class="actions-cell">
                    <button class="action-btn delete" data-id="${t.id}">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    if (filteredTxns.length === 0) {
        elements.txnTableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 40px; color: #999;">No transactions found.</td></tr>`;
    }

    lucide.createIcons();
}

function handleDelete(id) {
    Store.deleteTransaction(id);
}

function renderCharts() {
    // Destroy previous charts if they exist
    if (Store.charts.balance) Store.charts.balance.destroy();
    if (Store.charts.category) Store.charts.category.destroy();

    // 1. Balance Trend Chart (Area)
    const sorted = [...Store.transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
    let runningBalance = 0;
    const labels = [];
    const data = [];

    sorted.forEach(t => {
        runningBalance += (t.type === 'income' ? t.amount : -t.amount);
        labels.push(t.date);
        data.push(runningBalance);
    });

    const ctxB = document.getElementById('balanceChart').getContext('2d');
    Store.charts.balance = new Chart(ctxB, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Balance',
                data: data,
                fill: true,
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderColor: '#6366f1',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { grid: { display: false } },
                x: { grid: { display: false } }
            }
        }
    });

    // 2. Category Breakdown Chart (Doughnut)
    const catData = {};
    Store.transactions.filter(t => t.type === 'expense').forEach(t => {
        catData[t.category] = (catData[t.category] || 0) + t.amount;
    });

    const ctxC = document.getElementById('categoryChart').getContext('2d');
    Store.charts.category = new Chart(ctxC, {
        type: 'doughnut',
        data: {
            labels: Object.keys(catData),
            datasets: [{
                data: Object.values(catData),
                backgroundColor: [
                    '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899'
                ],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom' }
            },
            cutout: '70%'
        }
    });
}

function renderInsights() {
    const expenses = Store.transactions.filter(t => t.type === 'expense');
    if (expenses.length === 0) {
        elements.insightsContainer.innerHTML = '<p>Start adding transactions to see insights.</p>';
        return;
    }

    // Insight 1: Highest Spending Category
    const catData = {};
    expenses.forEach(t => {
        catData[t.category] = (catData[t.category] || 0) + t.amount;
    });
    
    let topCat = null;
    let topVal = 0;
    for (const [cat, val] of Object.entries(catData)) {
        if (val > topVal) { topVal = val; topCat = cat; }
    }

    // Insight 2: Monthly Comparison (Simple)
    const totalExp = expenses.reduce((sum, t) => sum + t.amount, 0);
    const avgExp = totalExp / (new Set(expenses.map(t => t.date.substring(0, 7))).size || 1);

    const insights = [
        {
            icon: 'trending-up',
            title: 'Top Expenditure',
            desc: `Your highest spending is in <strong>${topCat}</strong>, totaling <strong>${formatCurrency(topVal)}</strong>. Consider reviewing this category for savings.`
        },
        {
            icon: 'activity',
            title: 'Monthly Average',
            desc: `Your average monthly spending is around <strong>${formatCurrency(avgExp)}</strong>. This month is currently tracking well.`
        },
        {
            icon: 'shield-check',
            title: 'Savings Potential',
            desc: "You consistently spend on utilities. Setting up auto-pay or checking for cheaper providers could save you up to 10% annually."
        }
    ];

    elements.insightsContainer.innerHTML = insights.map(i => `
        <div class="card insight-card">
            <div class="insight-icon"><i data-lucide="${i.icon}"></i></div>
            <div class="insight-content">
                <h4>${i.title}</h4>
                <p>${i.desc}</p>
            </div>
        </div>
    `).join('');

    lucide.createIcons();
}

// Start the app
window.addEventListener('DOMContentLoaded', init);
window.handleDelete = handleDelete; // Expose for HTML onclick
