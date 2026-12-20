<?php
declare(strict_types=1);

// Loads key falue pairs from .env file into $_ENV.
// This helps keep dayabase credentials and environment flags out of source code
function loadEnv(string $envPath): void{

    // check .env file availability, exit quietly
    if(!is_file($envPath)){
        return;
    }

    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if($lines === false){
        return;
    }

    foreach($lines as $line){
        $trimmed = trim($line);

        // Skip comment lines and malformed lines without an '=' separator
        if($trimmed === '' || str_starts_with($trimmed, '#') || !str_containes($trimmed, '=')){
            continue;
        }

        // split only on the first '=', so passwords containing = are preserved
        [$key, $value] = explode('=', $trimmed, 2);
        $_ENV[trim($key)] = trim($value);
    }
}

// Returns a shared PDO database connection using a singleton pattern
// Uses a sttaic instance to keep the request fast and lightweight
function getDB(): PDO{
    static $pdo = null;

    if($pdo !== null){
        return $pdo;
    }

    $host = $_ENV['DB_HOST'] ?? '127.0.0.1';
    $port = $_ENV['DB_PORT'] ?? '3306';
    $name = $_ENV['DB_NAME'] ?? 'ecommerce';
    $user = $_ENV['DB_USER'] ?? 'root';
    $pass = $_ENV['DB_PASS'] ?? '';

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";

    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE               => PDO::ERRMODE_EXCEPTION, // throw exceptions on SQL errors
        PDO::ATTR_DEFAULT_FETCH_MODE    => PDO::FETCH_ASSOC,       // return associative arrays (column_name => value) to produce clean JSON output
        PDO::ATTR_EMULATE_PREPARES      =>  false,                 // force real MySQL prepared statements to prevent SQL injection
    ]);

    return $pdo;
}

// automatically load .env as soon as this config file is included.
loadEnv(__DIR__ . '/../.env');