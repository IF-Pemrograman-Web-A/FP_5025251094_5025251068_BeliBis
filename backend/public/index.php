<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/helpers.php';


function configureCorsAndHeaders(): void{
    $allowedOrigin = $_ENV['CORS_ORIGIN'] ?? 'http://localhost:5173';

    header("Access-Control-Allow-Origin: {$allowedOrigin}");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Content-Type: application/json; charset=UTF-8');

    if(($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS'){
        http_response_code(204);
        exit;
    }
}

function initSession(): void{
    $isProduction = ($_ENV['APP_ENV'] ?? 'development') === 'production';

    session_set_cookie_params([
        'lifetime'  => 0,
        'path'      => '/',
        'httponly'  => true,
        'secure'    => $isProduction,
        'samsite'   => $isProduction ? 'None' : 'Lax',
    ]);

    session_start();
}

function dispatchRequest(string $method, string $rawUri): void{
    $path = parse_url($rawUri, PHP_URL_PATH) ?: '/';
    $path = rtrim($path, '/') ?: '/';

    $routes = [
'/api/auth'       => __DIR__ . '/../src/auth.php',
        '/api/categories' => __DIR__ . '/../src/categories.php',
        '/api/products'   => __DIR__ . '/../src/products.php',
        '/api/cart'       => __DIR__ . '/../src/cart.php',
        '/api/orders'     => __DIR__ . '/../src/orders.php',
    ];

    foreach($routes as $prefix -> $handlerFile){
        if(str_startswith($path, $prefix)) {
            require_once $handlerFile;
            return;
        }
    }

    jsonResponse(['error' => 'Endpoint not found'], 404);
}

configureCorsAndHeaders();
initSession();
dispatchRequest($_SERVER['REQUEST_METHOD'] ?? 'GET', $_SERVER['REQUEST_URI'] ?? '/');