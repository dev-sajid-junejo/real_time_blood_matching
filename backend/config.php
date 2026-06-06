<?php
define('CSV_PATH', __DIR__ . '/data/donors.csv');
define('REQUESTS_PATH', __DIR__ . '/data/requests.json');
define('GEOAPIFY_KEY', '4a8dd98cdcbd4b2f8a0ed517d339c196');
define('GOOGLE_MAPS_KEY', 'AIzaSyBxhGokwz_Vw-BsQlAbjHAKxAlwcyVBy9E');

if (php_sapi_name() !== 'cli') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json; charset=utf-8');
}

if (php_sapi_name() !== 'cli' && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

function json_response($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function error_response($msg, $code = 400) {
    json_response(['error' => $msg], $code);
}

function read_csv() {
    $rows = [];
    if (!file_exists(CSV_PATH)) error_response('Donors data not found', 500);
    $handle = fopen(CSV_PATH, 'r');
    $headers = fgetcsv($handle);
    while (($row = fgetcsv($handle)) !== false) {
        $rows[] = array_combine($headers, $row);
    }
    fclose($handle);
    return $rows;
}

function read_requests() {
    if (!file_exists(REQUESTS_PATH)) return [];
    return json_decode(file_get_contents(REQUESTS_PATH), true) ?: [];
}

function write_requests($requests) {
    file_put_contents(REQUESTS_PATH, json_encode($requests, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
}

function get_request($id) {
    $requests = read_requests();
    foreach ($requests as $r) {
        if ($r['id'] === $id) return $r;
    }
    return null;
}

function update_request($id, $data) {
    $requests = read_requests();
    foreach ($requests as &$r) {
        if ($r['id'] === $id) {
            $r = array_merge($r, $data);
            write_requests($requests);
            return $r;
        }
    }
    return null;
}

function generate_id() {
    return 'REQ-' . date('Y') . '-' . str_pad(random_int(1, 9999), 4, '0', STR_PAD_LEFT);
}

function blood_compatible($donor_blood, $patient_blood) {
    $compatibility = [
        'O-' => ['O-'],
        'O+' => ['O-', 'O+'],
        'A-' => ['A-', 'O-'],
        'A+' => ['A+', 'A-', 'O+', 'O-'],
        'B-' => ['B-', 'O-'],
        'B+' => ['B+', 'B-', 'O+', 'O-'],
        'AB-' => ['AB-', 'A-', 'B-', 'O-'],
        'AB+' => ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
    ];
    return isset($compatibility[strtoupper($donor_blood)]) &&
           in_array(strtoupper($patient_blood), $compatibility[strtoupper($donor_blood)]);
}
