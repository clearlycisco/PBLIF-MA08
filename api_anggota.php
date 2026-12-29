<?php
require_once "koneksi.php";
requireLogin();

header("Content-Type: application/json; charset=utf-8");

$method = $_SERVER["REQUEST_METHOD"];
$action = trim($_REQUEST["action"] ?? "");

if ($method === "GET") {
    // Endpoint ringkas jumlah anggota (boleh diakses Pengurus & Anggota untuk kartu Dashboard)
    if ($action === "count") {
        $res = $conn->query("SELECT COUNT(*) AS total FROM anggota");
        $row = $res ? $res->fetch_assoc() : ["total" => 0];
        jsonResponse(["total" => (int) ($row["total"] ?? 0)]);
    }

    // Daftar lengkap data anggota hanya untuk Pengurus/Admin
    requirePengurus();

    $sql = "SELECT id_anggota, nim, nama_lengkap, jabatan
            FROM anggota
            ORDER BY id_anggota ASC";
    $result = $conn->query($sql);

    if (!$result) {
        jsonResponse([
            "status"  => "error",
            "message" => "Gagal memuat data anggota: " . $conn->error
        ], 500);
    }

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $row["id_anggota"] = (int) $row["id_anggota"];
        $data[] = $row;
    }
    jsonResponse($data);
}

if ($method === "POST") {
    requirePengurus();

    if ($action === "create") {
        $nim     = trim($_POST["nim"] ?? "");
        $nama    = trim($_POST["nama_lengkap"] ?? "");
        $jabatan = trim($_POST["jabatan"] ?? "");

        if ($nim === "" || $nama === "" || $jabatan === "") {
            jsonResponse([
                "status"  => "error",
                "message" => "NIM, Nama Lengkap, dan Jabatan wajib diisi."
            ], 400);
        }

        $cek = $conn->prepare("SELECT id_anggota FROM anggota WHERE nim = ? LIMIT 1");
        $cek->bind_param("s", $nim);
        $cek->execute();
        $dup = $cek->get_result()->fetch_assoc();
        $cek->close();

        if ($dup) {
            jsonResponse([
                "status"  => "error",
                "message" => "NIM tersebut sudah terdaftar."
            ], 409);
        }

        $stmt = $conn->prepare("INSERT INTO anggota (nim, nama_lengkap, jabatan) VALUES (?, ?, ?)");
        $stmt->bind_param("sss", $nim, $nama, $jabatan);

        if ($stmt->execute()) {
            $newId = $stmt->insert_id;
            $stmt->close();
            jsonResponse([
                "status"     => "success",
                "id_anggota" => (int) $newId
            ]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal menambahkan anggota: " . $err], 500);
    }

    if ($action === "update") {
        $id      = (int) ($_POST["id_anggota"] ?? 0);
        $nim     = trim($_POST["nim"] ?? "");
        $nama    = trim($_POST["nama_lengkap"] ?? "");
        $jabatan = trim($_POST["jabatan"] ?? "");

        if ($id <= 0 || $nim === "" || $nama === "" || $jabatan === "") {
            jsonResponse([
                "status"  => "error",
                "message" => "Data pembaruan anggota tidak lengkap."
            ], 400);
        }

        $oldStmt = $conn->prepare("SELECT nama_lengkap FROM anggota WHERE id_anggota = ? LIMIT 1");
        $oldStmt->bind_param("i", $id);
        $oldStmt->execute();
        $oldRow = $oldStmt->get_result()->fetch_assoc();
        $oldStmt->close();

        if (!$oldRow) {
            jsonResponse(["status" => "error", "message" => "Data anggota tidak ditemukan."], 404);
        }

        $cek = $conn->prepare("SELECT id_anggota FROM anggota WHERE nim = ? AND id_anggota <> ? LIMIT 1");
        $cek->bind_param("si", $nim, $id);
        $cek->execute();
        $dup = $cek->get_result()->fetch_assoc();
        $cek->close();

        if ($dup) {
            jsonResponse(["status" => "error", "message" => "NIM sudah digunakan oleh anggota lain."], 409);
        }

        $oldNama = (string) $oldRow["nama_lengkap"];

        $conn->begin_transaction();
        try {
            $stmt = $conn->prepare("UPDATE anggota SET nim = ?, nama_lengkap = ?, jabatan = ? WHERE id_anggota = ?");
            $stmt->bind_param("sssi", $nim, $nama, $jabatan, $id);
            if (!$stmt->execute()) {
                throw new Exception($stmt->error);
            }
            $stmt->close();

            if ($oldNama !== "" && $oldNama !== $nama) {
                $sync = $conn->prepare("UPDATE kegiatan SET pic = ? WHERE pic = ?");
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
            jsonResponse(["status" => "error", "message" => "Gagal memperbarui anggota: " . $e->getMessage()], 500);
        }
    }

    if ($action === "delete") {
        $id = (int) ($_POST["id_anggota"] ?? 0);
        if ($id <= 0) {
            jsonResponse(["status" => "error", "message" => "ID anggota tidak valid."], 400);
        }

        $stmt = $conn->prepare("DELETE FROM anggota WHERE id_anggota = ?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            $affected = $stmt->affected_rows;
            $stmt->close();
            if ($affected === 0) {
                jsonResponse(["status" => "error", "message" => "Data anggota tidak ditemukan."], 404);
            }
            jsonResponse(["status" => "success"]);
        }

        $err = $stmt->error;
        $stmt->close();
        jsonResponse(["status" => "error", "message" => "Gagal menghapus anggota: " . $err], 500);
    }

    jsonResponse(["status" => "error", "message" => "Aksi tidak valid."], 400);
}

jsonResponse(["status" => "error", "message" => "Metode HTTP tidak didukung."], 405);
