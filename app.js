/* ========================================
   APP.JS — Core Data, State & Routing
   Versi: PHP + MySQL (aaPanel)
   ======================================== */

// ---- API BASE URL ----
// Saat di aaPanel, ini otomatis pakai domain/IP server kamu
const API_BASE = './api';

// ---- STATE ----
let state = {
  transactions: [],
  members: [],
  currentPage: 'dashboard',
  loading: false
};

// ---- API HELPERS ----
async function apiFetch(endpoint, options = {}) {
  try {
    const res = await fetch(API_BASE + endpoint, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
    return data;
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
    throw err;
  }
}

// ---- LOAD DATA FROM DB ----
async function loadAll() {
  setLoading(true);
  try {
    const [transactions, members] = await Promise.all([
      apiFetch('/transactions.php'),
      apiFetch('/members.php')
    ]);
    state.transactions = transactions;
    state.members = members;
  } finally {
    setLoading(false);
  }
}

// ---- LOADING UI ----
function setLoading(val) {
  state.loading = val;
  document.getElementById('loading-overlay').style.display = val ? 'flex' : 'none';
}

// ---- HELPERS ----
function formatRupiah(amount) {
  if (isNaN(amount)) return 'Rp 0';
  return 'Rp ' + Math.abs(amount).toLocaleString('id-ID');
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function getTotalIncome() {
  return state.transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
}

function getTotalExpense() {
  return state.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
}

function getBalance() {
  return getTotalIncome() - getTotalExpense();
}

const CATEGORY_LABELS = {
  iuran: 'Iuran Kas', donasi: 'Donasi', atk: 'ATK & Keperluan',
  konsumsi: 'Konsumsi', kegiatan: 'Kegiatan', lainnya: 'Lainnya'
};

// ---- NAVIGATION ----
function navigate(page) {
  state.currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const pageEl = document.getElementById('page-' + page);
  const navEl  = document.getElementById('nav-' + page);

  if (pageEl) pageEl.classList.add('active');
  if (navEl)  navEl.classList.add('active');

  const titles = { dashboard: 'Dashboard', members: 'Anggota', transactions: 'Transaksi', history: 'Riwayat' };
  document.getElementById('page-title').textContent = titles[page] || page;

  closeSidebar();
  refreshPage(page);
}

function refreshPage(page) {
  if (page === 'dashboard')    renderDashboard();
  if (page === 'members')      renderMembersTable();
  if (page === 'transactions') renderTransactionPage();
  if (page === 'history')      renderHistory();
}

// ---- SIDEBAR ----
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('show');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

// ---- MODALS ----
function openModal(id) {
  document.getElementById(id).classList.add('open');
  const form = document.getElementById(id).querySelector('form');
  if (form) form.reset();
  const today = new Date().toISOString().split('T')[0];
  document.getElementById(id).querySelectorAll('input[type="date"]').forEach(d => d.value = today);
  if (id === 'add-transaction-modal') setModalType('income');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function closeModalOutside(event, id) {
  if (event.target.id === id) closeModal(id);
}

// ---- TOAST ----
let toastTimeout;
function showToast(message, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = message;
  t.className = 'toast ' + type;
  t.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.classList.remove('show'), 3000);
}

// ---- CONFIRM DELETE ----
let pendingDeleteFn = null;
function confirmDelete(message, fn) {
  document.getElementById('confirm-message').textContent = message;
  pendingDeleteFn = fn;
  openModal('confirm-modal');
}

document.getElementById('confirm-delete-btn').onclick = () => {
  if (pendingDeleteFn) pendingDeleteFn();
  closeModal('confirm-modal');
  pendingDeleteFn = null;
};

// ---- NAV LINKS ----
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    navigate(item.dataset.page);
  });
});

// ---- TOPBAR DATE ----
function updateTopbarDate() {
  const now = new Date();
  document.getElementById('topbar-date').textContent =
    now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function updateSidebarBalance() {
  document.getElementById('sidebar-balance').textContent = formatRupiah(getBalance());
}

// ---- INIT ----
document.addEventListener('DOMContentLoaded', async () => {
  updateTopbarDate();

  // Populate year selectors
  const now = new Date();
  const currentYear = now.getFullYear();
  ['iuran-year', 'filter-year'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    for (let y = currentYear; y >= currentYear - 3; y--) {
      const opt = document.createElement('option');
      opt.value = y; opt.textContent = y;
      el.appendChild(opt);
    }
  });

  document.getElementById('iuran-month').value = now.getMonth();

  const today = now.toISOString().split('T')[0];
  document.getElementById('transaction-date').value = today;
  document.getElementById('modal-date').value = today;

  // Load data dari database
  await loadAll();
  updateSidebarBalance();
  navigate('dashboard');
});
