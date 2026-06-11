<?php
// ================================================
// members.php — API Anggota
// GET    /api/members.php           → ambil semua
// POST   /api/members.php           → tambah baru
// PUT    /api/members.php?id=xxx    → update paid_months
// DELETE /api/members.php?id=xxx    → hapus anggota
// ================================================

require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

// ---- GET: Ambil semua anggota ----
if ($method === 'GET') {
    $stmt = $db->query("SELECT * FROM members ORDER BY number ASC, name ASC");
    $rows = $stmt->fetchAll();

    foreach ($rows as &$row) {
        $row['paidMonths'] = $row['paid_months'] ? json_decode($row['paid_months'], true) : [];
        unset($row['paid_months']);
        if ($row['number'] !== null) $row['number'] = (int)$row['number'];
    }

    respond($rows);
}

// ---- POST: Tambah anggota baru ----
if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body) respondError('Data tidak valid');

    $id     = generateId();
    $name   = trim($body['name'] ?? '');
    $number = isset($body['number']) && $body['number'] !== '' ? (int)$body['number'] : null;

    if (empty($name)) respondError('Nama tidak boleh kosong');

    // Cek duplikat nama
    $check = $db->prepare("SELECT id FROM members WHERE LOWER(name) = LOWER(:name)");
    $check->execute([':name' => $name]);
    if ($check->fetch()) respondError('Anggota dengan nama tersebut sudah ada');

    $stmt = $db->prepare(
        "INSERT INTO members (id, name, number, paid_months) VALUES (:id, :name, :num, :pm)"
    );
    $stmt->execute([
        ':id'   => $id,
        ':name' => $name,
        ':num'  => $number,
        ':pm'   => json_encode(new stdClass()),
    ]);

    respond([
        'id'         => $id,
        'name'       => $name,
        'number'     => $number,
        'paidMonths' => [],
        'created_at' => date('Y-m-d H:i:s'),
    ], 201);
}

// ---- PUT: Update paid_months (tandai bayar/belum) ----
if ($method === 'PUT') {
    $id = $_GET['id'] ?? '';
    if (empty($id)) respondError('ID tidak boleh kosong');

    $body = json_decode(file_get_contents('php://input'), true);
    if (!isset($body['paidMonths'])) respondError('Data paidMonths tidak ada');

    $paidMonths = $body['paidMonths'];

    $stmt = $db->prepare("UPDATE members SET paid_months = :pm WHERE id = :id");
    $stmt->execute([
        ':pm' => json_encode($paidMonths),
        ':id' => $id,
    ]);

    if ($stmt->rowCount() === 0) respondError('Anggota tidak ditemukan', 404);

    respond(['success' => true, 'paidMonths' => $paidMonths]);
}

// ---- DELETE: Hapus anggota ----
if ($method === 'DELETE') {
    $id = $_GET['id'] ?? '';
    if (empty($id)) respondError('ID tidak boleh kosong');

    $stmt = $db->prepare("DELETE FROM members WHERE id = :id");
    $stmt->execute([':id' => $id]);

    if ($stmt->rowCount() === 0) respondError('Anggota tidak ditemukan', 404);

    respond(['success' => true, 'message' => 'Anggota berhasil dihapus']);
}

respondError('Method tidak didukung', 405);
