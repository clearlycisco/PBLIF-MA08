-- ============================================================
-- Database: db_sigma (Aplikasi SIGMA - PBLIF1-MA08)
-- Aktor: admin / pengurus (akses penuh) & anggota (self-service)
-- Kompatibel: MariaDB (Laragon) & MySQL 5.7 / 8.x
-- Akun Demo (Password di-hash dengan bcrypt / password_hash):
--   admin      / admin123  (Role: admin    - Akses Penuh)
--   3312611106 / 123456    (Role: pengurus - Petraeus Sitompul / Ketua)
--   3312611105 / 123456    (Role: pengurus - Danishagam Cisco / Wakil Ketua)
--   3312611903 / 123456    (Role: anggota  - Andi Pratama)
--   3312611904 / 123456    (Role: anggota  - Rina Wulandari)
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `db_sigma`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE `db_sigma`;

DROP TABLE IF EXISTS `peserta`;
DROP TABLE IF EXISTS `kegiatan`;
DROP TABLE IF EXISTS `kategori`;
DROP TABLE IF EXISTS `anggota`;
DROP TABLE IF EXISTS `users`;

-- 1. Tabel users (Autentikasi & Hak Akses: admin, pengurus, anggota)
CREATE TABLE `users` (
  `id_user` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `nama_lengkap` VARCHAR(100) NOT NULL,
  `role` ENUM('admin', 'pengurus', 'anggota') NOT NULL DEFAULT 'anggota',
  `nim` VARCHAR(20) NULL,
  `prodi` VARCHAR(100) NOT NULL DEFAULT 'D3 Teknik Informatika',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_user`),
  UNIQUE KEY `uq_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 2. Tabel anggota (Data Master Anggota / Pengurus)
CREATE TABLE `anggota` (
  `id_anggota` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nim` VARCHAR(20) NOT NULL,
  `nama_lengkap` VARCHAR(100) NOT NULL,
  `jabatan` VARCHAR(50) NOT NULL DEFAULT 'Anggota Aktif',
  PRIMARY KEY (`id_anggota`),
  UNIQUE KEY `uq_anggota_nim` (`nim`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 3. Tabel kategori (Kategori Agenda Kegiatan)
CREATE TABLE `kategori` (
  `id_kategori` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kategori` VARCHAR(100) NOT NULL,
  `keterangan` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`id_kategori`),
  UNIQUE KEY `uq_kategori_nama` (`nama_kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 4. Tabel kegiatan (Agenda Kegiatan Organisasi)
CREATE TABLE `kegiatan` (
  `id_kegiatan` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kegiatan` VARCHAR(150) NOT NULL,
  `tanggal` DATE NOT NULL,
  `jam` VARCHAR(10) NOT NULL,
  `kategori` VARCHAR(100) NOT NULL,
  `pic` VARCHAR(100) NOT NULL,
  `lokasi` VARCHAR(150) NOT NULL,
  `status` ENUM('Direncanakan', 'Berlangsung', 'Selesai', 'Batal') NOT NULL DEFAULT 'Direncanakan',
  `deskripsi` TEXT NULL,
  PRIMARY KEY (`id_kegiatan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 5. Tabel peserta (Pendaftaran & Presensi Peserta per Kegiatan)
CREATE TABLE `peserta` (
  `id_peserta` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_kegiatan` INT UNSIGNED NOT NULL,
  `nim` VARCHAR(20) NOT NULL,
  `nama_peserta` VARCHAR(100) NOT NULL,
  `prodi` VARCHAR(100) NOT NULL,
  `status_kehadiran` ENUM('Terdaftar', 'Hadir', 'Tidak Hadir') NOT NULL DEFAULT 'Terdaftar',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_peserta`),
  UNIQUE KEY `uq_peserta_kegiatan_nim` (`id_kegiatan`, `nim`),
  CONSTRAINT `fk_peserta_kegiatan`
    FOREIGN KEY (`id_kegiatan`) REFERENCES `kegiatan` (`id_kegiatan`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- DATA AWAL (DEMO DATA)
-- ============================================================

INSERT INTO `users` (`username`, `password`, `nama_lengkap`, `role`, `nim`, `prodi`) VALUES
('admin',      '$2y$10$SigmaAdminSalt2026AbCOibx3fOzYpUwm4X9QYffybuajO69xBbW', 'Admin',              'admin',    NULL,         'D3 Teknik Informatika'),
('3312611106', '$2y$10$SigmaPetraSalt2026EfGeIk6GVMJ0dUMrATMH2rfuOpFlNA4OQX2', 'Petraeus Sitompul',  'pengurus', '3312611106', 'D3 Teknik Informatika'),
('3312611105', '$2y$10$SigmaCiscoSalt2026IjKefTJ8yCUmV/P9vTfFwNGkj/Il2k5SE5O', 'Danishagam Cisco',   'pengurus', '3312611105', 'D3 Teknik Informatika'),
('3312611903', '$2y$10$SigmaAndiSalt20260UvWu4zUU9cz3romMaQmfI5Z9FuHqh.klm1S',  'Andi Pratama',       'anggota',  '3312611903', 'D3 Teknik Informatika'),
('3312611904', '$2y$10$SigmaRinaSalt20260Yz1ufc9IieyT/X0KnV16.LIzC55sg28KtqW',  'Rina Wulandari',     'anggota',  '3312611904', 'D3 Teknik Informatika');

INSERT INTO `anggota` (`nim`, `nama_lengkap`, `jabatan`) VALUES
('3312611106', 'Petraeus Sitompul', 'Ketua'),
('3312611105', 'Danishagam Cisco',  'Wakil Ketua'),
('3312611901', 'Budi Santoso',      'Sekretaris'),
('3312611902', 'Siti Rahma',        'Bendahara'),
('3312611903', 'Andi Pratama',      'Anggota Aktif'),
('3312611904', 'Rina Wulandari',    'Anggota Aktif');

INSERT INTO `kategori` (`nama_kategori`, `keterangan`) VALUES
('Rapat',     'Rapat koordinasi rutin pengurus dan anggota'),
('Pelatihan', 'Pelatihan teknis dan pengembangan keterampilan'),
('Seminar',   'Kegiatan seminar, sosialisasi, dan diskusi umum');

INSERT INTO `kegiatan`
  (`nama_kegiatan`, `tanggal`, `jam`, `kategori`, `pic`, `lokasi`, `status`, `deskripsi`)
VALUES
  ('Rapat Evaluasi Akhir Tahun',    '2026-12-20', '19:00', 'Rapat',     'Petraeus Sitompul', 'Ruang GU 702',    'Selesai',      'Evaluasi seluruh agenda kegiatan semester ganjil.'),
  ('Workshop Dasar Web PHP & MySQL','2026-12-24', '18:30', 'Pelatihan', 'Danishagam Cisco',  'Lab Komputer TA', 'Berlangsung',  'Praktik CRUD dan pengelolaan database phpMyAdmin.'),
  ('Rapat Koordinasi Semester Baru','2026-12-27', '19:00', 'Rapat',     'Budi Santoso',      'Ruang GU 705',    'Direncanakan', 'Penyusunan program kerja awal tahun 2027.'),
  ('Seminar Keamanan Siber Dasar',  '2026-12-30', '13:00', 'Seminar',   'Siti Rahma',        'Auditorium GU',   'Direncanakan', 'Pengenalan praktik keamanan web dasar bagi mahasiswa.');

INSERT INTO `peserta` (`id_kegiatan`, `nim`, `nama_peserta`, `prodi`, `status_kehadiran`) VALUES
  (1, '3312611106', 'Petraeus Sitompul', 'D3 Teknik Informatika', 'Hadir'),
  (1, '3312611105', 'Danishagam Cisco',  'D3 Teknik Informatika', 'Hadir'),
  (1, '3312611903', 'Andi Pratama',      'D3 Teknik Informatika', 'Hadir'),
  (2, '3312611903', 'Andi Pratama',      'D3 Teknik Informatika', 'Terdaftar'),
  (2, '3312611904', 'Rina Wulandari',    'D3 Teknik Informatika', 'Hadir'),
  (3, '3312611904', 'Rina Wulandari',    'D3 Teknik Informatika', 'Terdaftar');

SET FOREIGN_KEY_CHECKS = 1;
