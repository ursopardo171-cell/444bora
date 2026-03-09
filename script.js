// State Management
let debtors = JSON.parse(localStorage.getItem('cobradorpro_debtors')) || [];
let theme = localStorage.getItem('cobradorpro_theme') || 'dark';
let activeTab = 'dashboard';
let selectedDebtorId = null;

// DOM Elements
const app = document.getElementById('app');
const mainContent = document.getElementById('main-content');
const themeToggle = document.getElementById('theme-toggle');
const navItems = document.querySelectorAll('.nav-item');

// Initialize
function init() {
    applyTheme();
    checkLicense();
    
    // Event Listeners
    if(themeToggle) {
        themeToggle.addEventListener('click', () => {
            theme = theme === 'dark' ? 'light' : 'dark';
            localStorage.setItem('cobradorpro_theme', theme);
            applyTheme();
        });
    }

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            const tab = e.currentTarget.dataset.tab;
            navigate(tab);
        });
    });
}

function applyTheme() {
    if (theme === 'light') {
        document.body.classList.add('light-theme');
        document.body.classList.remove('dark-theme');
        if(themeToggle) themeToggle.innerHTML = '<i class="ph ph-moon"></i>';
    } else {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
        if(themeToggle) themeToggle.innerHTML = '<i class="ph ph-sun"></i>';
    }
}

// License Check
function checkLicense() {
    let licenseState = JSON.parse(localStorage.getItem('cobradorpro_license')) || {
        firstAccessDate: new Date().toISOString(),
        blockStartDate: null,
        hasCompletedBlock: false
    };
    
    if (!localStorage.getItem('cobradorpro_license')) {
        localStorage.setItem('cobradorpro_license', JSON.stringify(licenseState));
    }

    if (licenseState.hasCompletedBlock) {
        render();
        return;
    }

    const firstAccess = new Date(licenseState.firstAccessDate);
    const now = new Date();
    const daysSinceFirstAccess = (now - firstAccess) / (1000 * 60 * 60 * 24);

    if (daysSinceFirstAccess >= 30) {
        if (!licenseState.blockStartDate) {
            licenseState.blockStartDate = now.toISOString();
            localStorage.setItem('cobradorpro_license', JSON.stringify(licenseState));
            renderPaymentScreen();
        } else {
            const blockStart = new Date(licenseState.blockStartDate);
            const hoursSinceBlockStart = (now - blockStart) / (1000 * 60 * 60);
            
            if (hoursSinceBlockStart >= 30) {
                licenseState.hasCompletedBlock = true;
                localStorage.setItem('cobradorpro_license', JSON.stringify(licenseState));
                render();
            } else {
                renderPaymentScreen();
            }
        }
    } else {
        render();
    }
}

// Navigation
function navigate(tab) {
    activeTab = tab;
    selectedDebtorId = null;
    
    navItems.forEach(item => {
        if (item.dataset.tab === tab) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    render();
}

// Core Logic
function saveDebtors() {
    localStorage.setItem('cobradorpro_debtors', JSON.stringify(debtors));
}

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function calculateTotalOwed(debtor) {
    const start = new Date(debtor.startDate);
    const now = new Date();
    const diffTime = Math.abs(now - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let periods = 0;
    if (debtor.interestFrequency === 'daily') periods = diffDays;
    else if (debtor.interestFrequency === 'weekly') periods = Math.floor(diffDays / 7);
    else if (debtor.interestFrequency === 'monthly') periods = Math.floor(diffDays / 30);
    
    const rate = debtor.interestRate / 100;
    let total = debtor.principalAmount;
    
    if (debtor.interestType === 'simple') {
        total = debtor.principalAmount * (1 + (rate * periods));
    } else {
        total = debtor.principalAmount * Math.pow((1 + rate), periods);
    }
    
    return total;
}

function calculateTotalPaid(debtor) {
    return debtor.payments.reduce((sum, p) => sum + p.amount, 0);
}

function calculateRemainingBalance(debtor) {
    return calculateTotalOwed(debtor) - calculateTotalPaid(debtor);
}

// Views
function render() {
    if (selectedDebtorId) {
        renderDebtorDetail(selectedDebtorId);
        return;
    }

    if (activeTab === 'dashboard') renderDashboard();
    else if (activeTab === 'debtors') renderDebtorsList();
    else if (activeTab === 'add') renderAddDebtor();
}

function renderDashboard() {
    let totalPrincipal = 0;
    let totalExpectedReturn = 0;
    let totalReceived = 0;
    let activeDebtors = 0;

    debtors.forEach(d => {
        if (d.status !== 'paid') activeDebtors++;
        totalPrincipal += d.principalAmount;
        totalExpectedReturn += calculateTotalOwed(d);
        totalReceived += calculateTotalPaid(d);
    });

    const totalProfit = totalExpectedReturn - totalPrincipal;
    const remaining = totalExpectedReturn - totalReceived;

    mainContent.innerHTML = `
        <div class="mb-6 animate-fade-in-up stagger-1">
            <h1 style="font-size: 1.875rem; margin-bottom: 0.25rem;">Visão Geral</h1>
            <p class="text-muted">Acompanhe seus rendimentos</p>
        </div>

        <div class="grid-2 animate-fade-in-up stagger-2">
            <div class="card col-span-2" style="background: linear-gradient(to bottom right, var(--bg-card), var(--bg-main)); border-color: rgba(245, 158, 11, 0.2);">
                <p class="text-sm text-muted">Total a Receber</p>
                <h2 class="text-gradient-gold" style="font-size: 2.25rem; margin-top: 0.5rem;">${formatCurrency(remaining)}</h2>
                <div class="flex items-center mt-4 text-sm text-emerald">
                    <i class="ph ph-trend-up" style="margin-right: 4px;"></i>
                    ${formatCurrency(totalProfit)} Lucro Proj.
                </div>
            </div>

            <div class="card">
                <p class="text-sm text-muted mb-2">Emprestado</p>
                <h3 style="font-size: 1.5rem;">${formatCurrency(totalPrincipal)}</h3>
            </div>

            <div class="card">
                <p class="text-sm text-muted mb-2">Devedores</p>
                <h3 style="font-size: 1.5rem;">${activeDebtors} <span class="text-sm text-muted font-sans font-normal">ativos</span></h3>
            </div>
        </div>
        
        <div class="mt-6 animate-fade-in-up stagger-3">
            <h3 class="mb-4" style="font-size: 1.125rem;">Fluxo de Caixa</h3>
            <div class="card" style="height: 250px; padding: 1rem;">
                <canvas id="cashflowChart"></canvas>
            </div>
        </div>
    `;

    // Render Chart
    const ctx = document.getElementById('cashflowChart').getContext('2d');
    
    const months = [];
    const data = [];
    for(let i=5; i>=0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        months.push(d.toLocaleString('pt-BR', { month: 'short' }));
        
        let monthTotal = 0;
        debtors.forEach(debtor => {
            debtor.payments.forEach(p => {
                const pDate = new Date(p.date);
                if(pDate.getMonth() === d.getMonth() && pDate.getFullYear() === d.getFullYear()) {
                    monthTotal += p.amount;
                }
            });
        });
        data.push(monthTotal);
    }

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Recebido',
                data: data,
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#10b981',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#10b981'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { display: false },
                x: { grid: { display: false } }
            },
            animation: {
                duration: 2000,
                easing: 'easeOutQuart'
            }
        }
    });
}

function renderDebtorsList() {
    let html = `
        <div class="mb-6 animate-fade-in-up stagger-1">
            <h1 style="font-size: 1.875rem; margin-bottom: 0.25rem;">Devedores</h1>
            <p class="text-muted">Gerencie suas cobranças</p>
        </div>
        
        <div class="input-wrapper mb-6 animate-fade-in-up stagger-2">
            <i class="ph ph-magnifying-glass"></i>
            <input type="text" id="search-debtor" placeholder="Buscar devedor...">
        </div>
        
        <div id="debtors-container"></div>
    `;
    
    mainContent.innerHTML = html;
    
    const container = document.getElementById('debtors-container');
    const searchInput = document.getElementById('search-debtor');
    
    function renderList(filter = '') {
        const filtered = debtors.filter(d => d.name.toLowerCase().includes(filter.toLowerCase()));
        
        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted animate-fade-in-up stagger-3" style="padding: 3rem 0;">
                    <i class="ph ph-user" style="font-size: 3rem; opacity: 0.2; margin-bottom: 1rem; display: block;"></i>
                    <p>Nenhum devedor encontrado.</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = filtered.map((debtor, index) => {
            const balance = calculateRemainingBalance(debtor);
            const isPaid = debtor.status === 'paid';
            const staggerClass = index < 5 ? `stagger-${index + 1}` : '';
            
            return `
                <div class="card debtor-item animate-fade-in-up ${staggerClass}" onclick="openDebtor('${debtor.id}')">
                    <div class="debtor-info">
                        <div class="avatar ${isPaid ? 'paid' : 'active'}">
                            ${debtor.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <h3 style="font-size: 1.125rem; margin-bottom: 0.25rem;">${debtor.name}</h3>
                            <span class="text-xs text-muted">Desde: ${new Date(debtor.startDate).toLocaleDateString('pt-BR')}</span>
                        </div>
                    </div>
                    <div style="text-align: right; display: flex; align-items: center;">
                        <div style="margin-right: 0.75rem;">
                            <p class="text-xs text-muted">Restante</p>
                            <p style="font-family: var(--font-serif); font-weight: 600; font-size: 1.125rem;" class="${isPaid ? 'text-emerald' : ''}">
                                ${formatCurrency(balance)}
                            </p>
                        </div>
                        <i class="ph ph-caret-right text-muted"></i>
                    </div>
                </div>
            `;
        }).join('');
    }
    
    renderList();
    
    searchInput.addEventListener('input', (e) => {
        renderList(e.target.value);
    });
}

window.openDebtor = function(id) {
    selectedDebtorId = id;
    render();
}

function renderAddDebtor() {
    mainContent.innerHTML = `
        <div class="mb-6 animate-fade-in-up stagger-1">
            <h1 style="font-size: 1.875rem; margin-bottom: 0.25rem;">Novo Empréstimo</h1>
            <p class="text-muted">Cadastre um novo devedor</p>
        </div>
        
        <div class="card animate-fade-in-up stagger-2">
            <form id="add-form">
                <div class="input-group">
                    <label>Nome Completo</label>
                    <div class="input-wrapper">
                        <i class="ph ph-user"></i>
                        <input type="text" id="f-name" required placeholder="Ex: João Silva">
                    </div>
                </div>
                
                <div class="input-group">
                    <label>WhatsApp (Opcional)</label>
                    <div class="input-wrapper">
                        <i class="ph ph-phone"></i>
                        <input type="tel" id="f-phone" placeholder="(00) 00000-0000">
                    </div>
                </div>
                
                <div class="input-group">
                    <label>Valor Emprestado (R$)</label>
                    <div class="input-wrapper">
                        <i class="ph ph-currency-dollar"></i>
                        <input type="number" id="f-amount" step="0.01" required placeholder="0.00">
                    </div>
                </div>
                
                <div class="input-group">
                    <label>Quando foi emprestado?</label>
                    <div class="input-wrapper">
                        <i class="ph ph-calendar"></i>
                        <input type="date" id="f-date" required value="${new Date().toISOString().split('T')[0]}">
                    </div>
                </div>
                
                <div class="input-group">
                    <label>Frequência dos Juros</label>
                    <div class="input-wrapper">
                        <select id="f-freq">
                            <option value="monthly">Todo Mês</option>
                            <option value="weekly">Toda Semana</option>
                            <option value="daily">Todo Dia</option>
                        </select>
                    </div>
                </div>
                
                <div class="grid-2">
                    <div class="input-group">
                        <label>Taxa (%)</label>
                        <div class="input-wrapper">
                            <i class="ph ph-percent"></i>
                            <input type="number" id="f-rate" step="0.1" required placeholder="0.0">
                        </div>
                    </div>
                    <div class="input-group">
                        <label>Tipo de Juros</label>
                        <div class="input-wrapper">
                            <select id="f-type">
                                <option value="simple">Simples</option>
                                <option value="compound">Composto</option>
                            </select>
                        </div>
                    </div>
                </div>
                
                <button type="submit" class="btn btn-primary mt-4">Cadastrar Empréstimo</button>
            </form>
        </div>
    `;
    
    document.getElementById('add-form').addEventListener('submit', (e) => {
        e.preventDefault();
        
        const newDebtor = {
            id: Date.now().toString(),
            name: document.getElementById('f-name').value,
            phone: document.getElementById('f-phone').value.replace(/\D/g, ''),
            principalAmount: Number(document.getElementById('f-amount').value),
            interestRate: Number(document.getElementById('f-rate').value),
            interestType: document.getElementById('f-type').value,
            interestFrequency: document.getElementById('f-freq').value,
            startDate: new Date(document.getElementById('f-date').value).toISOString(),
            status: 'active',
            payments: []
        };
        
        debtors.push(newDebtor);
        saveDebtors();
        navigate('debtors');
    });
}

function renderDebtorDetail(id) {
    const debtor = debtors.find(d => d.id === id);
    if (!debtor) {
        navigate('debtors');
        return;
    }
    
    const remaining = calculateRemainingBalance(debtor);
    const totalOwed = calculateTotalOwed(debtor);
    const isPaid = remaining <= 0;
    
    if (isPaid && debtor.status !== 'paid') {
        debtor.status = 'paid';
        saveDebtors();
    } else if (!isPaid && debtor.status === 'paid') {
        debtor.status = 'active';
        saveDebtors();
    }
    
    let paymentsHtml = debtor.payments.length === 0 
        ? '<p class="text-center text-muted" style="padding: 2rem;">Nenhum pagamento registrado.</p>'
        : debtor.payments.map((p, index) => `
            <div class="animate-fade-in-up" style="animation-delay: ${index * 0.05}s; display: flex; justify-content: space-between; align-items: center; padding: 1rem; border-bottom: 1px solid var(--border-color);">
                <div class="flex items-center gap-4">
                    <div style="width: 40px; height: 40px; border-radius: 50%; background: rgba(16, 185, 129, 0.15); display: flex; align-items: center; justify-content: center; color: var(--emerald-500);">
                        <i class="ph ph-check-circle"></i>
                    </div>
                    <div>
                        <p style="font-weight: 600; color: var(--emerald-500);">${formatCurrency(p.amount)}</p>
                        <p class="text-xs text-muted">${new Date(p.date).toLocaleString('pt-BR')}</p>
                    </div>
                </div>
                <button onclick="deletePayment('${p.id}')" style="background: none; border: none; color: var(--text-muted); cursor: pointer; transition: color 0.2s;">
                    <i class="ph ph-trash" style="font-size: 1.25rem;"></i>
                </button>
            </div>
        `).join('');

    mainContent.innerHTML = `
        <div class="flex items-center mb-6 animate-fade-in-up stagger-1">
            <button onclick="navigate('debtors')" class="icon-btn" style="margin-right: 1rem; width: 40px; height: 40px; color: var(--text-main);">
                <i class="ph ph-arrow-left"></i>
            </button>
            <div>
                <h1 style="font-size: 1.5rem;">${debtor.name}</h1>
                <p class="text-sm text-muted">${debtor.phone || 'Sem telefone'}</p>
            </div>
        </div>
        
        <div class="grid-2 animate-fade-in-up stagger-2">
            <div class="card col-span-2" style="background: linear-gradient(to bottom right, var(--bg-card), var(--bg-main)); border-color: rgba(245, 158, 11, 0.2);">
                <div class="flex justify-between">
                    <div>
                        <p class="text-sm text-muted">Saldo Devedor</p>
                        <h2 class="${isPaid ? 'text-emerald' : 'text-gradient-gold'}" style="font-size: 2.25rem; margin-top: 0.5rem;">
                            ${formatCurrency(remaining)}
                        </h2>
                    </div>
                    <div style="background: ${isPaid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'}; color: ${isPaid ? 'var(--emerald-500)' : 'var(--gold-500)'}; padding: 0.25rem 0.75rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; height: fit-content; text-transform: uppercase;">
                        ${isPaid ? 'Quitado' : 'Ativo'}
                    </div>
                </div>
                
                <div class="flex gap-4 mt-6">
                    <button class="btn btn-primary" style="flex: 1;" onclick="showPaymentModal()" ${isPaid ? 'disabled' : ''}>
                        <i class="ph ph-currency-dollar" style="margin-right: 0.5rem; font-size: 1.25rem;"></i> Receber
                    </button>
                    ${debtor.phone ? `
                    <button class="btn" style="flex: 1; background: rgba(37, 211, 102, 0.1); color: #25D366; border: 1px solid rgba(37, 211, 102, 0.2);" onclick="sendWhatsApp()">
                        <i class="ph ph-whatsapp-logo" style="margin-right: 0.5rem; font-size: 1.25rem;"></i> Cobrar
                    </button>
                    ` : ''}
                </div>
            </div>
            
            <div class="card">
                <p class="text-xs text-muted uppercase mb-2">Emprestado</p>
                <p style="font-size: 1.125rem; font-weight: 600;">${formatCurrency(debtor.principalAmount)}</p>
                <p class="text-xs text-muted mt-2">${debtor.interestRate}% por ${debtor.interestFrequency === 'daily' ? 'dia' : debtor.interestFrequency === 'weekly' ? 'semana' : 'mês'}</p>
            </div>
            
            <div class="card">
                <p class="text-xs text-muted uppercase mb-2">Data Inicial</p>
                <p style="font-size: 1.125rem; font-weight: 600;">${new Date(debtor.startDate).toLocaleDateString('pt-BR')}</p>
                <p class="text-xs text-muted mt-2">Total c/ juros: ${formatCurrency(totalOwed)}</p>
            </div>
        </div>
        
        <div class="mt-6 animate-fade-in-up stagger-3">
            <h3 class="mb-4 flex items-center" style="font-size: 1.125rem;">
                <i class="ph ph-calendar text-gold" style="margin-right: 0.5rem; font-size: 1.25rem;"></i> Histórico de Pagamentos
            </h3>
            <div class="card" style="padding: 0; overflow: hidden;">
                ${paymentsHtml}
            </div>
        </div>
        
        <div class="mt-6 pt-6 animate-fade-in-up stagger-4" style="border-top: 1px solid var(--border-color);">
            <button class="btn btn-danger" onclick="deleteDebtor()">
                <i class="ph ph-trash" style="margin-right: 0.5rem; font-size: 1.25rem;"></i> Excluir Devedor
            </button>
        </div>
        
        <!-- Payment Modal -->
        <div id="payment-modal" class="modal-overlay hidden">
            <div class="card modal-content" style="width: 100%; max-width: 400px; border-color: rgba(245, 158, 11, 0.3); box-shadow: var(--shadow-gold);">
                <h3 style="font-size: 1.25rem; margin-bottom: 1rem;">Registrar Pagamento</h3>
                <p class="text-sm text-muted mb-4">Saldo atual: <strong style="color: var(--text-main);">${formatCurrency(remaining)}</strong></p>
                
                <div class="input-group">
                    <label>Valor Recebido (R$)</label>
                    <div class="input-wrapper">
                        <i class="ph ph-currency-dollar"></i>
                        <input type="number" id="payment-amount" step="0.01" placeholder="0.00">
                    </div>
                </div>
                
                <div class="flex gap-4 mt-6">
                    <button class="btn" style="flex: 1; background: transparent; border: 1px solid var(--border-color); color: var(--text-main);" onclick="hidePaymentModal()">Cancelar</button>
                    <button class="btn btn-primary" style="flex: 1;" onclick="confirmPayment()">Confirmar</button>
                </div>
            </div>
        </div>
    `;
}

window.showPaymentModal = function() {
    document.getElementById('payment-modal').classList.remove('hidden');
}

window.hidePaymentModal = function() {
    document.getElementById('payment-modal').classList.add('hidden');
}

window.confirmPayment = function() {
    const amount = Number(document.getElementById('payment-amount').value);
    if (amount > 0) {
        const debtor = debtors.find(d => d.id === selectedDebtorId);
        debtor.payments.push({
            id: Date.now().toString(),
            amount: amount,
            date: new Date().toISOString()
        });
        saveDebtors();
        hidePaymentModal();
        render();
    }
}

window.deletePayment = function(paymentId) {
    if(confirm('Tem certeza que deseja excluir este pagamento?')) {
        const debtor = debtors.find(d => d.id === selectedDebtorId);
        debtor.payments = debtor.payments.filter(p => p.id !== paymentId);
        saveDebtors();
        render();
    }
}

window.deleteDebtor = function() {
    if(confirm('Tem certeza que deseja excluir este devedor? Esta ação não pode ser desfeita.')) {
        debtors = debtors.filter(d => d.id !== selectedDebtorId);
        saveDebtors();
        navigate('debtors');
    }
}

window.sendWhatsApp = function() {
    const debtor = debtors.find(d => d.id === selectedDebtorId);
    if (!debtor || !debtor.phone) return;
    
    const remaining = calculateRemainingBalance(debtor);
    const amountStr = formatCurrency(remaining);
    const freqMap = { daily: 'dia', weekly: 'semana', monthly: 'mês' };
    const freqStr = freqMap[debtor.interestFrequency || 'monthly'];
    
    let message = `Olá ${debtor.name}, lembrete do seu saldo de ${amountStr}. O juros é cobrado por ${freqStr}.`;
    
    const url = `https://wa.me/55${debtor.phone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
}

function renderPaymentScreen() {
    app.innerHTML = `
        <div class="animate-fade-in-up" style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; padding: 1rem; text-align: center;">
            <div class="card modal-content" style="max-width: 400px; width: 100%; border-color: rgba(245, 158, 11, 0.3); padding: 2.5rem 2rem; box-shadow: var(--shadow-gold);">
                <div style="width: 72px; height: 72px; background: rgba(245, 158, 11, 0.15); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.5rem auto; color: var(--gold-500); font-size: 2.5rem; border: 1px solid rgba(245, 158, 11, 0.2);">
                    <i class="ph ph-lock-key"></i>
                </div>
                
                <h1 style="font-size: 1.75rem; margin-bottom: 1rem;">Tempo de Uso Expirado</h1>
                
                <p class="text-muted mb-6" style="line-height: 1.6;">
                    Seu período de 30 dias terminou. Se quiser continuar usando o aplicativo normalmente e manter todos os seus dados salvos, é necessário realizar uma transferência de <strong style="color: var(--text-main);">R$ 20,00</strong>.
                </p>
                
                <div style="background: rgba(0,0,0,0.2); border: 1px solid var(--border-color); border-radius: 1rem; padding: 1.25rem; margin-bottom: 1.5rem;">
                    <p class="text-xs text-muted mb-2 font-bold uppercase tracking-wider">Chave PIX (Celular/CPF)</p>
                    <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-main); padding: 1rem; border-radius: 0.75rem; border: 1px solid var(--border-color);">
                        <span style="font-family: var(--font-mono, monospace); font-size: 1.25rem; font-weight: 600; letter-spacing: 1px;">05480342223</span>
                        <button onclick="copyPix()" class="icon-btn" style="width: 40px; height: 40px;">
                            <i class="ph ph-copy" id="copy-icon"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

window.copyPix = function() {
    navigator.clipboard.writeText("05480342223");
    const icon = document.getElementById('copy-icon');
    icon.className = "ph ph-check-circle text-emerald";
    setTimeout(() => {
        icon.className = "ph ph-copy";
    }, 2000);
}

// Start App
init();
