<?php
$donors = read_csv();

$blood_group = $_GET['blood_group'] ?? null;
$area = $_GET['area'] ?? null;
$availability = $_GET['availability'] ?? null;
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$search = $_GET['search'] ?? null;

$filtered = [];

foreach ($donors as $d) {
    if ($blood_group && strcasecmp($d['blood_group'], $blood_group) !== 0) continue;
    if ($area && stripos($d['area'], $area) === false) continue;
    if ($availability && strcasecmp($d['availability_status'], $availability) !== 0) continue;
    if ($search && stripos($d['name'], $search) === false && stripos($d['area'], $search) === false) continue;

    $filtered[] = [
        'id' => (int)$d['id'],
        'name' => $d['name'],
        'gender' => $d['gender'],
        'blood_group' => $d['blood_group'],
        'area' => $d['area'],
        'phone' => $d['phone'],
        'response_score' => (int)$d['response_score'],
        'times_contacted' => (int)$d['times_contacted'],
        'availability_status' => $d['availability_status'],
        'last_donation_date' => $d['last_donation_date'],
    ];
}

usort($filtered, fn($a, $b) => $b['response_score'] - $a['response_score']);

$total = count($filtered);
$offset = ($page - 1) * $limit;
$paged = array_slice($filtered, $offset, $limit);

json_response([
    'donors' => $paged,
    'total' => $total,
    'page' => $page,
    'per_page' => $limit,
]);
