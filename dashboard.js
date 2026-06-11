/* ========================================
   DASHBOARD.JS — Dashboard & Chart Logic
   ======================================== */

let financeChart = null;

function renderDashboard() {
  // Update stat cards
  document.getElementById('total-income').textContent = formatRupiah(getTotalIncome());
  document.getElementById('total-expense').textContent = formatRupiah(getTotalExpense());
  document.getElementById('total-balance').textContent = formatRupiah(getBalance());
  document.getElementById('total-members').textContent = state.members.length + ' orang';
  document.getElementById('sidebar-balance').textContent = formatRupiah(getBalance());

  renderIuranSummary();
  renderRecentTransactions();
  updateChart();
}

// ---- IURAN SUMMARY ----
function renderIuranSummary() {
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();
  const key = `${year}-${month}`;

  const total = state.members.length;
  let paid = 0;
  const unpaidMembers = [];

  state.members.forEach(m => {
    const paidMonths = m.paidMonths || {};
    if (paidMonths[key]) {
      paid++;
    } else {
      unpaidMembers.push(m.name);
    }
  });

  const unpaid = total - paid;
  const percent = total > 0 ? Math.round((paid / total) * 100) : 0;

  document.getElementById('iuran-badge').textContent = total + ' anggota';
  document.getElementById('paid-count').textContent = paid;
  document.getElementById('unpaid-count').textContent = unpaid;
  document.getElementById('iuran-progress').style.width = percent + '%';
  document.getElementById('iuran-percent').textContent = percent + '%';

  const list = document.getElementById('unpaid-list');
  list.innerHTML = '';

  if (unpaidMembers.length === 0) {
    if (total > 0) {
      list.innerHTML = '<div style="text-align:center;color:var(--accent-green);font-size:12px;padding:8px">✅ Semua anggota sudah bayar!</div>';
    }
    return;
  }

  unpaidMembers.slice(0, 5).forEach(name => {
    const chip = document.createElement('div');
    chip.className = 'unpaid-chip';
    chip.innerHTML = `<div class="unpaid-dot"></div><span>${name}</span>`;
    list.appendChild(chip);
  });

  if (unpaidMembers.length > 5) {
    const more = document.createElement('div');
    more.className = 'unpaid-chip';
    more.style.justifyContent = 'center';
    more.innerHTML = `<span style="color:var(--text-muted)">+${unpaidMembers.length - 5} lainnya belum bayar</span>`;
    list.appendChild(more);
  }
}

// ---- RECENT TRANSACTIONS ----
function renderRecentTransactions() {
  const container = document.getElementById('recent-transactions');
  const sorted = [...state.transactions].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);

  if (sorted.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><p>Belum ada transaksi</p></div>`;
    return;
  }

  container.innerHTML = sorted.map(tx => `
    <div class="transaction-item">
      <div class="tx-type-icon ${tx.type}">
        ${tx.type === 'income' ? '📈' : '📉'}
      </div>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(tx.description)}</div>
        <div class="tx-date">${formatDate(tx.date)}</div>
      </div>
      <span class="tx-category">${CATEGORY_LABELS[tx.category] || tx.category}</span>
      <span class="tx-amount ${tx.type}">
        ${tx.type === 'income' ? '+' : '-'}${formatRupiah(tx.amount)}
      </span>
    </div>
  `).join('');
}

// ---- CHART ----
function updateChart() {
  const months = parseInt(document.getElementById('chart-period').value) || 6;
  const labels = [];
  const incomeData = [];
  const expenseData = [];

  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthName = d.toLocaleDateString('id-ID', { month: 'short' });
    const year = d.getFullYear();
    const month = d.getMonth();

    labels.push(monthName);

    const monthIncome = state.transactions
      .filter(t => t.type === 'income' && new Date(t.date).getMonth() === month && new Date(t.date).getFullYear() === year)
      .reduce((s, t) => s + t.amount, 0);

    const monthExpense = state.transactions
      .filter(t => t.type === 'expense' && new Date(t.date).getMonth() === month && new Date(t.date).getFullYear() === year)
      .reduce((s, t) => s + t.amount, 0);

    incomeData.push(monthIncome);
    expenseData.push(monthExpense);
  }

  const ctx = document.getElementById('finance-chart').getContext('2d');

  if (financeChart) financeChart.destroy();

  financeChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Pemasukan',
          data: incomeData,
          backgroundColor: 'rgba(16,185,129,0.7)',
          borderColor: 'rgba(16,185,129,1)',
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false
        },
        {
          label: 'Pengeluaran',
          data: expenseData,
          backgroundColor: 'rgba(239,68,68,0.7)',
          borderColor: 'rgba(239,68,68,1)',
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            font: { family: 'Inter', size: 12 },
            usePointStyle: true,
            pointStyle: 'rectRounded'
          }
        },
        tooltip: {
          backgroundColor: '#1a1e35',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          callbacks: {
            label: ctx => ' ' + formatRupiah(ctx.raw)
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#94a3b8', font: { family: 'Inter', size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: {
            color: '#94a3b8',
            font: { family: 'Inter', size: 11 },
            callback: v => {
              if (v >= 1000000) return 'Rp ' + (v / 1000000).toFixed(1) + 'jt';
              if (v >= 1000) return 'Rp ' + (v / 1000).toFixed(0) + 'rb';
              return 'Rp ' + v;
            }
          }
        }
      }
    }
  });
}

// ---- HTML Escape ----
function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
