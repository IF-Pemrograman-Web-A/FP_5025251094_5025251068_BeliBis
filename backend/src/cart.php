<?php
declare(strict_types=1);

/**
 * Returns all cart items belonging to the currently logged-in user.
 * Why: Scopes the query to $_SESSION['user_id'] and nests product details
 * under a 'product' key to match the exact JSON shape expected by the React frontend.
 */
function getCart(PDO $pdo, int $userId): void
{
    $sql = 'SELECT
                ci.id,
                ci.quantity,
                p.id AS product_id,
                p.name,
                p.price,
                p.stock,
                p.image_path
            FROM cart_items ci
            INNER JOIN products p ON ci.products_id = p.id
            WHERE ci.users_id = ?
            ORDER BY ci.id DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();

    $cart = array_map(static function (array $row): array {
        return [
            'id'       => (int) $row['id'],
            'quantity' => (int) $row['quantity'],
            'product'  => [
                'id'         => (int) $row['product_id'],
                'name'       => $row['name'],
                'price'      => (string) $row['price'],
                'stock'      => (int) $row['stock'],
                'image_path' => $row['image_path'],
            ],
        ];
    }, $rows);

    jsonResponse($cart);
}

/**
 * Adds a product to the user's cart, or increments its quantity if already present.
 * Why: Leverages the UNIQUE(users_id, products_id) constraint via ON DUPLICATE KEY UPDATE
 * and caps the total at current stock using LEAST() to avoid exceeding available inventory.
 */
function addToCart(PDO $pdo, int $userId): void
{
    $body      = getJsonBody();
    $productId = $body['products_id'] ?? null;
    $quantity  = $body['quantity'] ?? 1;

    if (!is_numeric($productId) || (int) $productId <= 0) {
        jsonResponse(['error' => 'Valid products_id is required.'], 400);
    }

    if (!is_numeric($quantity) || (int) $quantity <= 0) {
        jsonResponse(['error' => 'Quantity must be at least 1.'], 400);
    }

    $productId = (int) $productId;
    $quantity  = (int) $quantity;

    // Fetch current stock first so we can return clear 404/400 errors before writing.
    $stockStmt = $pdo->prepare('SELECT stock FROM products WHERE id = ?');
    $stockStmt->execute([$productId]);
    $product = $stockStmt->fetch();

    if (!$product) {
        jsonResponse(['error' => 'Product not found.'], 404);
    }

    $stock = (int) $product['stock'];
    if ($stock <= 0) {
        jsonResponse(['error' => 'Product is out of stock.'], 400);
    }

    $cappedQty = min($quantity, $stock);

    $stmt = $pdo->prepare(
        'INSERT INTO cart_items (users_id, products_id, quantity)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), ?)'
    );
    $stmt->execute([$userId, $productId, $cappedQty, $stock]);

    // Return the updated cart item for immediate UI sync.
    $fetchStmt = $pdo->prepare(
        'SELECT id, quantity, products_id FROM cart_items WHERE users_id = ? AND products_id = ?'
    );
    $fetchStmt->execute([$userId, $productId]);
    $item = $fetchStmt->fetch();

    jsonResponse([
        'id'          => (int) $item['id'],
        'products_id' => (int) $item['products_id'],
        'quantity'    => (int) $item['quantity'],
    ], 201);
}

/**
 * Updates the quantity of a specific cart item owned by the logged-in user.
 * Why: Checking 'WHERE id = ? AND users_id = ?' prevents one user from modifying
 * another user's cart, and clamping between 1 and stock honors schema CHECK constraints.
 */
function updateCartItem(PDO $pdo, int $userId, int $cartItemId): void
{
    $body     = getJsonBody();
    $quantity = $body['quantity'] ?? null;

    if (!is_numeric($quantity) || (int) $quantity < 1) {
        jsonResponse(['error' => 'Quantity must be at least 1.'], 400);
    }

    // Verify ownership and fetch the product's current stock in one query.
    $stmt = $pdo->prepare(
        'SELECT ci.id, p.stock
         FROM cart_items ci
         INNER JOIN products p ON ci.products_id = p.id
         WHERE ci.id = ? AND ci.users_id = ?'
    );
    $stmt->execute([$cartItemId, $userId]);
    $item = $stmt->fetch();

    if (!$item) {
        jsonResponse(['error' => 'Cart item not found.'], 404);
    }

    $stock = (int) $item['stock'];
    if ($stock <= 0) {
        jsonResponse(['error' => 'Product is out of stock.'], 400);
    }

    $clampedQty = min((int) $quantity, $stock);

    $updateStmt = $pdo->prepare(
        'UPDATE cart_items SET quantity = ? WHERE id = ? AND users_id = ?'
    );
    $updateStmt->execute([$clampedQty, $cartItemId, $userId]);

    jsonResponse([
        'id'       => $cartItemId,
        'quantity' => $clampedQty,
    ]);
}

/**
 * Removes a cart item owned by the logged-in user.
 * Why: Scoping the DELETE by users_id ensures users can only delete their own items.
 */
function deleteCartItem(PDO $pdo, int $userId, int $cartItemId): void
{
    $stmt = $pdo->prepare('DELETE FROM cart_items WHERE id = ? AND users_id = ?');
    $stmt->execute([$cartItemId, $userId]);

    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Cart item not found.'], 404);
    }

    jsonResponse(['message' => 'Item removed from cart.']);
}

// Every cart endpoint requires an authenticated user.
$userId = requireAuth();
$pdo    = getDB();

if ($method === 'GET' && $path === '/api/cart') {
    getCart($pdo, $userId);
} elseif ($method === 'POST' && $path === '/api/cart') {
    addToCart($pdo, $userId);
} elseif ($method === 'PATCH' && preg_match('#^/api/cart/(\d+)$#', $path, $matches)) {
    updateCartItem($pdo, $userId, (int) $matches[1]);
} elseif ($method === 'DELETE' && preg_match('#^/api/cart/(\d+)$#', $path, $matches)) {
    deleteCartItem($pdo, $userId, (int) $matches[1]);
} else {
    jsonResponse(['error' => 'Cart endpoint not found.'], 404);
}