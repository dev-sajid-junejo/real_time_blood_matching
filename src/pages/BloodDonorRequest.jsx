import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageBubble } from "../components/MessageBubble";
import { TypingIndicator } from "../components/TypingIndicator";
import { RequestSummaryCard } from "../components/RequestSummaryCard";

const API_BASE = "/api";

const mockConversation = [
  {
    id: 1,
    role: "ai",
    text: "Assalam-o-Alaikum! 🩸 Khoon ki zaroorat hai? Mujhe batayein — blood group, hospital, aur kitne donors chahiye. Main aapki request process kar deta hoon.",
    time: "10:30 AM",
  },
];

const suggestedPhrases = [
  "A+ blood chahiye JPMC mein",
  "O negative urgently needed at Aga Khan",
  "2 donors B+ blood group Liaquat Hospital",
  "AB- blood group, Civil Hospital, emergency",
];

const parseRequest = (messages) => {
  const allText = messages
    .filter((m) => m.role === "user")
    .map((m) => m.text)
    .join(" ")
    .toLowerCase();

  const bloodGroups = ["a+", "a-", "b+", "b-", "ab+", "ab-", "o+", "o-"];
  let blood = null;
  for (const bg of bloodGroups) {
    if (allText.includes(bg)) {
      blood = bg.toUpperCase();
      break;
    }
  }

  const hospitals = [
    { key: "jpmc", name: "JPMC Hospital" },
    { key: "aga khan", name: "Aga Khan Hospital" },
    { key: "civil", name: "Civil Hospital" },
    { key: "liaquat", name: "Liaquat National Hospital" },
    { key: "south city", name: "South City Hospital" },
    { key: "patel", name: "Patel Hospital" },
    { key: "indus", name: "Indus Hospital" },
    { key: "ziauddin", name: "Ziauddin Hospital" },
  ];
  let hospital = null;
  for (const h of hospitals) {
    if (allText.includes(h.key)) {
      hospital = h.name;
      break;
    }
  }

  const donorMatch = allText.match(/(\d+)\s*(donor|unit|bottle|khoon|pint)/);
  const donors = donorMatch ? parseInt(donorMatch[1]) : 1;

  const urgencyWords = ["urgent", "emergency", "jaldi", "abhi", "critical", "asap", "fori"];
  const urgency = urgencyWords.some((w) => allText.includes(w)) ? "Critical" : "Standard";

  const locationHints = ["saddar", "gulshan", "defence", "clifton", "korangi", "landhi", "north nazimabad", "nazimabad"];
  let location = hospital ? "Karachi" : null;
  for (const l of locationHints) {
    if (allText.includes(l)) {
      location = l.charAt(0).toUpperCase() + l.slice(1) + ", Karachi";
      break;
    }
  }
  if (!location && hospital) location = "Karachi, Sindh";

  return { blood, hospital, location, donors, urgency };
};

const phoneRegex = /[\d\-]{7,}/;
let contactShared = false;

export default function BloodDonorRequest() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState(mockConversation);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [parsedData, setParsedData] = useState({ blood: null, hospital: null, location: null, donors: 1, urgency: "Standard" });
  const [showCard, setShowCard] = useState(false);
  const [stats, setStats] = useState({ total_donors: 1240, hospitals_count: 38, match_rate: 94 });
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    fetch(`${API_BASE}/stats`)
      .then(r => r.json())
      .then(data => {
        if (data.total_donors) setStats(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const now = () => {
    const d = new Date();
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  };

  const sendMessage = async (text) => {
    if (!text.trim()) return;
    const userMsg = { id: Date.now(), role: "user", text: text.trim(), time: now() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");

    const parsed = parseRequest(updated);
    setParsedData(parsed);
    if (parsed.blood && parsed.hospital) setShowCard(true);

    const allUserText = updated.filter(m => m.role === "user").map(m => m.text).join(" ");
    if (phoneRegex.test(allUserText)) contactShared = true;

    setIsTyping(true);
    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updated,
          parsed,
        }),
      });
      const data = await res.json();
      const replyText = data.reply || "Kuch masla hai, dobara batayein?";
      const aiMsg = { id: Date.now() + 1, role: "ai", text: replyText, time: now() };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      const fallback = "Mujhe samajhne mein masla ho gaya. Dobara batayein?";
      const aiMsg = { id: Date.now() + 1, role: "ai", text: fallback, time: now() };
      setMessages((prev) => [...prev, aiMsg]);
    }
    setIsTyping(false);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleFindDonors = async () => {
    if (!parsedData.blood || !parsedData.hospital) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blood_group: parsedData.blood,
          hospital: parsedData.hospital,
          donors_count: parsedData.donors,
          urgency: parsedData.urgency,
          location: parsedData.location,
        }),
      });
      const data = await res.json();
      if (data.request_id) {
        navigate(`/matching-dashboard?rid=${data.request_id}`);
      }
    } catch (e) {
      console.error("Failed to create request", e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-rose-50 flex flex-col">
      {/* Top Nav */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 shadow-sm sticky top-0 z-10">
        <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center shadow">
          <span className="text-white text-lg">🩸</span>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-gray-900 text-sm leading-tight">Blood Donor Match</h1>
          <p className="text-xs text-green-600 font-medium">● AI Assistant Online</p>
        </div>
        <div className="flex items-center gap-1.5 bg-red-50 border border-red-100 rounded-full px-3 py-1">
          <span className="text-red-600 text-xs font-semibold">Karachi</span>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col lg:flex-row gap-0 lg:gap-6 max-w-5xl mx-auto w-full px-0 lg:px-6 py-0 lg:py-6">

        {/* Chat Panel */}
        <div className="flex-1 flex flex-col bg-white lg:rounded-2xl lg:border lg:border-gray-200 lg:shadow-md overflow-hidden">
          <div className="bg-gray-50 border-b border-gray-200 px-4 py-2.5 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              🔒 Secure & Confidential · Urdu, Roman Urdu & English supported
            </p>
            <button
              onClick={() => {
                setMessages(mockConversation);
                setParsedData({ blood: null, hospital: null, location: null, donors: 1, urgency: "Standard" });
                setShowCard(false);
                contactShared = false;
              }}
              className="text-xs text-red-500 hover:text-red-700 font-medium transition-colors"
            >
              Clear
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 bg-[#f5f0eb]" style={{ minHeight: 320, maxHeight: 480 }}>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))}
            {isTyping && <TypingIndicator />}
            <div ref={chatEndRef} />
          </div>

          <div className="bg-white border-t border-gray-100 px-3 py-2 flex gap-2 overflow-x-auto no-scrollbar">
            {suggestedPhrases.map((phrase) => (
              <button
                key={phrase}
                onClick={() => sendMessage(phrase)}
                className="flex-shrink-0 text-xs bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-full px-3 py-1.5 transition-colors font-medium"
              >
                {phrase}
              </button>
            ))}
          </div>

          <div className="bg-white border-t border-gray-200 px-3 py-3 flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Blood group, hospital, donors — type in any language..."
              rows={1}
              className="flex-1 resize-none bg-gray-100 rounded-2xl px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-red-300 transition-all max-h-28"
              style={{ lineHeight: "1.5" }}
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim()}
              className="w-10 h-10 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 rounded-full flex items-center justify-center transition-all flex-shrink-0 shadow-md"
            >
              <svg className="w-4 h-4 text-white rotate-45" fill="currentColor" viewBox="0 0 24 24">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:w-72 px-4 lg:px-0 pb-6 lg:pb-0 flex flex-col gap-4">
          {!showCard && (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="text-center mb-4">
                <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="text-3xl">🩸</span>
                </div>
                <h2 className="font-bold text-gray-900 text-sm">How it works</h2>
              </div>
              <ol className="space-y-3">
                {[
                  { n: "1", text: "Type your blood need in chat — any language" },
                  { n: "2", text: "AI parses your request automatically" },
                  { n: "3", text: "Summary card appears with details" },
                  { n: "4", text: "We match nearby donors instantly" },
                ].map((step) => (
                  <li key={step.n} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 bg-red-600 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                      {step.n}
                    </span>
                    <p className="text-xs text-gray-600 leading-relaxed">{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <RequestSummaryCard
            parsed={parsedData}
            visible={showCard}
            onFindDonors={handleFindDonors}
            loading={loading}
          />

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-3">Live in Karachi</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { num: stats.total_donors?.toLocaleString() || "—", label: "Donors" },
                { num: stats.hospitals_count?.toString() || "—", label: "Hospitals" },
                { num: (stats.match_rate ? stats.match_rate + "%" : "—") || "—", label: "Match Rate" },
              ].map((s) => (
                <div key={s.label} className="text-center bg-red-50 rounded-xl p-2.5">
                  <p className="font-bold text-red-700 text-sm">{s.num}</p>
                  <p className="text-[10px] text-red-500 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-red-600 rounded-2xl p-4 flex items-center gap-3">
            <span className="text-2xl flex-shrink-0">☎️</span>
            <div>
              <p className="text-white font-bold text-xs">Emergency Helpline</p>
              <p className="text-red-200 text-xs">0800-BLOOD (25663)</p>
              <p className="text-red-200 text-[10px]">Available 24/7</p>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: fade-in 0.35s ease forwards; }
      `}</style>
    </div>
  );
}
