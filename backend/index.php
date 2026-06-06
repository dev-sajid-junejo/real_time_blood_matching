<?php
require_once __DIR__ . '/config.php';

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = rtrim($uri, '/');
$method = $_SERVER['REQUEST_METHOD'];

$routes = [
    'GET' => [
        '/api/donors'    => __DIR__ . '/api/donors.php',
        '/api/stats'     => __DIR__ . '/api/stats.php',
        '/api/hospitals' => __DIR__ . '/api/hospitals.php',
    ],
    'POST' => [
        '/api/requests'  => __DIR__ . '/api/requests.php',
        '/api/chat'      => __DIR__ . '/api/chat.php',
    ],
];

// Static routes
if (isset($routes[$method][$uri])) {
    require $routes[$method][$uri];
    exit;
}

// Dynamic routes: /api/requests/{id}/matches, /api/requests/{id}/confirm, /api/requests/{id}/next-wave, /api/requests/{id}/donors
if (preg_match('#^/api/requests/([A-Z0-9-]+)(/[a-zA-Z0-9_-]+)?$#', $uri, $m)) {
    $request_id = $m[1];
    $action = isset($m[2]) ? trim($m[2], '/') : 'get';
    $_REQUEST['request_id'] = $request_id;
    $_REQUEST['action'] = $action;
    require __DIR__ . '/api/requests.php';
    exit;
}

// /api/requests/{id} (GET single request)
if (preg_match('#^/api/requests/([A-Z0-9-]+)$#', $uri, $m)) {
    $_REQUEST['request_id'] = $m[1];
    $_REQUEST['action'] = 'get';
    require __DIR__ . '/api/requests.php';
    exit;
}

// Static file serving for built frontend
$dist_dir = __DIR__ . '/dist';
$static_path = $dist_dir . ($uri === '' || $uri === '/' ? '/index.html' : $uri);

if (file_exists($static_path) && !is_dir($static_path)) {
    $ext = pathinfo($static_path, PATHINFO_EXTENSION);
    $mime_map = [
        'html' => 'text/html',
        'css'  => 'text/css',
        'js'   => 'application/javascript',
        'json' => 'application/json',
        'svg'  => 'image/svg+xml',
        'png'  => 'image/png',
        'ico'  => 'image/x-icon',
    ];
    if (isset($mime_map[$ext])) header('Content-Type: ' . $mime_map[$ext]);
    readfile($static_path);
    exit;
}

// SPA fallback: serve index.html for all non-API, non-file routes
if (file_exists($dist_dir . '/index.html') && !str_starts_with($uri, '/api')) {
    header('Content-Type: text/html');
    readfile($dist_dir . '/index.html');
    exit;
}

error_response('Not Found', 404);
