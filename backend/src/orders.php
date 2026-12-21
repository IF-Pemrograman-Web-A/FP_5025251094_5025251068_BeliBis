<?php
declare(strict_types=1);

/**
 * Fetches orders with their nested items and product details.
 * When $userId is provided, results are scoped to that buyer;
 * when null, all orders are returned (for admin).
 */
function fetchOrdersWithItems(PDO $pdo, ?int $userId = null, ?int $orderId = null): array
{
    $conditions = [];
    $params     = [];

    if ($userId !== null) {
        $conditions[] = 'o.users_id = ?';
        $params[]     = $userId;
    }

    if ($orderId !== null) {
        $conditions[] = 'o.id = ?';
        $params[]     = $orderId;
    }

    $sql = 'SELECT
                o.id,
                o.users_id AS user_id,
                u.name AS user_name,
                o.status,
                o.total_price,
                o.created_at
            FROM orders o
            INNER JOIN users u ON o.users_id = u.id';

    if ($conditions) {
        $sql .= ' WHERE ' . implode(' AND ', $conditions);
    }

    $sql .= ' ORDER BY o.created_at DESC, o.id DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $orders = $stmt->fetchAll();

    if (empty($orders)) {
        return [];
    }

    $orderIds     = array_map(static fn (array $o): int => (int) $o['id'], $orders);
    $placeholders = implode(',', array_fill(0, count($orderIds), '?'));

    $itemStmt = $pdo->prepare(
        "SELECT
            oi.id,
            oi.orders_id,
            oi.quantity,
            oi.price_at_purchase,
            p.id AS product_id,
            p.name AS product_name,
            p.image_path AS product_image_path
         FROM order_items oi
         INNER JOIN products p ON oi.products_id = p.id
         WHERE oi.orders_id IN ({$placeholders})
         ORDER BY oi.id ASC"
    );
    $itemStmt->execute($orderIds);
    $itemRows = $itemStmt->fetchAll();

    $itemsByOrder = [];
    foreach ($itemRows as $row) {
        $oid = (int) $row['orders_id'];
        $itemsByOrder[$oid][] = [
            'id'       => (int) $row['id'],
            'quantity' => (int) $row['quantity'],
            'price'    => (float) $row['price_at_purchase'],
            'product'  => [
                'id'         => (int) $row['product_id'],
                'name'       => $row['product_name'],
                'image_path' => $row['product_image_path'],
            ],
        ];
    }

    return array_map(static function (array $order) use ($itemsByOrder): array {
        $id = (int) $order['id'];
        return [
            'id'          => $id,
            'user_id'     => (int) $order['user_id'],
            'user_name'   => $order['user_name'],
            'status'      => $order['status'],
            'total_price' => (float) $order['total_price'],
            'created_at'  => $order['created_at'],
            'items'       => $itemsByOrder[$id] ?? [],
        ];
    }, $orders);
}

/**
 * Shared transaction helper to mark a pending order as paid and deduct product stock.
 * Used by both POST /api/orders/:id/pay (buyer) and PATCH /api/admin/orders/:id (admin).
 */
function markOrderAsPaid(PDO $pdo, int $orderId, ?int $ownerUserId = null): array
{
    try {
        $pdo->beginTransaction();

        $orderSql    = 'SELECT id, users_id, status FROM orders WHERE id = ?';
        $orderParams = [$orderId];

        if ($ownerUserId !== null) {
            $orderSql     .= ' AND users_id = ?';
            $orderParams[] = $ownerUserId;
        }

        $orderSql .= ' FOR UPDATE';

        $orderStmt = $pdo->prepare($orderSql);
        $orderStmt->execute($orderParams);
        $order = $orderStmt->fetch();

        if (!$order) {
            $pdo->rollBack();
            jsonResponse(['message' => 'Order not found.'], 404);
        }

        if ($order['status'] !== 'pending') {
            $pdo->rollBack();
            jsonResponse(['message' => 'Order is already paid or cannot be paid.'], 409);
        }

        // Lock related product rows so concurrent payments cannot oversell stock.
        $itemsStmt = $pdo->prepare(
            'SELECT
                oi.products_id,
                oi.quantity,
                p.name,
                p.stock
             FROM order_items oi
             INNER JOIN products p ON oi.products_id = p.id
             WHERE oi.orders_id = ?
             FOR UPDATE'
        );
        $itemsStmt->execute([$orderId]);
        $items = $itemsStmt->fetchAll();

        foreach ($items as $item) {
            if ((int) $item['stock'] < (int) $item['quantity']) {
                $pdo->rollBack();
                jsonResponse([
                    'message' => "Insufficient stock for {$item['name']}. Available: {$item['stock']}.",
                ], 409);
            }
        }

        $decrementStmt = $pdo->prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
        foreach ($items as $item) {
            $decrementStmt->execute([(int) $item['quantity'], (int) $item['products_id']]);
        }

        $updateOrderStmt = $pdo->prepare("UPDATE orders SET status = 'paid' WHERE id = ?");
        $updateOrderStmt->execute([$orderId]);

        $pdo->commit();

        $updated = fetchOrdersWithItems($pdo, null, $orderId);
        return $updated[0];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonResponse(['error' => 'Failed to process payment.'], 500);
    }
}

/**
 * Converts the logged-in user's cart into a pending order.
 * Per KONTRAK-API.md, stock is deducted when the order is paid, NOT at checkout.
 */
function createOrder(PDO $pdo, int $userId): void
{
    try {
        $pdo->beginTransaction();

        $cartStmt = $pdo->prepare(
            'SELECT
                ci.products_id,
                ci.quantity,
                p.price
             FROM cart_items ci
             INNER JOIN products p ON ci.products_id = p.id
             WHERE ci.users_id = ?'
        );
        $cartStmt->execute([$userId]);
        $items = $cartStmt->fetchAll();

        if (empty($items)) {
            $pdo->rollBack();
            jsonResponse(['error' => 'Your cart is empty.'], 400);
        }

        $totalPrice = 0.0;
        foreach ($items as $item) {
            $totalPrice += (float) $item['price'] * (int) $item['quantity'];
        }

        $orderStmt = $pdo->prepare(
            'INSERT INTO orders (users_id, total_price, status) VALUES (?, ?, ?)'
        );
        $orderStmt->execute([$userId, $totalPrice, 'pending']);
        $orderId = (int) $pdo->lastInsertId();

        $orderItemStmt = $pdo->prepare(
            'INSERT INTO order_items (orders_id, products_id, quantity, price_at_purchase)
             VALUES (?, ?, ?, ?)'
        );

        foreach ($items as $item) {
            $orderItemStmt->execute([
                $orderId,
                (int) $item['products_id'],
                (int) $item['quantity'],
                $item['price'],
            ]);
        }

        $clearCartStmt = $pdo->prepare('DELETE FROM cart_items WHERE users_id = ?');
        $clearCartStmt->execute([$userId]);

        $pdo->commit();

        jsonResponse([
            'id'          => $orderId,
            'total_price' => (float) number_format($totalPrice, 2, '.', ''),
            'status'      => 'pending',
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonResponse(['error' => 'Checkout failed. Please try again.'], 500);
    }
}

/**
 * Lists orders belonging to the logged-in buyer (GET /api/orders).
 */
function listUserOrders(PDO $pdo, int $userId): void
{
    jsonResponse(fetchOrdersWithItems($pdo, $userId));
}

/**
 * Simulates buyer payment (POST /api/orders/:id/pay).
 */
function payOrder(PDO $pdo, int $userId, int $orderId): void
{
    $paidOrder = markOrderAsPaid($pdo, $orderId, $userId);
    jsonResponse($paidOrder);
}

/**
 * Admin: lists all orders from all users (GET /api/admin/orders).
 */
function listAdminOrders(PDO $pdo): void
{
    requireAdmin();
    jsonResponse(fetchOrdersWithItems($pdo));
}

/**
 * Admin: updates an order's status (PATCH /api/admin/orders/:id).
 * Changing status to 'paid' deducts stock using markOrderAsPaid().
 */
function updateAdminOrderStatus(PDO $pdo, int $orderId): void
{
    requireAdmin();
    $body   = getJsonBody();
    $status = trim((string) ($body['status'] ?? ''));

    if (!in_array($status, ['pending', 'paid'], true)) {
        jsonResponse(['message' => "Invalid status. Allowed values: 'pending', 'paid'."], 422);
    }

    if ($status === 'paid') {
        $updated = markOrderAsPaid($pdo, $orderId);
        jsonResponse($updated);
    }

    // Status requested is 'pending'
    $checkStmt = $pdo->prepare('SELECT id FROM orders WHERE id = ?');
    $checkStmt->execute([$orderId]);
    if (!$checkStmt->fetch()) {
        jsonResponse(['message' => 'Order not found.'], 404);
    }

    $updateStmt = $pdo->prepare("UPDATE orders SET status = 'pending' WHERE id = ?");
    $updateStmt->execute([$orderId]);

    $updated = fetchOrdersWithItems($pdo, null, $orderId);
    jsonResponse($updated[0]);
}

// Route order endpoints
$pdo = getDB();

if ($method === 'GET' && $path === '/api/admin/orders') {
    listAdminOrders($pdo);
} elseif (($method === 'PATCH' || $method === 'PUT') && preg_match('#^/api/admin/orders/(\d+)$#', $path, $matches)) {
    updateAdminOrderStatus($pdo, (int) $matches[1]);
} else {
    $userId = requireAuth();

    if ($method === 'POST' && $path === '/api/orders') {
        createOrder($pdo, $userId);
    } elseif ($method === 'GET' && $path === '/api/orders') {
        listUserOrders($pdo, $userId);
    } elseif ($method === 'POST' && preg_match('#^/api/orders/(\d+)/pay$#', $path, $matches)) {
        payOrder($pdo, $userId, (int) $matches[1]);
    } else {
        jsonResponse(['error' => 'Orders endpoint not found.'], 404);
    }
}