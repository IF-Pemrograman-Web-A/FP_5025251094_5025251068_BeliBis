<?php
declare(strict_types=1);

// sends JSON HTTP response and immediately terminates the script
function jsonResponse(mixed $data, int $status=200): never{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// parses and returns incoming raw JSON request body as an associative array
function getJsonBody(): array{
    $raw = file_get_contents('php://input');
    if($raw === false || trim($raw) === ''){
        return[];
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

// ensures caller has an active logged-in session
function requireAuth(): int{
    if(empty($_SESSION['user_id'])){
        jsonResponse(['error' => 'Unauthorized. Please log in.'], 401);
    }

    return (int) $_SESSION['user_id'];
}

// ensures caller is both authenticated and holds the admin role
function requireAdmin(): void{
    requireAuth();

    if(($_SESSION['role'] ?? '') !== 'admin'){
        jsonResponse(['error' => 'Forbidden. Admin access required.'], 403);
    }
}