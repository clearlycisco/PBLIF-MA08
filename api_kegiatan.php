<?php
require_once "koneksi.php";
requireLogin();

header("Content-Type: application/json; charset=utf-8");

$method = $_SERVER["REQUEST_METHOD"];
$action = trim($_REQUEST["action"] ?? "");
$allowedStatuses = ["Direncanakan", "Berlangsung", "Selesai", "Batal"];

if ($method === "GET") {
    $currentNim = getCurrentNim();

    $sql = "SELECT
                k.id_kegiatan,
                k.nama_kegiatan,
                k.tanggal,
                k.jam,
                k.kategori,
                k.pic,
                k.lokasi,
                k.status,
                k.deskripsi,
                (SELECT COUNT(*) FROM peserta p WHERE p.id_kegiatan = k.id_kegiatan) AS total_peserta,
                (SELECT COUNT(*) FROM peserta p WHERE p.id_kegiatan = k.id_kegiatan AND p.status_kehadiran = 'Hadir') AS total_hadir,
                (SELECT p2.id_peserta FROM peserta p2 WHERE p2.id_kegiatan = k.id_kegiatan AND p2.nim = ? LIMIT 1) AS id_peserta_saya,
                (SELECT p2.status_kehadiran FROM peserta p2 WHERE p2.id_kegiatan = k.id_kegiatan AND p2.nim = ? LIMIT 1) AS status_kehadiran_saya
            FROM kegiatan k
            ORDER BY k.tanggal ASC, k.jam ASC, k.id_kegiatan ASC";

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        jsonResponse([
            "status"  => "error",
            "message" => "Gagal menyiapkan query kegiatan: " . $conn->error
        ], 500);
    }

    $stmt->bind_param("ss", $currentNim, $currentNim);
    $stmt->execute();
    $result = $stmt->get_result();

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $row["id_kegiatan"]     = (int) $row["id_kegiatan"];
        $row["total_peserta"]   = (int) $row["total_peserta"];
        $row["total_hadir"]     = (int) $row["total_hadir"];
        $row["id_peserta_saya"] = $row["id_peserta_saya"] !== null ? (int) $row["id_peserta_saya"] : null;
        $row["sudah_daftar"]    = $row["id_peserta_saya"] !== null ? 1 : 0;
        $row["deskripsi"]       = (string) ($row["deskripsi"] ?? "");
        $data[] = $row;
    }

    $stmt->close();
    jsonResponse($data);
}

if ($method === "POST") {
    requirePengurus();

    if ($action === "create") {
        $nama      = trim($_POST["nama_kegiatan"] ?? "");
        $tanggal   = trim($_POST["tanggal"] ?? "");
        $jam       = substr(trim($_POST["jam"] ?? ""), 0, 5);
        $kategori  = trim($_POST["kategori"] ?? "");
        $pic       = trim($_POST["pic"] ?? "");
        $lokasi    = trim($_POST["lokasi"] ?? "");
        $status    = trim($_POST["status"] ?? "Direncanakan");
        $deskripsi = trim($_POST["deskripsi"] ?? "");

        if ($nama === "" || $tanggal === "" || $jam === "" || $kategori === "" || $pic === "" || $lokasi === "") {
            jsonResponse([
                "status"  => "error",
                "message" => "Seluruh field wajib kegiatan harus diisi."
            ], 400);
        }

        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
            jsonResponse(["status" => "error", "message" => "Format tanggal harus YYYY-MM-DD."], 400);
        }

        if (!in_array($status, $allowedStatuses, true)) {
            jsonResponse(["status" => "error", "message" => "Status kegiatan tidak valid."], 400);
        }

        $stmt = $conn->prepare(
            "INSERT INTO kegiatan (nama_kegiatan, tanggal, jam, kategori, pic, lokasi, status, deskripsi)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        );
        $stmt->bind_param("ssssssss", $nama, $tanggal, $jam, $kategori, $pic, $lokasi, $status, $deskripsi);

        if ($stmt->execute()) {
            $newId = $stmt->insert_id;
            $stmt->close();
            jsonResponse(["status" => "success", "id_kegiatan" => (int) $newId]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal menyimpan kegiatan: " . $err], 500);
    }

    if ($action === "update") {
        $id        = (int) ($_POST["id_kegiatan"] ?? 0);
        $nama      = trim($_POST["nama_kegiatan"] ?? "");
        $tanggal   = trim($_POST["tanggal"] ?? "");
        $jam       = substr(trim($_POST["jam"] ?? ""), 0, 5);
        $kategori  = trim($_POST["kategori"] ?? "");
        $pic       = trim($_POST["pic"] ?? "");
        $lokasi    = trim($_POST["lokasi"] ?? "");
        $status    = trim($_POST["status"] ?? "Direncanakan");
        $deskripsi = trim($_POST["deskripsi"] ?? "");

        if ($id <= 0 || $nama === "" || $tanggal === "" || $jam === "" || $kategori === "" || $pic === "" || $lokasi === "") {
            jsonResponse(["status" => "error", "message" => "Data pembaruan kegiatan tidak lengkap."], 400);
        }

        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
            jsonResponse(["status" => "error", "message" => "Format tanggal harus YYYY-MM-DD."], 400);
        }

        if (!in_array($status, $allowedStatuses, true)) {
            jsonResponse(["status" => "error", "message" => "Status kegiatan tidak valid."], 400);
        }

        $stmt = $conn->prepare(
            "UPDATE kegiatan
             SET nama_kegiatan = ?, tanggal = ?, jam = ?, kategori = ?, pic = ?, lokasi = ?, status = ?, deskripsi = ?
             WHERE id_kegiatan = ?"
        );
        $stmt->bind_param("ssssssssi", $nama, $tanggal, $jam, $kategori, $pic, $lokasi, $status, $deskripsi, $id);

        if ($stmt->execute()) {
            $stmt->close();
            jsonResponse(["status" => "success"]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal memperbarui kegiatan: " . $err], 500);
    }

    if ($action === "delete") {
        $id = (int) ($_POST["id_kegiatan"] ?? 0);
        if ($id <= 0) {
            jsonResponse(["status" => "error", "message" => "ID kegiatan tidak valid."], 400);
        }

        $conn->begin_transaction();
        try {
            $delP = $conn->prepare("DELETE FROM peserta WHERE id_kegiatan = ?");
            $delP->bind_param("i", $id);
            $delP->execute();
            $delP->close();

            $stmt = $conn->prepare("DELETE FROM kegiatan WHERE id_kegiatan = ?");
            $stmt->bind_param("i", $id);
            if (!$stmt->execute()) {
                throw new Exception($stmt->error);
            }
            $affected = $stmt->affected_rows;
            $stmt->close();

            if ($affected === 0) {
                $conn->rollback();
                jsonResponse(["status" => "error", "message" => "Agenda kegiatan tidak ditemukan."], 404);
            }

            $conn->commit();
            jsonResponse(["status" => "success"]);
        } catch (Exception $e) {
            $conn->rollback();
            jsonResponse(["status" => "error", "message" => "Gagal menghapus kegiatan: " . $e->getMessage()], 500);
        }
    }

    jsonResponse(["status" => "error", "message" => "Aksi tidak valid."], 400);
}

jsonResponse(["status" => "error", "message" => "Metode HTTP tidak didukung."], 405);
