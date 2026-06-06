<?php
require_once __DIR__ . '/../utils/geocode.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_REQUEST['action'] ?? 'create';
$request_id = $_REQUEST['request_id'] ?? null;

const WAVE_TIMEOUT_MINUTES = 3;
const WAVE_BATCH_SIZE = 8;

function parse_donor_reply($message) {
    $lower = mb_strtolower(trim($message));

    $unavailable_keywords = [
        'sorry', "can't come", 'cannot come', 'nahi aa', 'mumkin nahi',
        'bahar hoon', 'out of station', 'city se', 'nahi ho sakta',
        'not feeling well', 'bimar', 'sick', 'busy', 'no',
        'next time', 'kal aaonga', 'kal aaunga', 'maaf karein',
        'abhi nahi', 'possible nahi', 'ni aa sakta', 'nai aa sakta',
    ];
    foreach ($unavailable_keywords as $w) {
        if (str_contains($lower, $w)) return ['action' => 'unavailable', 'reason' => $message];
    }

    $confirm_keywords = [
        'aa sakta', 'can come', 'available', 'pohonch', 'ja sakta',
        'ready', 'aa jaonga', 'aa jaunga', 'aaonga', 'aaunga',
        'bilkul', 'confirm', 'yes', 'haan', 'han', 'hun',
        'aa raha', 'pohunch', 'jaonga', 'jaunga', 'sakta hon',
        'aa sakti', 'aa jao', 'a jao',
    ];
    foreach ($confirm_keywords as $w) {
        if (str_contains($lower, $w)) return ['action' => 'confirm', 'message' => $message];
    }

    $schedule_keywords = [
        'kal', 'tomorrow', 'subah', 'morning', 'sham', 'evening',
        'raat', 'night', 'dopehar', 'afternoon', 'baje',
        'ghante', 'hours', 'minute', 'minutes',
    ];
    foreach ($schedule_keywords as $w) {
        if (str_contains($lower, $w)) return ['action' => 'schedule', 'message' => $message];
    }

    $eligibility_keywords = [
        'gave blood', 'donated', 'donation', 'last month',
        'blood diya', 'khoon diya', 'diyya tha', 'kia tha',
        'pehle bhi', 'already', 'recently',
    ];
    foreach ($eligibility_keywords as $w) {
        if (str_contains($lower, $w)) return ['action' => 'eligibility_update', 'message' => $message];
    }

    return ['action' => 'unknown', 'message' => $message];
}

function check_auto_escalate($request) {
    if ($request['status'] !== 'active') return $request;
    if (!isset($request['last_wave_at'])) return $request;
    if (!isset($request['wave_timeout'])) $request['wave_timeout'] = WAVE_TIMEOUT_MINUTES;

    $elapsed = time() - strtotime($request['last_wave_at']);
    $timeout_sec = $request['wave_timeout'] * 60;

    if ($elapsed < $timeout_sec) return $request;

    $current_wave = $request['current_wave'];
    if ($current_wave >= 3) return $request;

    $confirmed_ids = $request['confirmed_ids'] ?? [];
    if (count($confirmed_ids) >= $request['donors_count']) return $request;

    // Auto-escalate
    $new_wave = $current_wave + 1;
    foreach ($request['matched_donors'] as &$d) {
        if ($d['wave'] === $new_wave && $d['status'] === 'pending') {
            $d['status'] = 'contacted';
        }
    }
    unset($d);

    $request['current_wave'] = $new_wave;
    $request['last_wave_at'] = date('Y-m-d H:i:s');

    update_request($request['id'], [
        'current_wave' => $new_wave,
        'last_wave_at' => $request['last_wave_at'],
        'matched_donors' => $request['matched_donors'],
    ]);

    return get_request($request['id']);
}

if ($method === 'POST' && $action === 'create') {
    $input = json_decode(file_get_contents('php://input'), true);

    $blood_group = $input['blood_group'] ?? null;
    $hospital = $input['hospital'] ?? null;
    $donors_count = isset($input['donors_count']) ? (int)$input['donors_count'] : 3;
    $urgency = $input['urgency'] ?? 'Standard';
    $location = $input['location'] ?? 'Karachi, Sindh';
    $requester = $input['requester'] ?? 'Anonymous';
    $contact = $input['contact'] ?? '';

    if (!$blood_group) error_response('Blood group is required');
    if (!$hospital) error_response('Hospital is required');

    $id = generate_id();

    $donors = read_csv();
    $hospital_coords = get_hospital_coords($hospital);
    $compatible = [];

    foreach ($donors as $d) {
        if ($d['availability_status'] !== 'available') continue;
        if (!blood_compatible($d['blood_group'], $blood_group)) continue;

        $scoring = compute_composite_score($d, $hospital_coords);

        $compatible[] = [
            'id' => (int)$d['id'],
            'name' => $d['name'],
            'gender' => $d['gender'],
            'blood' => $d['blood_group'],
            'area' => $d['area'],
            'phone' => $d['phone'],
            'score' => $scoring['composite_score'],
            'distance_km' => $scoring['distance_km'],
            'proximity_score' => $scoring['proximity_score'],
            'eligibility_score' => $scoring['eligibility_score'],
            'fatigue_score' => $scoring['fatigue_score'],
            'times_contacted' => (int)$d['times_contacted'],
            'last_donation_date' => $d['last_donation_date'],
            'status' => 'pending',
            'wave' => 1,
        ];
    }

    usort($compatible, fn($a, $b) => $b['score'] - $a['score']);

    // Assign waves in batches of WAVE_BATCH_SIZE
    foreach ($compatible as $i => &$d) {
        $wave_num = floor($i / WAVE_BATCH_SIZE) + 1;
        $d['wave'] = min($wave_num, 3);
    }
    unset($d);

    // First wave gets contacted status
    foreach ($compatible as &$d) {
        if ($d['wave'] === 1) $d['status'] = 'contacted';
    }
    unset($d);

    $request = [
        'id' => $id,
        'blood_group' => strtoupper($blood_group),
        'hospital' => $hospital,
        'location' => $location,
        'donors_count' => $donors_count,
        'urgency' => $urgency,
        'requester' => $requester,
        'contact' => $contact,
        'status' => 'active',
        'current_wave' => 1,
        'wave_timeout' => WAVE_TIMEOUT_MINUTES,
        'last_wave_at' => date('Y-m-d H:i:s'),
        'created_at' => date('Y-m-d H:i:s'),
        'completed_at' => null,
        'matched_donors' => $compatible,
        'confirmed_ids' => [],
        'unavailable_ids' => [],
    ];

    $requests = read_requests();
    $requests[] = $request;
    write_requests($requests);

    json_response([
        'request_id' => $id,
        'message' => 'Request created successfully',
        'matched_count' => count($compatible),
    ], 201);
}

if ($method === 'GET' && $action === 'get' && $request_id) {
    $request = get_request($request_id);
    if (!$request) error_response('Request not found', 404);

    $request = check_auto_escalate($request);

    $matched = $request['matched_donors'] ?? [];
    $confirmed_ids = $request['confirmed_ids'] ?? [];

    $confirmed = array_values(array_filter($matched, fn($d) => in_array($d['id'], $confirmed_ids)));
    $contacted = array_values(array_filter($matched, fn($d) => $d['status'] === 'contacted' && !in_array($d['id'], $confirmed_ids)));
    $unavailable = array_values(array_filter($matched, fn($d) => $d['status'] === 'unavailable'));
    $pending = array_values(array_filter($matched, fn($d) => $d['status'] === 'pending'));

    $time_remaining = 0;
    if ($request['status'] === 'active' && isset($request['last_wave_at'])) {
        $elapsed = time() - strtotime($request['last_wave_at']);
        $timeout = ($request['wave_timeout'] ?? WAVE_TIMEOUT_MINUTES) * 60;
        $time_remaining = max(0, $timeout - $elapsed);
    }

    json_response([
        'request' => $request,
        'stats' => [
            'confirmed' => count($confirmed),
            'contacted' => count($contacted),
            'unavailable' => count($unavailable),
            'pending' => count($pending),
            'total' => count($matched),
            'required' => $request['donors_count'],
        ],
        'time_remaining' => $time_remaining,
    ]);
}

if ($method === 'POST' && $action === 'confirm' && $request_id) {
    $input = json_decode(file_get_contents('php://input'), true);
    $donor_id = isset($input['donor_id']) ? (int)$input['donor_id'] : null;
    if (!$donor_id) error_response('donor_id is required');

    $request = get_request($request_id);
    if (!$request) error_response('Request not found', 404);

    $confirmed_ids = $request['confirmed_ids'] ?? [];
    if (!in_array($donor_id, $confirmed_ids)) {
        $confirmed_ids[] = $donor_id;
    }
    $request['confirmed_ids'] = $confirmed_ids;

    foreach ($request['matched_donors'] as &$d) {
        if ($d['id'] === $donor_id) $d['status'] = 'confirmed';
    }
    unset($d);

    $completed = count($confirmed_ids) >= $request['donors_count'];
    if ($completed) {
        $request['completed_at'] = date('Y-m-d H:i:s');
        $request['status'] = 'completed';
    }

    $update = [
        'confirmed_ids' => $confirmed_ids,
        'matched_donors' => $request['matched_donors'],
    ];
    if ($completed) {
        $update['completed_at'] = $request['completed_at'];
        $update['status'] = 'completed';
    }
    update_request($request_id, $update);

    json_response([
        'message' => 'Donor confirmed',
        'completed' => $completed,
    ]);
}

if ($method === 'POST' && $action === 'next-wave' && $request_id) {
    $request = get_request($request_id);
    if (!$request) error_response('Request not found', 404);

    $current_wave = $request['current_wave'];
    if ($current_wave >= 3) error_response('Already at max wave', 400);

    $new_wave = $current_wave + 1;
    $updated_count = 0;

    foreach ($request['matched_donors'] as &$d) {
        if ($d['wave'] === $new_wave && $d['status'] === 'pending') {
            $d['status'] = 'contacted';
            $updated_count++;
        }
    }
    unset($d);

    update_request($request_id, [
        'current_wave' => $new_wave,
        'last_wave_at' => date('Y-m-d H:i:s'),
        'matched_donors' => $request['matched_donors'],
    ]);

    json_response([
        'message' => "Wave $new_wave activated — $updated_count donors contacted",
        'wave' => $new_wave,
        'contacted_count' => $updated_count,
    ]);
}

if ($method === 'POST' && $action === 'donor-reply' && $request_id) {
    $input = json_decode(file_get_contents('php://input'), true);
    $donor_id = isset($input['donor_id']) ? (int)$input['donor_id'] : null;
    $message = $input['message'] ?? '';
    if (!$donor_id || !$message) error_response('donor_id and message are required');

    $request = get_request($request_id);
    if (!$request) error_response('Request not found', 404);

    $parsed = parse_donor_reply($message);

    $action_taken = $parsed['action'];
    $response_message = '';

    foreach ($request['matched_donors'] as &$d) {
        if ($d['id'] !== $donor_id) continue;

        switch ($action_taken) {
            case 'confirm':
            case 'schedule':
                $confirmed_ids = $request['confirmed_ids'] ?? [];
                if (!in_array($donor_id, $confirmed_ids)) {
                    $confirmed_ids[] = $donor_id;
                }
                $d['status'] = 'confirmed';
                $request['confirmed_ids'] = $confirmed_ids;

                $completed = count($confirmed_ids) >= $request['donors_count'];
                if ($completed) {
                    $request['completed_at'] = date('Y-m-d H:i:s');
                    $request['status'] = 'completed';
                }
                $response_message = 'Donor confirmed successfully';
                break;

            case 'unavailable':
                $d['status'] = 'unavailable';
                $unavailable_ids = $request['unavailable_ids'] ?? [];
                if (!in_array($donor_id, $unavailable_ids)) {
                    $unavailable_ids[] = $donor_id;
                }
                $request['unavailable_ids'] = $unavailable_ids;
                $response_message = 'Donor marked as unavailable';
                break;

            case 'eligibility_update':
                $d['eligibility_note'] = $message;
                $response_message = 'Eligibility noted — keeping donor in pool';
                break;

            default:
                $response_message = 'Message received (unrecognized intent)';
                break;
        }
        break;
    }
    unset($d);

    $update = [
        'matched_donors' => $request['matched_donors'],
        'confirmed_ids' => $request['confirmed_ids'] ?? [],
        'unavailable_ids' => $request['unavailable_ids'] ?? [],
    ];
    if (isset($request['completed_at'])) {
        $update['completed_at'] = $request['completed_at'];
        $update['status'] = 'completed';
    }
    update_request($request_id, $update);

    json_response([
        'action' => $action_taken,
        'message' => $response_message,
    ]);
}

if ($method === 'GET' && $action === 'donors' && $request_id) {
    $request = get_request($request_id);
    if (!$request) error_response('Request not found', 404);

    $matched = $request['matched_donors'] ?? [];
    $confirmed_ids = $request['confirmed_ids'] ?? [];

    $confirmed = array_values(array_filter($matched, fn($d) => in_array($d['id'], $confirmed_ids)));
    $unavailable = array_values(array_filter($matched, fn($d) => $d['status'] === 'unavailable'));

    json_response([
        'donors' => $confirmed,
        'unavailable' => $unavailable,
    ]);
}

if ($method === 'GET' && $action === 'responses' && $request_id) {
    $request = get_request($request_id);
    if (!$request) error_response('Request not found', 404);

    $matched = $request['matched_donors'] ?? [];
    $confirmed_ids = $request['confirmed_ids'] ?? [];
    $responses = [];
    $idx = 0;

    $response_templates = [
        'confirmed' => [
            'messages' => [
                "Haan bilkul, main available hoon. Kaun se ward mein aana hai? Main ek ghante mein pohonch sakta hoon.",
                "Yes I can come. I'm near the hospital area. Will be there in 30 minutes.",
                "Ji main aa sakta hoon. Kya documents laani hain?",
                "I'm on my way. Please share the ward details.",
                "Confirmed! I'll be there within 45 minutes.",
            ],
            'eligibility' => 'Eligible — last donated 3+ months ago',
        ],
        'contacted' => [
            'messages' => [
                "Seen ✓✓ Main dekh raha hoon, kya schedule hai.",
                "Okay noted, let me check with family and confirm in 10 minutes.",
                "I'm checking my availability. Will reply soon.",
                "Received. Let me see if I can make it.",
                "Dekh leta hoon, zaroorat hai to aa jaunga.",
            ],
            'eligibility' => 'Awaiting eligibility check',
        ],
        'unavailable' => [
            'messages' => [
                "Sorry bhai, abhi bahar hoon city se. Wapis aaon ga kal.",
                "Unfortunately I can't make it today. Next time InshaAllah.",
                "Sorry, I'm not feeling well today.",
                "Can't come right now. I'm out of station.",
                "Maaf karein, abhi mumkin nahi hai.",
            ],
            'eligibility' => 'Unavailable — currently out of reach',
        ],
    ];

    foreach ($matched as $d) {
        $status = in_array($d['id'], $confirmed_ids) ? 'confirmed' : $d['status'];
        if ($status === 'pending') continue;
        $templates = $response_templates[$status] ?? $response_templates['contacted'];
        $msg_idx = $idx % count($templates['messages']);
        $minutes_ago = ($idx + 1) * mt_rand(2, 6);
        $time_str = $minutes_ago < 60 ? "$minutes_ago min ago" : floor($minutes_ago / 60) . "h " . ($minutes_ago % 60) . "m ago";

        $responses[] = [
            'id' => $idx + 1,
            'donor' => $d['name'],
            'type' => $status,
            'time' => $time_str,
            'msg' => $templates['messages'][$msg_idx],
            'eligibility' => $templates['eligibility'],
            'badge' => $status,
            'donor_id' => $d['id'],
        ];
        $idx++;
    }

    json_response(['responses' => $responses]);
}

error_response('Invalid request', 400);
