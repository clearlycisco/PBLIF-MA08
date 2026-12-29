-- Jalankan sekali di phpMyAdmin jika database db_sigma sudah ada (data tidak hilang)
USE db_sigma;
ALTER TABLE kegiatan
  MODIFY status ENUM('Direncanakan','Berlangsung','Selesai','Batal') NOT NULL DEFAULT 'Direncanakan';
