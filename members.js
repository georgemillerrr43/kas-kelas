/* ========================================
   MEMBERS.JS — Anggota & Iuran
   Versi: PHP + MySQL API
   ======================================== */

function renderMembersTable() {
  const month     = parseInt(document.getElementById('iuran-month').value);
  const year      = parseInt(document.getElementById('iuran-year').value);
  const searchVal = (document.getElementById('member-search').value || '').toLowerCase();
  const key       = `${year}-${month}`;

  const tbody = document.getElementById('members-tbody');
  const empty = document.getElementById('members-empty');

  let filtered = state.members.filter(m => m.name.toLowerCase().includes(searchVal));
  filtered.sort((a, b) => {
    if (a.number && b.number) return a.number - b.number;
    if (a.number) return -1;
    if (b.number) return 1;
    return a.name.localeCompare(b.name);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';

  tbody.innerHTML = filtered.map((m, i) => {
    const paidMonths = m.paidMonths || {};
    const isPaid     = !!paidMonths[key];
    const payDate    = paidMonths[key] ? formatDate(paidMonths[key]) : '-';

    return `
      <tr>
        <td style="color:var(--text-muted)">${m.number || (i + 1)}</td>
        <td style="color:var(--text-primary);font-weight:500">${escHtml(m.name)}</td>
        <td>
          ${isPaid
            ? `<span class="status-paid">✓ Sudah Bayar</span>`
            : `<span class="status-unpaid">✗ Belum Bayar</span>`}
        </td>
        <td>${payDate}</td>
        <td>
          <div style="display:flex;gap:6px;align-items:center">
            ${!isPaid
              ? `<button class="btn-icon pay-btn" onclick="markPaid('${m.id}', '${key}')">✓ Tandai Bayar</button>`
              : `<button class="btn-icon pay-btn" style="background:rgba(239,68,68,0.1);color:var(--accent-red)" onclick="unmarkPaid('${m.id}', '${key}')">↩ Batalkan</button>`}
            <button class="btn-icon delete-btn" onclick="deleteMember('${m.id}')">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterMembers() { renderMembersTable(); }

// ---- MARK PAID ----
async function markPaid(memberId, monthKey) {
  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  if (!member.paidMonths) member.paidMonths = {};
  member.paidMonths[monthKey] = new Date().toISOString().split('T')[0];

  try {
    await apiFetch('/members.php?id=' + memberId, {
      method: 'PUT',
      body: JSON.stringify({ paidMonths: member.paidMonths })
    });
    const [year, month] = monthKey.split('-').map(Number);
    const monthName = new Date(year, month, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    renderMembersTable();
    showToast(`✅ ${member.name} sudah bayar iuran ${monthName}`, 'success');
  } catch (e) {
    // Rollback
    delete member.paidMonths[monthKey];
  }
}

// ---- UNMARK PAID ----
async function unmarkPaid(memberId, monthKey) {
  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  const backup = member.paidMonths[monthKey];
  delete member.paidMonths[monthKey];

  try {
    await apiFetch('/members.php?id=' + memberId, {
      method: 'PUT',
      body: JSON.stringify({ paidMonths: member.paidMonths })
    });
    renderMembersTable();
    showToast(`↩ Pembayaran ${member.name} dibatalkan`, 'info');
  } catch (e) {
    member.paidMonths[monthKey] = backup;
  }
}

// ---- ADD MEMBER ----
async function submitMember(event) {
  event.preventDefault();

  const name   = document.getElementById('member-name').value.trim();
  const number = document.getElementById('member-number').value.trim();

  if (!name) { showToast('Nama anggota tidak boleh kosong!', 'error'); return; }

  try {
    const member = await apiFetch('/members.php', {
      method: 'POST',
      body: JSON.stringify({ name, number: number ? parseInt(number) : null })
    });
    state.members.push(member);
    closeModal('add-member-modal');
    renderMembersTable();
    document.getElementById('total-members').textContent = state.members.length + ' orang';
    showToast(`✅ Anggota "${name}" berhasil ditambahkan!`, 'success');
  } catch (e) {}
}

// ---- DELETE MEMBER ----
function deleteMember(id) {
  const member = state.members.find(m => m.id === id);
  if (!member) return;

  confirmDelete(`Hapus anggota "${member.name}"?`, async () => {
    try {
      await apiFetch('/members.php?id=' + id, { method: 'DELETE' });
      state.members = state.members.filter(m => m.id !== id);
      renderMembersTable();
      document.getElementById('total-members').textContent = state.members.length + ' orang';
      showToast(`🗑️ Anggota "${member.name}" telah dihapus`, 'info');
    } catch (e) {}
  });
}
