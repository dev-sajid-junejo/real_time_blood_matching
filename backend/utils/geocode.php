<?php
define('GEOCODE_CACHE_PATH', __DIR__ . '/../data/geocode_cache.json');

// Karachi area approximate coordinates (no API calls needed)
const KARACHI_AREAS = [
    'Gulshan-e-Iqbal' => ['lat' => 24.9200, 'lng' => 67.0900],
    'Saddar' => ['lat' => 24.8767, 'lng' => 67.0222],
    'DHA' => ['lat' => 24.8119, 'lng' => 67.0500],
    'Defence' => ['lat' => 24.8119, 'lng' => 67.0500],
    'Clifton' => ['lat' => 24.8106, 'lng' => 67.0328],
    'Korangi' => ['lat' => 24.8377, 'lng' => 67.1448],
    'North Nazimabad' => ['lat' => 24.9125, 'lng' => 67.0364],
    'Nazimabad' => ['lat' => 24.9192, 'lng' => 67.0344],
    'Landhi' => ['lat' => 24.8500, 'lng' => 67.2000],
    'PECHS' => ['lat' => 24.8767, 'lng' => 67.0722],
    'Federal B Area' => ['lat' => 24.9167, 'lng' => 67.0333],
    'Malir' => ['lat' => 24.9000, 'lng' => 67.2000],
    'Orangi' => ['lat' => 24.9500, 'lng' => 66.9833],
    'Scheme 33' => ['lat' => 24.8833, 'lng' => 67.1167],
    'Gulistan-e-Johar' => ['lat' => 24.9000, 'lng' => 67.1167],
    'Bahadurabad' => ['lat' => 24.8833, 'lng' => 67.0667],
];

function get_coords($area_name) {
    $area_name = trim($area_name);

    // Check hardcoded areas first
    if (isset(KARACHI_AREAS[$area_name])) {
        return KARACHI_AREAS[$area_name];
    }

    // Check cache
    $cache = [];
    if (file_exists(GEOCODE_CACHE_PATH)) {
        $cache = json_decode(file_get_contents(GEOCODE_CACHE_PATH), true) ?: [];
    }
    if (isset($cache[$area_name])) {
        return $cache[$area_name];
    }

    // Try Geoapify API
    $coords = geocode_via_api($area_name);
    if ($coords) {
        $cache[$area_name] = $coords;
        file_put_contents(GEOCODE_CACHE_PATH, json_encode($cache));
        return $coords;
    }

    return null;
}

function geocode_via_api($query) {
    $query = $query . ', Karachi, Pakistan';
    $url = 'https://api.geoapify.com/v1/geocode/search?text=' . urlencode($query) . '&apiKey=' . GEOAPIFY_KEY;
    $ctx = stream_context_create(['http' => ['timeout' => 5]]);
    $response = @file_get_contents($url, false, $ctx);
    if (!$response) return null;
    $data = json_decode($response, true);
    if (!empty($data['features'][0]['geometry']['coordinates'])) {
        $coords = $data['features'][0]['geometry']['coordinates'];
        return ['lat' => $coords[1], 'lng' => $coords[0]];
    }
    return null;
}

function haversine_distance($lat1, $lng1, $lat2, $lng2) {
    $earth_radius = 6371;
    $d_lat = deg2rad($lat2 - $lat1);
    $d_lng = deg2rad($lng2 - $lng1);
    $a = sin($d_lat / 2) * sin($d_lat / 2) +
         cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
         sin($d_lng / 2) * sin($d_lng / 2);
    $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
    return round($earth_radius * $c, 1);
}

function proximity_score($distance_km) {
    if ($distance_km === null) return 50;
    if ($distance_km <= 2) return 100;
    if ($distance_km <= 5) return 80;
    if ($distance_km <= 10) return 60;
    if ($distance_km <= 20) return 40;
    return 20;
}

function eligibility_score($last_donation_date) {
    if (!$last_donation_date || $last_donation_date === '') return 50;
    $last = strtotime($last_donation_date);
    if (!$last) return 50;
    $months = (time() - $last) / (30 * 24 * 3600);
    if ($months >= 4) return 100;
    if ($months >= 3) return 80;
    if ($months >= 2) return 60;
    if ($months >= 1) return 40;
    return 20;
}

function fatigue_score($times_contacted) {
    if ($times_contacted <= 2) return 100;
    if ($times_contacted <= 5) return 70;
    if ($times_contacted <= 10) return 40;
    return 10;
}

function compute_composite_score($donor, $hospital_coords = null) {
    $score_weight = 0.40;
    $proximity_weight = 0.30;
    $eligibility_weight = 0.20;
    $fatigue_weight = 0.10;

    $score = (int)$donor['response_score'];
    $score_norm = $score; // 0-100

    // Proximity
    $dist = null;
    if ($hospital_coords) {
        $donor_coords = get_coords($donor['area']);
        if ($donor_coords) {
            $dist = haversine_distance(
                $hospital_coords['lat'], $hospital_coords['lng'],
                $donor_coords['lat'], $donor_coords['lng']
            );
        }
    }
    $prox = proximity_score($dist);

    $elig = eligibility_score($donor['last_donation_date'] ?? '');
    $fat = fatigue_score((int)$donor['times_contacted']);

    $composite = round(
        $score_norm * $score_weight +
        $prox * $proximity_weight +
        $elig * $eligibility_weight +
        $fat * $fatigue_weight
    );

    return [
        'composite_score' => $composite,
        'distance_km' => $dist,
        'proximity_score' => $prox,
        'eligibility_score' => $elig,
        'fatigue_score' => $fat,
        'score_component' => $score_norm,
    ];
}

function get_hospital_coords($hospital_name) {
    $hospitals_json = file_get_contents(__DIR__ . '/../api/hospitals.php');
    // Extract hospital coords from hospitals list
    $hospitals = [
        'JPMC Hospital' => ['lat' => 24.8742, 'lng' => 67.0127],
        'Aga Khan Hospital' => ['lat' => 24.8988, 'lng' => 67.0673],
        'Civil Hospital' => ['lat' => 24.8767, 'lng' => 67.0231],
        'Liaquat National Hospital' => ['lat' => 24.9125, 'lng' => 67.0364],
        'South City Hospital' => ['lat' => 24.8845, 'lng' => 67.0578],
        'Patel Hospital' => ['lat' => 24.8706, 'lng' => 67.0182],
        'Indus Hospital' => ['lat' => 24.8377, 'lng' => 67.1448],
        'Ziauddin Hospital' => ['lat' => 24.8894, 'lng' => 67.0698],
    ];
    return $hospitals[$hospital_name] ?? null;
}
