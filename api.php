<?php
// =============================================
//  TASK//BOARD — Main API (api.php) with Auth
// =============================================

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200); exit();
}

define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'todo_board');

function getDB() {
    $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
    if ($conn->connect_error) sendError('DB connection failed', 500);
    $conn->set_charset('utf8mb4');
    return $conn;
}
function sendJSON($data, $code = 200) { http_response_code($code); echo json_encode($data); exit(); }
function sendError($msg, $code = 400) { sendJSON(['success' => false, 'message' => $msg], $code); }
function sendSuccess($data = [])      { sendJSON(array_merge(['success' => true], $data)); }
function formatTask($row) {
    return [
        'id'         => (int)$row['id'],
        'title'      => $row['title'],
        'notes'      => $row['notes'],
        'priority'   => $row['priority'],
        'status'     => $row['status'],
        'created_at' => $row['created_at'],
        'updated_at' => $row['updated_at'],
    ];
}

// ─── AUTH MIDDLEWARE ─────────────────────────
function authenticate($db) {
    // Get token from Authorization header or request body
    $headers = getallheaders();
    $token   = '';

    if (!empty($headers['Authorization'])) {
        $token = str_replace('Bearer ', '', $headers['Authorization']);
    }

    if (empty($token)) sendError('Unauthorized — please log in', 401);

    $stmt = $db->prepare("SELECT id, username FROM users WHERE token = ?");
    $stmt->bind_param('s', $token);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();

    if (!$user) sendError('Invalid or expired session — please log in again', 401);

    return (int)$user['id'];
}

// ─── ROUTER ──────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$db     = getDB();
$userId = authenticate($db);

switch ($method) {

    case 'GET':
        $result = $db->prepare("SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC");
        $result->bind_param('i', $userId);
        $result->execute();
        $rows = $result->get_result();
        $tasks = [];
        while ($row = $rows->fetch_assoc()) $tasks[] = formatTask($row);
        sendSuccess(['tasks' => $tasks]);
        break;

    case 'POST':
        $title    = trim($input['title']    ?? '');
        $priority = trim($input['priority'] ?? 'medium');
        $notes    = trim($input['notes']    ?? '');

        if (empty($title))        sendError('Title is required');
        if (strlen($title) > 100) sendError('Title too long');
        if (!in_array($priority, ['low','medium','high'])) $priority = 'medium';
        if (strlen($notes) > 300) $notes = substr($notes, 0, 300);

        $stmt = $db->prepare(
            "INSERT INTO tasks (user_id, title, notes, priority, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'pending', NOW(), NOW())"
        );
        $stmt->bind_param('isss', $userId, $title, $notes, $priority);
        if (!$stmt->execute()) sendError('Failed to create task', 500);

        $newId = $stmt->insert_id;
        $row   = $db->query("SELECT * FROM tasks WHERE id = $newId")->fetch_assoc();
        sendSuccess(['task' => formatTask($row)]);
        break;

    case 'PUT':
        $id       = (int)($input['id']       ?? 0);
        $title    = trim($input['title']     ?? '');
        $priority = trim($input['priority']  ?? 'medium');
        $status   = trim($input['status']    ?? 'pending');
        $notes    = trim($input['notes']     ?? '');

        if ($id <= 0)             sendError('Invalid task ID');
        if (empty($title))        sendError('Title is required');
        if (strlen($title) > 100) sendError('Title too long');
        if (!in_array($priority, ['low','medium','high'])) $priority = 'medium';
        if (!in_array($status,   ['pending','completed'])) $status   = 'pending';
        if (strlen($notes) > 300) $notes = substr($notes, 0, 300);

        $stmt = $db->prepare(
            "UPDATE tasks SET title=?, notes=?, priority=?, status=?, updated_at=NOW()
             WHERE id=? AND user_id=?"
        );
        $stmt->bind_param('ssssis', $title, $notes, $priority, $status, $id, $userId);
        // Note: bind_param type for $userId should be 'i'
        // Correcting:
        $stmt->close();
        $stmt = $db->prepare(
            "UPDATE tasks SET title=?, notes=?, priority=?, status=?, updated_at=NOW()
             WHERE id=? AND user_id=?"
        );
        $stmt->bind_param('ssssii', $title, $notes, $priority, $status, $id, $userId);
        if (!$stmt->execute())       sendError('Failed to update', 500);
        if ($stmt->affected_rows===0) sendError('Task not found', 404);

        $row = $db->query("SELECT * FROM tasks WHERE id = $id")->fetch_assoc();
        sendSuccess(['task' => formatTask($row)]);
        break;

    case 'DELETE':
        $id = (int)($input['id'] ?? 0);
        if ($id <= 0) sendError('Invalid task ID');

        $stmt = $db->prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?");
        $stmt->bind_param('ii', $id, $userId);
        if (!$stmt->execute())       sendError('Failed to delete', 500);
        if ($stmt->affected_rows===0) sendError('Task not found', 404);

        sendSuccess(['deleted_id' => $id]);
        break;

    default:
        sendError('Method not allowed', 405);
}

$db->close();
?>