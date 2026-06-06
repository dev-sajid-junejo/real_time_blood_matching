<?php
require_once __DIR__ . '/../config.php';

$localConfig = __DIR__ . '/../config.local.php';
if (file_exists($localConfig)) require $localConfig;
if (!defined('GROQ_KEY')) define('GROQ_KEY', '');

$input = json_decode(file_get_contents('php://input'), true);
$messages = $input['messages'] ?? [];
$parsed = $input['parsed'] ?? [];

if (empty($messages)) error_response('Messages required');

$lastUserMsg = '';
foreach (array_reverse($messages) as $m) {
    if ($m['role'] === 'user') { $lastUserMsg = $m['text']; break; }
}

$knownInfo = json_encode($parsed);

// ─── Try Groq first ───

$groqMsgs = [
    ['role' => 'system', 'content' => "You are a blood donor matching assistant for Al-Khidmat Karachi. Keep replies 1 sentence only. Mix Urdu/Roman Urdu with English naturally.

VALID BLOOD GROUPS ONLY: A+, A-, B+, B-, AB+, AB-, O+, O-. If user says anything else, say \"Woh blood group nahi hai. Sirf yeh maanay jaate hain: A+, A-, B+, B-, AB+, AB-, O+, O-. Koi batao?\" and nothing else.

Flow:
- If user says no/nahi/not needed → politely end: \"Theek hai, jab zaroorat ho to batayein. Allah hafiz.\"
- Missing blood group → ask for it
- Has blood, missing hospital → ask hospital name
- Has blood + hospital → ask donors count + urgency
- Has phone number → confirm saved, tell to click Find Donors
- All info complete → say ready

Current known info: $knownInfo"],
];

foreach ($messages as $m) {
    $groqMsgs[] = ['role' => $m['role'] === 'ai' ? 'assistant' : 'user', 'content' => $m['text']];
}

$payload = json_encode([
    'model' => 'llama-3.3-70b-versatile',
    'messages' => $groqMsgs,
    'temperature' => 0.7,
    'max_tokens' => 200,
]);

$ctx = stream_context_create([
    'http' => [
        'method' => 'POST',
        'header' => "Content-Type: application/json\r\nAuthorization: Bearer " . GROQ_KEY . "\r\n",
        'content' => $payload,
        'timeout' => 15,
        'ignore_errors' => true,
    ],
]);

$response = @file_get_contents('https://api.groq.com/openai/v1/chat/completions', false, $ctx);
if ($response) {
    $data = json_decode($response, true);
    if (isset($data['choices'][0]['message']['content'])) {
        json_response([
            'reply' => trim($data['choices'][0]['message']['content']),
            'model' => 'groq-llama',
        ]);
        exit;
    }
}

// ─── Dynamic Fallback ───
$bg = $parsed['blood'] ?? null;
$hospital = $parsed['hospital'] ?? null;
$donors = $parsed['donors'] ?? null;
$urgency = $parsed['urgency'] ?? null;
$lower = mb_strtolower($lastUserMsg);
$hasPhone = preg_match('/[\d\-]{7,}/', $lastUserMsg);
$hasUrgency = preg_match('/urgent|emergency|jaldi|abhi|critical|asap|fori/', $lower);
$hasCount = preg_match('/(\d+)\s*(donor|unit|bottle|khoon|pint)/', $lower);
$hasGreeting = preg_match('/^.*(hi|hello|salam|assalam|slm|hii|hey|halo).*$/i', $lower);
$isJustYes = preg_match('/^(yes|haan|han|yeah|yep|ok|okay|theek|hmm|ji)$/i', trim($lastUserMsg));

$greetings = [
    "Assalam-o-Alaikum! 🩸 Khoon ki zaroorat hai? Mujhe blood group, hospital aur kitne donors chahiye — yeh bata dein. Main aapki request process kar dunga.",
    "Assalam-o-Alaikum! 🩸 Aap ne blood donor manga hai? Blood group batao aur kis hospital mein chahiye, main match kar dunga.",
    "Wa Alaikum Assalam! 🩸 Khoon ki zaroorat hai? Batao kaunsa blood group chahiye aur kahan par — JPMC, Aga Khan, ya koi aur hospital?",
];
$noBloodResponses = [
    "Blood group konsa chahiye? A+, A-, B+, B-, AB+, AB-, O+ ya O- — koi bata dein.",
    "Kaunsa blood group chahiye? Jaise A positive, B negative, O positive wagera.",
    "Mujhe blood group bata dein — A+, B-, O+ ya koi aur? Toh main matching kar sakta hoon.",
];
$noHospitalResponses = [
    "$bg — theek hai! Kaunse hospital mein chahiye? JPMC, Aga Khan, Civil, Liaquat, ya koi aur?",
    "$bg mil gaya. Ab hospital ka naam batao — kahan blood chahiye?",
    "$bg — acha! Kis hospital mein chahiye? Main nearby donors wahan ke liye match karunga.",
];
$askDonorsResponses = [
    "$bg · $hospital — perfect! Kitne donors chahiye aur kya emergency hai?",
    "$bg · $hospital — done! Ab batayein kitne donors chahiye aur urgency kya hai?",
    "$bg blood group, $hospital mein — theek hai. Donors count batao aur emergency hai ya standard?",
];
$askPhoneResponses = [
    "Aapki request record ho gayi ✅. Kya aap apna contact number share kar sakte hain? Taake donor directly aapko call kar sake.",
    "Sab set hai! ✅ Bas ek baat — apna phone number bhi de dein, taake donor aap tak pohanch sake.",
    "Main donors ko alert kar raha hoon! Contact number bhi share kar dein taake woh aapko reach kar sakein.",
];
$phoneReceivedResponses = [
    "Shukriya! 📞 Aapka contact number save ho gaya. Ab Find Donors button click karein — main matching start kar dunga.",
    "Number save ho gaya ✅. Ab neeche Find Donors par click karein, main matching start kar deta hoon.",
    "Bohat acha, number mil gaya! 🎯 Neeche Find Donors button hai, us par click karein. Matching shuru ho jayegi.",
];
$allSetResponses = [
    "Alhamdulillah! ✅ Aapki poori request ready hai. Find Donors button click karein aur main matching start kar dunga.",
    "Sab kuch set hai! 🎯 Find Donors button par click karein — main abhi nearby donors ko match karta hoon.",
    "Request complete hai! ✅ Find Donors button dabayein, main aapke liye best donors find karunga.",
];

if ($isJustYes || $hasGreeting) {
    $reply = $greetings[array_rand($greetings)];
} elseif (!$bg) {
    $reply = $noBloodResponses[array_rand($noBloodResponses)];
    if ($hasUrgency) $reply .= " Aap ne urgent likha hai, toh jaldi batao main process karun.";
} elseif (!$hospital) {
    $reply = $noHospitalResponses[array_rand($noHospitalResponses)];
} elseif (!$donors || $donors <= 1) {
    $reply = $askDonorsResponses[array_rand($askDonorsResponses)];
    if ($hasUrgency) {
        $reply = str_replace(
            ["Kitne donors chahiye aur kya emergency hai?", "Kitne donors chahiye aur urgency kya hai?"],
            ["Urgent! Kitne donors chahiye? Main jaldi match karunga.", "Emergency hai, samajh gaya. Kitne donors chahiye batao?"],
            $reply
        );
    }
} elseif (!$hasPhone) {
    $reply = $askPhoneResponses[array_rand($askPhoneResponses)];
} else {
    $reply = $phoneReceivedResponses[array_rand($phoneReceivedResponses)];
}
if ($hasCount && $bg && $hospital && !$hasPhone) {
    preg_match('/(\d+)/', $lastUserMsg, $m);
    $count = $m[1] ?? '';
    $reply = $hasUrgency
        ? "$count donors, emergency! 🚨 Samajh gaya. Bas apna contact number bhi share kar dein."
        : "$count donors — noted! ✅ Kya aap apna contact number de sakte hain?";
}

json_response(['reply' => $reply, 'model' => 'fallback']);
