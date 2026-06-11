/* ========================================
   TRANSACTIONS.JS — Transaksi & Riwayat & PDF
   Versi: PHP + MySQL API
   ======================================== */

function setType(type) {
  document.getElementById('transaction-type').value = type;
  document.getElementById('type-income').classList.toggle('active', type === 'income');
  document.getElementById('type-expense').classList.toggle('active', type === 'expense');
  const mf = document.getElementById('member-field');
  if (mf) mf.style.display = type === 'income' ? 'block' : 'none';
  updateCategoryOptions('transaction-category', type);
}

function setModalType(type) {
  document.getElementById('modal-transaction-type').value = type;
  document.getElementById('modal-type-income').classList.toggle('active', type === 'income');
  document.getElementById('modal-type-expense').classList.toggle('active', type === 'expense');
  updateCategoryOptions('modal-category', type);
}

function updateCategoryOptions(selectId, type) {
  const sel = document.getElementById(selectId);
  const incomeOpts  = [{ value:'iuran', label:'Iuran Kas' }, { value:'donasi', label:'Donasi' }, { value:'lainnya', label:'Lainnya' }];
  const expenseOpts = [{ value:'atk', label:'ATK & Keperluan' }, { value:'konsumsi', label:'Konsumsi' }, { value:'kegiatan', label:'Kegiatan' }, { value:'lainnya', label:'Lainnya' }];
  const opts = type === 'income' ? incomeOpts : expenseOpts;
  sel.innerHTML = opts.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
}

function renderTransactionPage() {
  populateMemberDropdown();
  updateMonthSummary();
}

function populateMemberDropdown() {
  const sel = document.getElementById('transaction-member');
  if (!sel) return;
  sel.innerHTML = '<option value="">-- Pilih Anggota --</option>';
  state.members.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.name;
    sel.appendChild(opt);
  });
}

function updateMonthSummary() {
  const now = new Date();
  const month = now.getMonth();
  const year  = now.getFullYear();
  const monthTx = state.transactions.filter(t => {
    const d = new Date(t.date + 'T00:00:00');
    return d.getMonth() === month && d.getFullYear() === year;
  });
  const inc = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  document.getElementById('month-income').textContent  = formatRupiah(inc);
  document.getElementById('month-expense').textContent = formatRupiah(exp);
  document.getElementById('month-balance').textContent = formatRupiah(inc - exp);
}

// ---- SUBMIT TRANSACTION (halaman transaksi) ----
async function submitTransaction(event) {
  event.preventDefault();
  const type        = document.getElementById('transaction-type').value;
  const description = document.getElementById('transaction-desc').value.trim();
  const amount      = parseFloat(document.getElementById('transaction-amount').value);
  const category    = document.getElementById('transaction-category').value;
  const date        = document.getElementById('transaction-date').value;
  const memberId    = document.getElementById('transaction-member').value;

  if (!description || !amount || !date) { showToast('Harap isi semua field!', 'error'); return; }

  try {
    const tx = await apiFetch('/transactions.php', {
      method: 'POST',
      body: JSON.stringify({ type, description, amount, category, date, memberId: memberId || null })
    });
    state.transactions.unshift(tx);
    document.getElementById('transaction-form').reset();
    document.getElementById('transaction-date').value = new Date().toISOString().split('T')[0];
    setType('income');
    updateMonthSummary();
    updateSidebarBalance();
    showToast('✅ Transaksi berhasil disimpan!', 'success');
  } catch (e) { /* error sudah ditampilkan oleh apiFetch */ }
}

// ---- SUBMIT TRANSACTION (modal quick-add) ----
async function submitModalTransaction(event) {
  event.preventDefault();
  const type        = document.getElementById('modal-transaction-type').value;
  const description = document.getElementById('modal-desc').value.trim();
  const amount      = parseFloat(document.getElementById('modal-amount').value);
  const category    = document.getElementById('modal-category').value;
  const date        = document.getElementById('modal-date').value;

  if (!description || !amount || !date) { showToast('Harap isi semua field!', 'error'); return; }

  try {
    const tx = await apiFetch('/transactions.php', {
      method: 'POST',
      body: JSON.stringify({ type, description, amount, category, date, memberId: null })
    });
    state.transactions.unshift(tx);
    closeModal('add-transaction-modal');
    updateSidebarBalance();
    refreshPage(state.currentPage);
    showToast('✅ Transaksi berhasil disimpan!', 'success');
  } catch (e) {}
}

// ---- HISTORY ----
function renderHistory() {
  const typeFilter  = document.getElementById('filter-type').value;
  const monthFilter = document.getElementById('filter-month').value;
  const yearFilter  = document.getElementById('filter-year').value;

  let filtered = [...state.transactions];
  if (typeFilter !== 'all') filtered = filtered.filter(t => t.type === typeFilter);
  if (monthFilter !== 'all') {
    const m = parseInt(monthFilter);
    filtered = filtered.filter(t => new Date(t.date + 'T00:00:00').getMonth() === m);
  }
  if (yearFilter) {
    const y = parseInt(yearFilter);
    filtered = filtered.filter(t => new Date(t.date + 'T00:00:00').getFullYear() === y);
  }
  filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

  document.getElementById('history-count').textContent = filtered.length + ' transaksi';

  const tbody = document.getElementById('history-tbody');
  const empty = document.getElementById('history-empty');

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  tbody.innerHTML = filtered.map(tx => `
    <tr>
      <td>${formatDate(tx.date)}</td>
      <td style="color:var(--text-primary);max-width:200px">
        <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(tx.description)}</div>
        ${tx.member_id ? `<div style="font-size:11px;color:var(--text-muted)">${getMemberName(tx.member_id)}</div>` : ''}
      </td>
      <td><span class="cat-badge">${CATEGORY_LABELS[tx.category] || tx.category}</span></td>
      <td><span class="${tx.type === 'income' ? 'type-badge-income' : 'type-badge-expense'}">${tx.type === 'income' ? '📈 Pemasukan' : '📉 Pengeluaran'}</span></td>
      <td>
        <span style="color:${tx.type === 'income' ? 'var(--accent-green)' : 'var(--accent-red)'};font-weight:700">
          ${tx.type === 'income' ? '+' : '-'}${formatRupiah(tx.amount)}
        </span>
      </td>
      <td><button class="btn-icon delete-btn" onclick="deleteTransaction('${tx.id}')">🗑️</button></td>
    </tr>
  `).join('');
}

function filterHistory() { renderHistory(); }

function getMemberName(id) {
  const m = state.members.find(m => m.id === id);
  return m ? m.name : '';
}

// ---- DELETE TRANSACTION ----
function deleteTransaction(id) {
  const tx = state.transactions.find(t => t.id === id);
  if (!tx) return;
  confirmDelete(`Hapus transaksi "${tx.description}" senilai ${formatRupiah(tx.amount)}?`, async () => {
    try {
      await apiFetch('/transactions.php?id=' + id, { method: 'DELETE' });
      state.transactions = state.transactions.filter(t => t.id !== id);
      renderHistory();
      updateSidebarBalance();
      showToast('🗑️ Transaksi berhasil dihapus', 'info');
    } catch (e) {}
  });
}

// ========================================
// PDF EXPORT
// ========================================
function exportPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const now = new Date();

  const typeFilter  = document.getElementById('filter-type').value;
  const monthFilter = document.getElementById('filter-month').value;
  const yearFilter  = document.getElementById('filter-year').value;

  let filtered = [...state.transactions];
  if (typeFilter !== 'all') filtered = filtered.filter(t => t.type === typeFilter);
  if (monthFilter !== 'all') filtered = filtered.filter(t => new Date(t.date + 'T00:00:00').getMonth() === parseInt(monthFilter));
  if (yearFilter) filtered = filtered.filter(t => new Date(t.date + 'T00:00:00').getFullYear() === parseInt(yearFilter));
  filtered.sort((a, b) => new Date(a.date) - new Date(b.date));

  const totalIncome  = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance      = totalIncome - totalExpense;

  const pageW = 210, margin = 15, contentW = pageW - (margin * 2);

  // Header
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 0, pageW, 35, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20); doc.setFont('helvetica', 'bold');
  doc.text('KAS KELAS', margin, 15);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text('Laporan Keuangan Kas Kelas', margin, 22);
  doc.text('Dicetak: ' + now.toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' }), margin, 28);

  const monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  let filterInfo = 'Semua Data';
  if (monthFilter !== 'all') filterInfo = monthNames[parseInt(monthFilter)] + (yearFilter ? ` ${yearFilter}` : '');
  if (typeFilter !== 'all') filterInfo += (filterInfo !== 'Semua Data' ? ' • ' : '') + (typeFilter === 'income' ? 'Pemasukan' : 'Pengeluaran');
  doc.text('Periode: ' + filterInfo, pageW - margin, 28, { align: 'right' });

  // Summary cards
  let y = 45;
  const cardW = (contentW - 8) / 3;
  function drawCard(x, y, w, label, value, color) {
    doc.setFillColor(...color); doc.setGlobalAlpha(0.1);
    doc.roundedRect(x, y, w, 22, 3, 3, 'F');
    doc.setGlobalAlpha(1);
    doc.setDrawColor(...color); doc.setLineWidth(0.5);
    doc.roundedRect(x, y, w, 22, 3, 3, 'S');
    doc.setTextColor(150,150,150); doc.setFontSize(7); doc.setFont('helvetica','normal');
    doc.text(label.toUpperCase(), x+5, y+8);
    doc.setTextColor(...color); doc.setFontSize(10); doc.setFont('helvetica','bold');
    doc.text(value, x+5, y+17, { maxWidth: w-10 });
  }
  drawCard(margin, y, cardW, 'Total Pemasukan', formatRupiah(totalIncome), [16,185,129]);
  drawCard(margin+cardW+4, y, cardW, 'Total Pengeluaran', formatRupiah(totalExpense), [239,68,68]);
  drawCard(margin+(cardW+4)*2, y, cardW, 'Saldo', formatRupiah(balance), [124,58,237]);

  y += 30;
  // Table header
  doc.setFillColor(30,30,50); doc.rect(margin, y, contentW, 8, 'F');
  doc.setTextColor(148,163,184); doc.setFontSize(8); doc.setFont('helvetica','bold');
  const cols = { date: margin+2, desc: margin+32, cat: margin+100, type: margin+130, amount: margin+160 };
  doc.text('TANGGAL', cols.date, y+5.5);
  doc.text('KETERANGAN', cols.desc, y+5.5);
  doc.text('KATEGORI', cols.cat, y+5.5);
  doc.text('JENIS', cols.type, y+5.5);
  doc.text('JUMLAH', cols.amount, y+5.5);
  y += 10;

  doc.setFont('helvetica','normal'); doc.setFontSize(8);
  filtered.forEach((tx, i) => {
    if (y > 270) { doc.addPage(); y = 15; }
    if (i % 2 === 0) { doc.setFillColor(245,245,252); doc.rect(margin, y-3, contentW, 7.5, 'F'); }
    doc.setTextColor(80,80,100);
    doc.text(formatDate(tx.date), cols.date, y+2);
    doc.text(tx.description.length > 28 ? tx.description.substring(0,26)+'...' : tx.description, cols.desc, y+2);
    doc.text(CATEGORY_LABELS[tx.category] || tx.category, cols.cat, y+2);
    if (tx.type === 'income') {
      doc.setTextColor(16,185,129);
      doc.text('Pemasukan', cols.type, y+2);
      doc.text('+'+formatRupiah(tx.amount), cols.amount, y+2);
    } else {
      doc.setTextColor(239,68,68);
      doc.text('Pengeluaran', cols.type, y+2);
      doc.text('-'+formatRupiah(tx.amount), cols.amount, y+2);
    }
    y += 7.5;
  });

  y += 5;
  doc.setDrawColor(200,200,220); doc.setLineWidth(0.3);
  doc.line(margin, y, margin+contentW, y); y += 5;
  doc.setTextColor(80,80,100); doc.setFont('helvetica','bold'); doc.setFontSize(9);
  doc.text('TOTAL', margin, y);
  doc.setTextColor(16,185,129); doc.text('+'+formatRupiah(totalIncome), cols.amount, y); y += 6;
  doc.setTextColor(239,68,68); doc.text('-'+formatRupiah(totalExpense), cols.amount, y); y += 6;
  doc.setTextColor(124,58,237); doc.text('Saldo: '+formatRupiah(balance), cols.amount, y);

  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7); doc.setTextColor(150,150,150);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageW/2, 290, { align:'center' });
    doc.text('Kas Kelas — Generated by Kas Manager', pageW/2, 295, { align:'center' });
  }

  doc.save(`Laporan_Kas_${filterInfo.replace(/\s+/g,'_')}.pdf`);
  showToast('📄 PDF berhasil diexport!', 'success');
}
