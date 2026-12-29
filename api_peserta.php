<?php
require_once "koneksi.php";
requireLogin();

header("Content-Type: application/json; charset=utf-8");

$method = $_SERVER["REQUEST_METHOD"];
$action = trim($_REQUEST["action"] ?? "");
$allowedAttendance = ["Terdaftar", "Hadir", "Tidak Hadir"];

if ($method === "GET") {
    if (isPengurus()) {
        $sql = "SELECT
                    p.id_peserta,
                    p.id_kegiatan,
                    p.nim,
                    p.nama_peserta,
                    p.prodi,
                    p.status_kehadiran,
                    k.nama_kegiatan,
                    k.tanggal AS tanggal_kegiatan,
                    k.status AS status_kegiatan
                FROM peserta p
                INNER JOIN kegiatan k ON k.id_kegiatan = p.id_kegiatan
                ORDER BY k.tanggal ASC, p.id_peserta DESC";
        $result = $conn->query($sql);
        if (!$result) {
            jsonResponse(["status" => "error", "message" => "Gagal memuat data peserta: " . $conn->error], 500);
        }
    } else {
        // Aktor Anggota hanya dapat melihat data pendaftaran miliknya sendiri
        $currentNim = getCurrentNim();
        $sql = "SELECT
                    p.id_peserta,
                    p.id_kegiatan,
                    p.nim,
                    p.nama_peserta,
                    p.prodi,
                    p.status_kehadiran,
                    k.nama_kegiatan,
                    k.tanggal AS tanggal_kegiatan,
                    k.status AS status_kegiatan
                FROM peserta p
                INNER JOIN kegiatan k ON k.id_kegiatan = p.id_kegiatan
                WHERE p.nim = ?
                ORDER BY k.tanggal ASC, p.id_peserta DESC";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            jsonResponse(["status" => "error", "message" => "Gagal menyiapkan query peserta: " . $conn->error], 500);
        }
        $stmt->bind_param("s", $currentNim);
        $stmt->execute();
        $result = $stmt->get_result();
    }

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $row["id_peserta"]  = (int) $row["id_peserta"];
        $row["id_kegiatan"] = (int) $row["id_kegiatan"];
        $data[] = $row;
    }

    if (isset($stmt)) {
        $stmt->close();
    }
    jsonResponse($data);
}

if ($method === "POST") {
    if ($action === "create") {
        $idKegiatan = (int) ($_POST["id_kegiatan"] ?? 0);
        if ($idKegiatan <= 0) {
            jsonResponse(["status" => "error", "message" => "Pilih agenda kegiatan terlebih dahulu."], 400);
        }

        // Pastikan agenda kegiatan ada
        $kStmt = $conn->prepare("SELECT id_kegiatan, status FROM kegiatan WHERE id_kegiatan = ? LIMIT 1");
        $kStmt->bind_param("i", $idKegiatan);
        $kStmt->execute();
        $kegiatan = $kStmt->get_result()->fetch_assoc();
        $kStmt->close();

        if (!$kegiatan) {
            jsonResponse(["status" => "error", "message" => "Agenda kegiatan tidak ditemukan."], 404);
        }

        if (isPengurus()) {
            $nim    = trim($_POST["nim"] ?? "");
            $nama   = trim($_POST["nama_peserta"] ?? "");
            $prodi  = trim($_POST["prodi"] ?? "");
            $status = trim($_POST["status_kehadiran"] ?? "Terdaftar");

            if (!in_array($status, $allowedAttendance, true)) {
                jsonResponse(["status" => "error", "message" => "Status kehadiran tidak valid."], 400);
            }
        } else {
            // Aktor Anggota hanya boleh mendaftarkan dirinya sendiri dengan status 'Terdaftar'
            if (in_array($kegiatan["status"], ["Selesai", "Batal"], true)) {
                jsonResponse([
                    "status"  => "error",
                    "message" => "Agenda kegiatan sudah selesai atau dibatalkan. Pendaftaran ditutup."
                ], 400);
            }

            $nim    = getCurrentNim();
            $nama   = trim((string) ($_SESSION["nama"] ?? ""));
            $prodi  = trim($_POST["prodi"] ?? "");
            if ($prodi === "") {
                $prodi = trim((string) ($_SESSION["prodi"] ?? "D3 Teknik Informatika"));
            }
            $status = "Terdaftar";
        }

        if ($nim === "" || $nama === "" || $prodi === "") {
            jsonResponse(["status" => "error", "message" => "NIM, Nama Peserta, dan Program Studi wajib diisi."], 400);
        }

        $cek = $conn->prepare("SELECT id_peserta FROM peserta WHERE id_kegiatan = ? AND nim = ? LIMIT 1");
        $cek->bind_param("is", $idKegiatan, $nim);
        $cek->execute();
        $dup = $cek->get_result()->fetch_assoc();
        $cek->close();

        if ($dup) {
            $msg = isPengurus()
                ? "Peserta dengan NIM tersebut sudah terdaftar pada kegiatan ini."
                : "Anda sudah terdaftar pada agenda kegiatan ini.";
            jsonResponse(["status" => "error", "message" => $msg], 409);
        }

        $stmt = $conn->prepare(
            "INSERT INTO peserta (id_kegiatan, nim, nama_peserta, prodi, status_kehadiran)
             VALUES (?, ?, ?, ?, ?)"
        );
        $stmt->bind_param("issss", $idKegiatan, $nim, $nama, $prodi, $status);

        if ($stmt->execute()) {
            $newId = $stmt->insert_id;
            $stmt->close();
            jsonResponse(["status" => "success", "id_peserta" => (int) $newId]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal mendaftarkan peserta: " . $err], 500);
    }

    if ($action === "update") {
        requirePengurus();

        $id         = (int) ($_POST["id_peserta"] ?? 0);
        $idKegiatan = (int) ($_POST["id_kegiatan"] ?? 0);
        $nim        = trim($_POST["nim"] ?? "");
        $nama       = trim($_POST["nama_peserta"] ?? "");
        $prodi      = trim($_POST["prodi"] ?? "");
        $status     = trim($_POST["status_kehadiran"] ?? "Terdaftar");

        if ($id <= 0 || $idKegiatan <= 0 || $nim === "" || $nama === "" || $prodi === "") {
            jsonResponse(["status" => "error", "message" => "Data pembaruan peserta tidak lengkap."], 400);
        }

        if (!in_array($status, $allowedAttendance, true)) {
            jsonResponse(["status" => "error", "message" => "Status kehadiran tidak valid."], 400);
        }

        $cek = $conn->prepare(
            "SELECT id_peserta FROM peserta WHERE id_kegiatan = ? AND nim = ? AND id_peserta <> ? LIMIT 1"
        );
        $cek->bind_param("isi", $idKegiatan, $nim, $id);
        $cek->execute();
        $dup = $cek->get_result()->fetch_assoc();
        $cek->close();

        if ($dup) {
            jsonResponse(["status" => "error", "message" => "NIM tersebut sudah terdaftar di kegiatan yang sama."], 409);
        }

        $stmt = $conn->prepare(
            "UPDATE peserta
             SET id_kegiatan = ?, nim = ?, nama_peserta = ?, prodi = ?, status_kehadiran = ?
             WHERE id_peserta = ?"
        );
        $stmt->bind_param("issssi", $idKegiatan, $nim, $nama, $prodi, $status, $id);

        if ($stmt->execute()) {
            $stmt->close();
            jsonResponse(["status" => "success"]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal memperbarui peserta: " . $err], 500);
    }

    if ($action === "update_status") {
        requirePengurus();

        $id     = (int) ($_POST["id_peserta"] ?? 0);
        $status = trim($_POST["status_kehadiran"] ?? "");

        if ($id <= 0 || !in_array($status, $allowedAttendance, true)) {
            jsonResponse(["status" => "error", "message" => "ID peserta atau status kehadiran tidak valid."], 400);
        }

        $stmt = $conn->prepare("UPDATE peserta SET status_kehadiran = ? WHERE id_peserta = ?");
        $stmt->bind_param("si", $status, $id);

        if ($stmt->execute()) {
            $stmt->close();
            jsonResponse(["status" => "success"]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal memperbarui status kehadiran: " . $err], 500);
    }

    if ($action === "delete") {
        $id = (int) ($_POST["id_peserta"] ?? 0);
        if ($id <= 0) {
            jsonResponse(["status" => "error", "message" => "ID peserta tidak valid."], 400);
        }

        if (!isPengurus()) {
            // Anggota hanya boleh membatalkan pendaftaran miliknya sendiri jika status masih 'Terdaftar' & kegiatan belum 'Selesai'
            $currentNim = getCurrentNim();
            $chk = $conn->prepare(
                "SELECT p.nim, p.status_kehadiran, k.status AS status_kegiatan
                 FROM peserta p
                 INNER JOIN kegiatan k ON k.id_kegiatan = p.id_kegiatan
                 WHERE p.id_peserta = ?
                 LIMIT 1"
            );
            $chk->bind_param("i", $id);
            $chk->execute();
            $row = $chk->get_result()->fetch_assoc();
            $chk->close();

            if (!$row) {
                jsonResponse(["status" => "error", "message" => "Data pendaftaran tidak ditemukan."], 404);
            }
            if ((string) $row["nim"] !== $currentNim) {
                jsonResponse(["status" => "error", "message" => "Anda hanya dapat membatalkan pendaftaran milik Anda sendiri."], 403);
            }
            if ($row["status_kehadiran"] !== "Terdaftar") {
                jsonResponse(["status" => "error", "message" => "Pendaftaran tidak dapat dibatalkan karena kehadiran sudah dicatat."], 400);
            }
            if ($row["status_kegiatan"] === "Selesai") {
                jsonResponse(["status" => "error", "message" => "Pendaftaran tidak dapat dibatalkan karena kegiatan sudah selesai."], 400);
            }
        }

        $stmt = $conn->prepare("DELETE FROM peserta WHERE id_peserta = ?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            $affected = $stmt->affected_rows;
            $stmt->close();
            if ($affected === 0) {
                jsonResponse(["status" => "error", "message" => "Data peserta tidak ditemukan."], 404);
            }
            jsonResponse(["status" => "success"]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal menghapus peserta: " . $err], 500);
    }

    jsonResponse(["status" => "error", "message" => "Aksi tidak valid."], 400);
}

jsonResponse(["status" => "error", "message" => "Metode HTTP tidak didukung."], 405);
