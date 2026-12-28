<?php
require_once "koneksi.php";
requireLogin();

header("Content-Type: application/json; charset=utf-8");

$method = $_SERVER["REQUEST_METHOD"];
$action = trim($_REQUEST["action"] ?? "");

if ($method === "GET") {
    $sql = "SELECT id_kategori, nama_kategori, keterangan
            FROM kategori
            ORDER BY id_kategori ASC";
    $result = $conn->query($sql);

    if (!$result) {
        jsonResponse([
            "status"  => "error",
            "message" => "Gagal memuat data kategori: " . $conn->error
        ], 500);
    }

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $row["id_kategori"] = (int) $row["id_kategori"];
        $data[] = $row;
    }
    jsonResponse($data);
}

if ($method === "POST") {
    requirePengurus();

    if ($action === "create") {
        $nama = trim($_POST["nama_kategori"] ?? "");
        $ket  = trim($_POST["keterangan"] ?? "");

        if ($nama === "") {
            jsonResponse(["status" => "error", "message" => "Nama kategori wajib diisi."], 400);
        }

        $cek = $conn->prepare("SELECT id_kategori FROM kategori WHERE nama_kategori = ? LIMIT 1");
        $cek->bind_param("s", $nama);
        $cek->execute();
        $dup = $cek->get_result()->fetch_assoc();
        $cek->close();

        if ($dup) {
            jsonResponse(["status" => "error", "message" => "Nama kategori tersebut sudah ada."], 409);
        }

        $stmt = $conn->prepare("INSERT INTO kategori (nama_kategori, keterangan) VALUES (?, ?)");
        $stmt->bind_param("ss", $nama, $ket);

        if ($stmt->execute()) {
            $newId = $stmt->insert_id;
            $stmt->close();
            jsonResponse(["status" => "success", "id_kategori" => (int) $newId]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal menambahkan kategori: " . $err], 500);
    }

    if ($action === "update") {
        $id   = (int) ($_POST["id_kategori"] ?? 0);
        $nama = trim($_POST["nama_kategori"] ?? "");
        $ket  = trim($_POST["keterangan"] ?? "");

        if ($id <= 0 || $nama === "") {
            jsonResponse(["status" => "error", "message" => "Data pembaruan kategori tidak lengkap."], 400);
        }

        $oldStmt = $conn->prepare("SELECT nama_kategori FROM kategori WHERE id_kategori = ? LIMIT 1");
        $oldStmt->bind_param("i", $id);
        $oldStmt->execute();
        $oldRow = $oldStmt->get_result()->fetch_assoc();
        $oldStmt->close();

        if (!$oldRow) {
            jsonResponse(["status" => "error", "message" => "Kategori tidak ditemukan."], 404);
        }

        $cek = $conn->prepare("SELECT id_kategori FROM kategori WHERE nama_kategori = ? AND id_kategori <> ? LIMIT 1");
        $cek->bind_param("si", $nama, $id);
        $cek->execute();
        $dup = $cek->get_result()->fetch_assoc();
        $cek->close();

        if ($dup) {
            jsonResponse(["status" => "error", "message" => "Nama kategori sudah digunakan."], 409);
        }

        $oldNama = (string) $oldRow["nama_kategori"];

        $conn->begin_transaction();
        try {
            $stmt = $conn->prepare("UPDATE kategori SET nama_kategori = ?, keterangan = ? WHERE id_kategori = ?");
            $stmt->bind_param("ssi", $nama, $ket, $id);
            if (!$stmt->execute()) {
                throw new Exception($stmt->error);
            }
            $stmt->close();

            if ($oldNama !== "" && $oldNama !== $nama) {
                $sync = $conn->prepare("UPDATE kegiatan SET kategori = ? WHERE kategori = ?");
                $sync->bind_param("ss", $nama, $oldNama);
                if (!$sync->execute()) {
                    throw new Exception($sync->error);
                }
                $sync->close();
            }

            $conn->commit();
            jsonResponse(["status" => "success"]);
        } catch (Exception $e) {
            $conn->rollback();
            jsonResponse(["status" => "error", "message" => "Gagal memperbarui kategori: " . $e->getMessage()], 500);
        }
    }

    if ($action === "delete") {
        $id = (int) ($_POST["id_kategori"] ?? 0);
        if ($id <= 0) {
            jsonResponse(["status" => "error", "message" => "ID kategori tidak valid."], 400);
        }

        $oldStmt = $conn->prepare("SELECT nama_kategori FROM kategori WHERE id_kategori = ? LIMIT 1");
        $oldStmt->bind_param("i", $id);
        $oldStmt->execute();
        $oldRow = $oldStmt->get_result()->fetch_assoc();
        $oldStmt->close();

        if (!$oldRow) {
            jsonResponse(["status" => "error", "message" => "Kategori tidak ditemukan."], 404);
        }

        $namaKategori = (string) $oldRow["nama_kategori"];
        $cekPakai = $conn->prepare("SELECT COUNT(*) AS jml FROM kegiatan WHERE kategori = ?");
        $cekPakai->bind_param("s", $namaKategori);
        $cekPakai->execute();
        $pakaiRow = $cekPakai->get_result()->fetch_assoc();
        $cekPakai->close();

        $jmlPakai = (int) ($pakaiRow["jml"] ?? 0);
        if ($jmlPakai > 0) {
            jsonResponse([
                "status"  => "error",
                "message" => "Kategori tidak dapat dihapus karena masih digunakan oleh {$jmlPakai} agenda kegiatan."
            ], 409);
        }

        $stmt = $conn->prepare("DELETE FROM kategori WHERE id_kategori = ?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            $stmt->close();
            jsonResponse(["status" => "success"]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal menghapus kategori: " . $err], 500);
    }

    jsonResponse(["status" => "error", "message" => "Aksi tidak valid."], 400);
}

jsonResponse(["status" => "error", "message" => "Metode HTTP tidak didukung."], 405);
