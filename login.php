<?php
require_once "koneksi.php";
startSigmaSession();

header("Content-Type: application/json; charset=utf-8");

function buildUserPayload() {
    $role = getNormalizedRole();
    return [
        "user_id"     => (int) ($_SESSION["user_id"] ?? 0),
        "username"    => (string) ($_SESSION["username"] ?? ""),
        "nama"        => (string) ($_SESSION["nama"] ?? ""),
        "role"        => $role,
        "nim"         => getCurrentNim(),
        "prodi"       => (string) ($_SESSION["prodi"] ?? "D3 Teknik Informatika"),
        "is_pengurus" => isPengurus()
    ];
}

$method = $_SERVER["REQUEST_METHOD"];
$action = trim($_REQUEST["action"] ?? "");

if ($method === "GET" && $action === "check") {
    if (isset($_SESSION["user_id"])) {
        $payload = buildUserPayload();
        $payload["status"] = "logged_in";
        jsonResponse($payload);
    }
    jsonResponse(["status" => "not_logged_in"]);
}

if ($method === "POST" && $action === "login") {
    $username = trim($_POST["username"] ?? "");
    $password = trim($_POST["password"] ?? "");

    if ($username === "" || $password === "") {
        jsonResponse([
            "status"  => "error",
            "message" => "Username dan Kata Sandi wajib diisi."
        ], 400);
    }

    $stmt = $conn->prepare(
        "SELECT id_user, username, password, nama_lengkap, role, nim, prodi
         FROM users
         WHERE username = ?
         LIMIT 1"
    );

    if (!$stmt) {
        jsonResponse([
            "status"  => "error",
            "message" => "Gagal menyiapkan query login: " . $conn->error
        ], 500);
    }

    $stmt->bind_param("s", $username);
    $stmt->execute();
    $result = $stmt->get_result();
    $user = $result ? $result->fetch_assoc() : null;
    $stmt->close();

    $validPassword = false;
    if ($user) {
        $stored = (string) ($user["password"] ?? "");
        // Mendukung password bcrypt (password_hash) maupun data lama plaintext
        if (password_verify($password, $stored)) {
            $validPassword = true;
        } elseif ($stored !== "" && hash_equals($stored, $password)) {
            $validPassword = true;
        }
    }

    if (!$user || !$validPassword) {
        jsonResponse([
            "status"  => "error",
            "message" => "Username atau Kata Sandi salah."
        ], 401);
    }

    session_regenerate_id(true);

    $rawRole = strtolower(trim($user["role"] ?? "anggota"));
    if ($rawRole !== "admin" && $rawRole !== "pengurus" && $rawRole !== "anggota") {
        $rawRole = "anggota";
    }

    $nim = trim((string) ($user["nim"] ?? ""));
    if ($nim === "" && $rawRole === "anggota") {
        $nim = trim((string) $user["username"]);
    }

    $prodi = trim((string) ($user["prodi"] ?? ""));
    if ($prodi === "") {
        $prodi = "D3 Teknik Informatika";
    }

    $_SESSION["user_id"]  = (int) $user["id_user"];
    $_SESSION["username"] = (string) $user["username"];
    $_SESSION["nama"]     = (string) $user["nama_lengkap"];
    $_SESSION["role"]     = $rawRole;
    $_SESSION["nim"]      = $nim;
    $_SESSION["prodi"]    = $prodi;

    $payload = buildUserPayload();
    $payload["status"] = "success";
    jsonResponse($payload);
}

if ($method === "POST" && $action === "logout") {
    $_SESSION = [];
    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            "",
            time() - 42000,
            $params["path"],
            $params["domain"],
            $params["secure"],
            $params["httponly"]
        );
    }
    session_destroy();
    jsonResponse(["status" => "success"]);
}

jsonResponse([
    "status"  => "error",
    "message" => "Aksi tidak dikenali."
], 400);
