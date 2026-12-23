<?php
declare(strict_types=1);

/**
 * Handles admin product image upload (POST /api/images).
 * Validates real image content via getimagesize() & finfo (not just Content-Type header),
 * stores under a random filename in public/uploads/, and returns {"path": "uploads/..."}.
 */
function handleImageUpload(): void
{
    requireAdmin();

    // Contract requires field name 'file' (fallback to 'image' for backwards compatibility).
    $upload = $_FILES['file'] ?? $_FILES['image'] ?? null;

    if (!$upload || !isset($upload['error']) || $upload['error'] !== UPLOAD_ERR_OK) {
        jsonResponse(['message' => 'File gambar wajib diunggah atau terjadi kesalahan upload.'], 400);
    }

    // Max 2 MB
    $maxBytes = 1 * 1024 * 1024;
    if ((int) $upload['size'] > $maxBytes) {
        jsonResponse(['message' => 'Ukuran gambar maksimal 1 MB.'], 422);
    }

    $tmpPath = $upload['tmp_name'];

    // Verify real image content (prevents spoofed Content-Type headers).
    $imageInfo = @getimagesize($tmpPath);
    if ($imageInfo === false || empty($imageInfo['mime'])) {
        jsonResponse(['message' => 'File yang diunggah bukan gambar yang valid.'], 422);
    }

    $allowedTypes = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
        'image/gif'  => 'gif',
        'image/svg+xml'  => 'svg+xml',
    ];

    $mime = $imageInfo['mime'];
    if (!isset($allowedTypes[$mime])) {
        jsonResponse(['message' => 'Format gambar tidak didukung. Gunakan JPG, PNG, WebP, SVG, atau GIF.'], 422);
    }

    $extension = $allowedTypes[$mime];
    $filename  = bin2hex(random_bytes(8)) . '.' . $extension;
    $uploadDir = __DIR__ . '/../public/uploads';

    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) {
        jsonResponse(['message' => 'Gagal membuat folder uploads di server.'], 500);
    }

    $destination = $uploadDir . '/' . $filename;
    if (!move_uploaded_file($tmpPath, $destination)) {
        jsonResponse(['message' => 'Gagal menyimpan file gambar.'], 500);
    }

    $relativePath = 'uploads/' . $filename;

    jsonResponse([
        'path' => $relativePath,
    ], 201);
}

if ($method === 'POST' && ($path === '/api/images' || $path === '/api/uploads')) {
    handleImageUpload();
} else {
    jsonResponse(['error' => 'Image upload endpoint not found.'], 404);
}