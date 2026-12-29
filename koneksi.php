<?php
mysqli_report(MYSQLI_REPORT_OFF);

$host = "localhost";
$user = "root";
$pass = "";
$db   = "db_sigma";

$conn = new mysqli($host, $user, $pass, $db);

if ($conn->connect_error) {
    http_response_code(500);
    header("Content-Type: application/json; charset=utf-8");
    echo json_encode([
        "status"  => "error",
        "message" => "Koneksi database gagal: " . $conn->connect_error
    ]);
    exit;
}

$conn->set_charset("utf8mb4");

function startSigmaSession() {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
}

function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    header("Content-Type: application/json; charset=utf-8");
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function getNormalizedRole() {
    $raw = strtolower(trim($_SESSION["role"] ?? "anggota"));
    if ($raw === "admin") {
        return "admin";
    }
    if ($raw === "pengurus") {
        return "pengurus";
    }
    return "anggota";
}

function isPengurus() {
    $role = getNormalizedRole();
    return $role === "admin" || $role === "pengurus";
}

function getCurrentNim() {
    $nim = trim($_SESSION["nim"] ?? "");
    if ($nim !== "") {
        return $nim;
    }
    return trim($_SESSION["username"] ?? "");
}

function requireLogin() {
    startSigmaSession();
    if (!isset($_SESSION["user_id"])) {
        jsonResponse([
            "status"  => "error",
            "message" => "Sesi login tidak ditemukan. Silakan masuk terlebih dahulu."
        ], 401);
    }
}

function requirePengurus() {
    requireLogin();
    if (!isPengurus()) {
        jsonResponse([
            "status"  => "error",
            "message" => "Akses ditolak. Fitur ini hanya tersedia untuk Pengurus/Admin."
        ], 403);
    }
}
