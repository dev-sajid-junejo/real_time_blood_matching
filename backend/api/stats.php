<?php
$donors = read_csv();

$total_donors = count($donors);
$available = 0;
$areas = [];
$blood_groups = [];

foreach ($donors as $d) {
    if ($d['availability_status'] === 'available') $available++;
    $areas[$d['area']] = true;
    $bg = strtoupper($d['blood_group']);
    if (!isset($blood_groups[$bg])) $blood_groups[$bg] = 0;
    $blood_groups[$bg]++;
}

$total_areas = count($areas);
$match_rate = $total_donors > 0 ? round(($available / $total_donors) * 100) : 0;

// Get unique areas for hospital count estimation
$hospitals_count = 38; // Known hospitals in Karachi

json_response([
    'total_donors' => $total_donors,
    'available_donors' => $available,
    'total_areas' => $total_areas,
    'hospitals_count' => $hospitals_count,
    'match_rate' => $match_rate,
    'blood_groups' => $blood_groups,
    'areas' => array_keys($areas),
]);
