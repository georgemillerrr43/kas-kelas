<?php
// ================================================
// transactions.php — API Transaksi
// GET    /api/transactions.php          → ambil semua
// POST   /api/transactions.php          → tambah baru
// DELETE /api/transactions.php?id=xxx   → hapus
// ================================================

require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

// ---- GET: Ambil semua transaksi ----
if ($method === 'GET') {
    $sql = "SELECT * FROM transactions ORDER BY date DESC, created_at DESC";
    $stmt = $db->query($sql);
    $rows = $stmt->fetchAll();

    // Convert amount ke number
    foreach ($rows as &$row) {
        $row['amount'] = (float) $row['amount'];
    }

    respond($rows);
}

// ---- POST: Tambah transaksi baru ----
if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);

    if (!$body) respondError('Data tidak valid');

    $id          = generateId();
    $type        = $body['type'] ?? '';
    $description = trim($body['description'] ?? '');
    $amount      = (float)($body['amount'] ?? 0);
    $category    = $body['category'] ?? 'lainnya';
    $date        = $body['date'] ?? date('Y-m-d');
    $member_id   = $body['memberId'] ?? null;

    if (!in_array($type, ['income', 'expense'])) respondError('Jenis transaksi tidak valid');
    if (empty($description)) respondError('Keterangan tidak boleh kosong');
    if ($amount <= 0) respondError('Jumlah harus lebih dari 0');

    $stmt = $db->prepare(
        "INSERT INTO transactions (id, type, description, amount, category, date, member_id)
         VALUES (:id, :type, :desc, :amount, :cat, :date, :mid)"
    );

    $stmt->execute([
        ':id'     => $id,
        ':type'   => $type,
        ':desc'   => $description,
        ':amount' => $amount,
        ':cat'    => $category,
        ':date'   => $date,
        ':mid'    => $member_id,
    ]);

    respond([
        'id'          => $id,
        'type'        => $type,
        'description' => $description,
        'amount'      => $amount,
        'category'    => $category,
        'date'        => $date,
        'memberId'    => $member_id,
        'created_at'  => date('Y-m-d H:i:s'),
    ], 201);
}

// ---- DELETE: Hapus transaksi ----
if ($method === 'DELETE') {
    $id = $_GET['id'] ?? '';
    if (empty($id)) respondError('ID tidak boleh kosong');

    $stmt = $db->prepare("DELETE FROM transactions WHERE id = :id");
    $stmt->execute([':id' => $id]);

    if ($stmt->rowCount() === 0) respondError('Transaksi tidak ditemukan', 404);

    respond(['success' => true, 'message' => 'Transaksi berhasil dihapus']);
}

respondError('Method tidak didukung', 405);
