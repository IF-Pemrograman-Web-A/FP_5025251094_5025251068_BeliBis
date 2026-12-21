<?php
declare(strict_types=1);

/**
 * Lists all categories ordered alphabetically, including how many products belong to each.
 * Why: Uses LEFT JOIN instead of INNER JOIN so newly created categories with 0 products
 * still appear in the admin dropdown and frontend filters.
 */
function listCategories(PDO $pdo): void
{
    $sql = 'SELECT c.id, c.name, COUNT(p.id) AS product_count
            FROM categories c
            LEFT JOIN products p ON p.categories_id = c.id
            GROUP BY c.id, c.name
            ORDER BY c.name ASC';

    $stmt = $pdo->query($sql);
    $rows = $stmt->fetchAll();

    // Cast numeric fields explicitly so JSON returns integers instead of strings.
    $categories = array_map(static function (array $row): array {
        return [
            'id'            => (int) $row['id'],
            'name'          => $row['name'],
            'product_count' => (int) $row['product_count'],
        ];
    }, $rows);

    jsonResponse($categories);
}

/**
 * Validates the category name from the JSON request body.
 * Why: Shared between createCategory() and updateCategory() so both enforce the same rules.
 */
function validateCategoryName(array $body): string
{
    $name = trim((string) ($body['name'] ?? ''));

    if ($name === '') {
        jsonResponse(['error' => 'Category name is required.'], 422);
    }

    if (strlen($name) > 100) {
        jsonResponse(['error' => 'Category name must be 100 characters or fewer.'], 422);
    }

    return $name;
}

/**
 * Creates a new category (Admin only).
 * Why: Returns 201 Created with the newly inserted category object to match the API contract.
 */
function createCategory(PDO $pdo): void
{
    requireAdmin();
    $name = validateCategoryName(getJsonBody());

    try {
        $stmt = $pdo->prepare('INSERT INTO categories (name) VALUES (?)');
        $stmt->execute([$name]);

        jsonResponse([
            'id'   => (int) $pdo->lastInsertId(),
            'name' => $name,
        ], 201);
    } catch (PDOException $e) {
        // Error 23000 catches duplicate category names if a UNIQUE constraint exists.
        if ((string) $e->getCode() === '23000') {
            jsonResponse(['error' => 'Category name already exists.'], 409);
        }
        jsonResponse(['error' => 'Failed to create category.'], 500);
    }
}

/**
 * Updates an existing category's name by ID (Admin only).
 * Why: Checks whether the category exists first so we return 404 for unknown IDs
 * instead of silently succeeding when the name happens to be unchanged.
 */
function updateCategory(PDO $pdo, int $categoryId): void
{
    requireAdmin();
    $name = validateCategoryName(getJsonBody());

    $checkStmt = $pdo->prepare('SELECT id FROM categories WHERE id = ?');
    $checkStmt->execute([$categoryId]);
    if (!$checkStmt->fetch()) {
        jsonResponse(['error' => 'Category not found.'], 404);
    }

    try {
        $stmt = $pdo->prepare('UPDATE categories SET name = ? WHERE id = ?');
        $stmt->execute([$name, $categoryId]);

        jsonResponse([
            'id'   => $categoryId,
            'name' => $name,
        ]);
    } catch (PDOException $e) {
        if ((string) $e->getCode() === '23000') {
            jsonResponse(['error' => 'Category name already exists.'], 409);
        }
        jsonResponse(['error' => 'Failed to update category.'], 500);
    }
}

/**
 * Deletes a category by ID (Admin only).
 * Why: Returns 409 when products still reference this category so the frontend can
 * display the exact conflict message, and 204 No Content on successful deletion.
 */
function deleteCategory(PDO $pdo, int $categoryId): void
{
    requireAdmin();

    // Check if any products still use this category before attempting DELETE.
    $countStmt = $pdo->prepare('SELECT COUNT(*) FROM products WHERE categories_id = ?');
    $countStmt->execute([$categoryId]);
    if ((int) $countStmt->fetchColumn() > 0) {
        jsonResponse(['message' => 'Kategori masih dipakai produk'], 409);
    }

    try {
        $stmt = $pdo->prepare('DELETE FROM categories WHERE id = ?');
        $stmt->execute([$categoryId]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['error' => 'Category not found.'], 404);
        }

        // 204 No Content: deletion succeeded with no response body.
        http_response_code(204);
        exit;
    } catch (PDOException $e) {
        // Fallback in case a foreign key RESTRICT triggers concurrently.
        if ((string) $e->getCode() === '23000') {
            jsonResponse(['message' => 'Kategori masih dipakai produk'], 409);
        }
        jsonResponse(['error' => 'Failed to delete category.'], 500);
    }
}

// Route category endpoints
$pdo = getDB();

if ($method === 'GET' && $path === '/api/categories') {
    listCategories($pdo);
} elseif ($method === 'POST' && $path === '/api/categories') {
    createCategory($pdo);
} elseif (($method === 'PUT' || $method === 'PATCH') && preg_match('#^/api/categories/(\d+)$#', $path, $matches)) {
    updateCategory($pdo, (int) $matches[1]);
} elseif ($method === 'DELETE' && preg_match('#^/api/categories/(\d+)$#', $path, $matches)) {
    deleteCategory($pdo, (int) $matches[1]);
} else {
    jsonResponse(['error' => 'Categories endpoint not found.'], 404);
}