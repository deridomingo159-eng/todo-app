<?php
// =============================================
//  TASK//BOARD — Auth API (auth.php)
// =============================================

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200); exit();
}

// ─── DB CONFIG ───────────────────────────────
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'todo_board');

function getDB() {
    $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
    if ($conn->connect_error) sendError('DB connection failed: ' . $conn->connect_error, 500);
    $conn->set_charset('utf8mb4');
    return $conn;
}

function sendJSON($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit();
}
function sendError($msg, $code = 400) { sendJSON(['success' => false, 'message' => $msg], $code); }
function sendSuccess($data = [])      { sendJSON(array_merge(['success' => true], $data)); }

// ─── GENERATE TOKEN ──────────────────────────
function generateToken($userId) {
    return bin2hex(random_bytes(32)) . '_' . $userId . '_' . time();
}

// ─── ROUTER ──────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] !== 'POST') sendError('Method not allowed', 405);

$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$action = trim($input['action'] ?? '');
$db     = getDB();

switch ($action) {

    // ── REGISTER ────────────────────────────
    case 'register':
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($username) || empty($password)) sendError('Username and password required');
        if (strlen($username) < 3)  sendError('Username must be at least 3 characters');
        if (strlen($username) > 50) sendError('Username too long');
        if (strlen($password) < 6)  sendError('Password must be at least 6 characters');
        if (!preg_match('/^[a-zA-Z0-9_]+$/', $username)) sendError('Username can only contain letters, numbers, underscores');

        // Check if username exists
        $stmt = $db->prepare("SELECT id FROM users WHERE username = ?");
        $stmt->bind_param('s', $username);
        $stmt->execute();
        if ($stmt->get_result()->num_rows > 0) sendError('Username already taken');

        // Hash password and insert
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $db->prepare("INSERT INTO users (username, password, created_at) VALUES (?, ?, NOW())");
        $stmt->bind_param('ss', $username, $hash);
        if (!$stmt->execute()) sendError('Failed to create account');

        sendSuccess(['message' => 'Account created successfully']);
        break;

    // ── LOGIN ───────────────────────────────
    case 'login':
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($username) || empty($password)) sendError('Username and password required');

        $stmt = $db->prepare("SELECT id, username, password FROM users WHERE username = ?");
        $stmt->bind_param('s', $username);
        $stmt->execute();
        $user = $stmt->get_result()->fetch_assoc();

        if (!$user || !password_verify($password, $user['password'])) {
            sendError('Invalid username or password');
        }

        // Generate and store token
        $token = generateToken($user['id']);
        $stmt  = $db->prepare("UPDATE users SET token = ?, token_created = NOW() WHERE id = ?");
        $stmt->bind_param('si', $token, $user['id']);
        $stmt->execute();

        sendSuccess([
            'token'    => $token,
            'user_id'  => $user['id'],
            'username' => $user['username']
        ]);
        break;

    // ── VERIFY TOKEN ────────────────────────
    case 'verify':
        $token = trim($input['token'] ?? '');
        if (empty($token)) sendError('Token required', 401);

        $stmt = $db->prepare("SELECT id, username FROM users WHERE token = ?");
        $stmt->bind_param('s', $token);
        $stmt->execute();
        $user = $stmt->get_result()->fetch_assoc();

        if (!$user) sendError('Invalid or expired token', 401);

        sendSuccess(['user_id' => $user['id'], 'username' => $user['username']]);
        break;

    default:
        sendError('Invalid action');
}

$db->close();
?>
