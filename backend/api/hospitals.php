<?php
$hospitals = [
    ['name' => 'JPMC Hospital', 'area' => 'Saddar', 'lat' => 24.8742, 'lng' => 67.0127],
    ['name' => 'Aga Khan Hospital', 'area' => 'Clifton', 'lat' => 24.8988, 'lng' => 67.0673],
    ['name' => 'Civil Hospital', 'area' => 'Saddar', 'lat' => 24.8767, 'lng' => 67.0231],
    ['name' => 'Liaquat National Hospital', 'area' => 'North Nazimabad', 'lat' => 24.9125, 'lng' => 67.0364],
    ['name' => 'South City Hospital', 'area' => 'Clifton', 'lat' => 24.8845, 'lng' => 67.0578],
    ['name' => 'Patel Hospital', 'area' => 'Saddar', 'lat' => 24.8706, 'lng' => 67.0182],
    ['name' => 'Indus Hospital', 'area' => 'Korangi', 'lat' => 24.8377, 'lng' => 67.1448],
    ['name' => 'Ziauddin Hospital', 'area' => 'Clifton', 'lat' => 24.8894, 'lng' => 67.0698],
    ['name' => 'Dr. Ruth Pfau Civil Hospital', 'area' => 'Saddar', 'lat' => 24.8767, 'lng' => 67.0231],
    ['name' => 'Abbasi Shaheed Hospital', 'area' => 'Nazimabad', 'lat' => 24.9192, 'lng' => 67.0344],
];

json_response(['hospitals' => $hospitals]);
