<?php
declare(strict_types=1);

function handleRegister(PDO $pdo): void{
    $body       = getJsonBody();
    $name       = trim((string) ($body['name'] ?? ''));
    $email      = trim((string) ($body['email'] ?? ''));
    $password   = (string) ($body['password'] ?? '');




    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6){
        jsonResponse(['error' => 'Valid name, email, and password (min 6 characters) are required.'], 400);
    }

    if (strlen($name) > 60) {
    jsonResponse(['error' => 'Name must be 60 characters or fewer.'], 400);
    }

    if (strlen($email) > 100) {
    jsonResponse(['error' => 'Email must be 100 characters or fewer.'], 400);
    }

    $passwordHash = password_hash($password, PASSWORD_BCRYPT);

    try{
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
        );

        $stmt->execute([$name, $email, $passwordHash, 'buyer']);
        $userId = (int) $pdo->lastInsertId();

        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;
        $_SESSION['role']    = 'buyer';

        jsonResponse([
            'id'    => $userId,
            'name'  => $name,
            'email' => $email,
            'role'  => 'buyer',
        ], 201);
    } catch (PDOException $exception){
        if((string) $exception->getCode() === '23000'){
            jsonResponse(['error' => 'Email is already registered.'], 409);
        }
        jsonResponse(['error' => 'Registration Failed.'], 500);
    }
}

function handleLogin(PDO $pdo): void
{
    $body     = getJsonBody();
    $email    = trim((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if ($email === '' || $password === '') {
        jsonResponse(['error' => 'Email and password are required.'], 400);
    }

    $stmt = $pdo->prepare(
        'SELECT id, name, email, password, role FROM users WHERE email = ?'
    );
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    // Generic error message prevents attackers from enumerating valid emails.
    if (!$user || !password_verify($password, $user['password'])) {
        jsonResponse(['error' => 'Invalid email or password.'], 401);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];
    $_SESSION['role']    = $user['role'];

    // Never send the password hash back to the client.
    unset($user['password']);
    jsonResponse($user);
}

/**
 * Ends the user's current session and clears the session cookie.
 * Why: Destroying server-side data AND expiring the browser cookie ensures
 * a complete logout.
 */
function handleLogout(): void
{
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }

    session_destroy();
    jsonResponse(['message' => 'Logged out successfully.']);
}

/**
 * Returns the currently logged-in user's profile (excluding password hash).
 * Why: Allows the React app to restore login state on page refresh.
 */
function handleMe(PDO $pdo): void
{
    $userId = requireAuth();

    $stmt = $pdo->prepare(
        'SELECT id, name, email, role, created_at FROM users WHERE id = ?'
    );
    $stmt->execute([$userId]);
    $user = $stmt->fetch();

    if (!$user) {
        jsonResponse(['error' => 'User not found.'], 404);
    }

    jsonResponse($user);
}

// Route auth endpoints
$pdo = getDB();

if ($method === 'POST' && $path === '/api/auth/register') {
    handleRegister($pdo);
} elseif ($method === 'POST' && $path === '/api/auth/login') {
    handleLogin($pdo);
} elseif ($method === 'POST' && $path === '/api/auth/logout') {
    handleLogout();
} elseif ($method === 'GET' && $path === '/api/auth/me') {
    handleMe($pdo);
} else {
    jsonResponse(['error' => 'Auth endpoint not found.'], 404);
}