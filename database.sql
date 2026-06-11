-- ================================================
-- KAS KELAS — Database Setup
-- Jalankan file ini di aaPanel > phpMyAdmin
-- ================================================

CREATE DATABASE IF NOT EXISTS kas_kelas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kas_kelas;

-- ---- Tabel Anggota ----
CREATE TABLE IF NOT EXISTS members (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  number INT DEFAULT NULL,
  paid_months JSON DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---- Tabel Transaksi ----
CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(36) PRIMARY KEY,
  type ENUM('income','expense') NOT NULL,
  description VARCHAR(255) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  category VARCHAR(50) DEFAULT 'lainnya',
  date DATE NOT NULL,
  member_id VARCHAR(36) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---- Index untuk performa ----
CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transactions_type ON transactions(type);
