<?php
declare(strict_types=1);

/**
 * Lists products with optional category, price range, and keyword filters.
 * Why: Dynamic WHERE clauses with bound parameters let us support multiple
 * optional filters safely without risking SQL injection.
 */
function listProducts(PDO $pdo): void
{
    $conditions = [];
    $params     = [];

    if (!empty($_GET['category_id']) && is_numeric($_GET['category_id'])) {
        $conditions[] = 'p.categories_id = ?';
        $params[]     = (int) $_GET['category_id'];
    }

    if (isset($_GET['min_price']) && is_numeric($_GET['min_price'])) {
        $conditions[] = 'p.price >= ?';
        $params[]     = (float) $_GET['min_price'];
    }

    if (isset($_GET['max_price']) && is_numeric($_GET['max_price'])) {
        $conditions[] = 'p.price <= ?';
        $params[]     = (float) $_GET['max_price'];
    }

    if (!empty($_GET['q'])) {
        $keyword      = '%' . trim((string) $_GET['q']) . '%';
        $conditions[] = '(p.name LIKE ? OR p.description LIKE ?)';
        $params[]     = $keyword;
        $params[]     = $keyword;
    }

    $sql = 'SELECT p.*, c.name AS category_name
            FROM products p
            INNER JOIN categories c ON p.categories_id = c.id';

    if ($conditions) {
        $sql .= ' WHERE ' . implode(' AND ', $conditions);
    }

    $sql .= ' ORDER BY p.created_at DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    jsonResponse($stmt->fetchAll());
}

/**
 * Fetches a single product by ID along with its category name.
 * Why: Returns 404 when the ID does not exist so the frontend can show
 * a proper "not found" state instead of an empty object.
 */
function getProductById(PDO $pdo, int $productId): void
{
    $stmt = $pdo->prepare(
        'SELECT p.*, c.name AS category_name
        FROM products p
        INNER JOIN categories c ON p.categories_id = c.id
        WHERE p.id = ?'
    );
    $stmt->execute([$productId]);
    $product = $stmt->fetch();

    if (!$product) {
        jsonResponse(['error' => 'Product not found.'], 404);
    }

    jsonResponse($product);
}

/**
 * Validates product payload fields against schema.sql constraints.
 * Why: Centralizing validation keeps create/update handlers clean and
 * returns friendly 400 errors before hitting MySQL CHECK constraints.
 */
function validateProductPayload(array $body): array
{
    $name        = trim((string) ($body['name'] ?? ''));
    $price       = $body['price'] ?? null;
    $description = trim((string) ($body['description'] ?? ''));
    $stock       = $body['stock'] ?? 0;
    $imagePath   = trim((string) ($body['image_path'] ?? ''));
    $categoryId  = $body['categories_id'] ?? null;

    if ($name === '' || !is_numeric($price) || (float) $price < 0) {
        jsonResponse(['error' => 'Valid name and non-negative price are required.'], 400);
    }

    if (!is_numeric($stock) || (int) $stock < 0) {
        jsonResponse(['error' => 'Stock must be a non-negative integer.'], 400);
    }

    if (!is_numeric($categoryId) || (int) $categoryId <= 0) {
        jsonResponse(['error' => 'Valid categories_id is required.'], 400);
    }

    return [
        'name'          => $name,
        'price'         => (float) $price,
        'description'   => $description,
        'stock'         => (int) $stock,
        'image_path'    => $imagePath,
        'categories_id' => (int) $categoryId,
    ];
}

/**
 * Creates a new product (Admin only).
 * Why: Restricting this endpoint via requireAdmin() ensures buyers
 * cannot alter the store catalog.
 */
function createProduct(PDO $pdo): void
{
    requireAdmin();
    $data = validateProductPayload(getJsonBody());

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO products (name, price, description, stock, image_path, categories_id)
            VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $data['name'],
            $data['price'],
            $data['description'],
            $data['stock'],
            $data['image_path'],
            $data['categories_id'],
        ]);

        jsonResponse(['id' => (int) $pdo->lastInsertId()] + $data, 201);
    } catch (PDOException $e) {
        // Error 23000 catches invalid foreign keys (e.g., nonexistent categories_id).
        if ((string) $e->getCode() === '23000') {
            jsonResponse(['error' => 'Invalid categories_id reference.'], 400);
        }
        jsonResponse(['error' => 'Failed to create product.'], 500);
    }
}

/**
 * Deletes a product by ID (Admin only).
 * Why: Uses rowCount() to accurately tell the caller if the product
 * actually existed before deletion.
 */
function deleteProduct(PDO $pdo, int $productId): void
{
    requireAdmin();

    try {
        $stmt = $pdo->prepare('DELETE FROM products WHERE id = ?');
        $stmt->execute([$productId]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['error' => 'Product not found.'], 404);
        }

        jsonResponse(['message' => 'Product deleted.']);
    } catch (PDOException $e) {
        // RESTRICT FK on order_items prevents deleting products that have been ordered.
        if ((string) $e->getCode() === '23000') {
            jsonResponse(['error' => 'Cannot delete product because it is referenced in past orders.'], 409);
        }
        jsonResponse(['error' => 'Failed to delete product.'], 500);
    }
}

// Route product endpoints
$pdo = getDB();

if ($method === 'GET' && $path === '/api/products') {
    listProducts($pdo);
} elseif ($method === 'GET' && preg_match('#^/api/products/(\d+)$#', $path, $matches)) {
    getProductById($pdo, (int) $matches[1]);
} elseif ($method === 'POST' && $path === '/api/products') {
    createProduct($pdo);
} elseif ($method === 'DELETE' && preg_match('#^/api/products/(\d+)$#', $path, $matches)) {
    deleteProduct($pdo, (int) $matches[1]);
} else {
    jsonResponse(['error' => 'Products endpoint not found.'], 404);
}