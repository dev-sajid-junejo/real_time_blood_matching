import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Droplets, Users, Radio, CheckCircle2, Clock, XCircle,
  TrendingUp, MapPin, Activity, ChevronRight, RefreshCw,
  MessageSquare, Zap, Shield, Phone, Star,
  ArrowUpRight, Wifi, Heart, AlertCircle, Send, Navigation,
  Timer
} from "lucide-react";

import { StatCard } from "../components/StatCard";
import { ScoreBar } from "../components/ScoreBar";
import { WaveBadge } from "../components/WaveBadge";

const API_BASE = "/api";

const STATUS_CONFIG = {
  confirmed: { color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", dot: "bg-emerald-500", label: "Confirmed", icon: CheckCircle2 },
  contacted: { color: "text-sky-700", bg: "bg-sky-50", border: "border-sky-200", dot: "bg-sky-400 animate-pulse", label: "Contacted", icon: Phone },
  unavailable: { color: "text-slate-500", bg: "bg-slate-100", border: "border-slate-200", dot: "bg-slate-400", label: "Unavailable", icon: XCircle },
  pending: { color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200", dot: "bg-amber-400 animate-pulse", label: "Pending", icon: Clock },
};

function getProximityColor(km) {
  if (km === null || km === undefined) return "text-slate-400";
  if (km <= 3) return "text-emerald-600";
  if (km <= 7) return "text-amber-600";
  return "text-red-500";
}

export default function MatchingDashboard() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestId = searchParams.get("rid");

  const [request, setRequest] = useState(null);
  const [donors, setDonors] = useState([]);
  const [stats, setStats] = useState({ confirmed: 0, contacted: 0, unavailable: 0, pending: 0, total: 0, required: 3 });
  const [responses, setResponses] = useState([]);
  const [wave, setWave] = useState(1);
  const [activeTab, setActiveTab] = useState("all");
  const [isLive, setIsLive] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [replyText, setReplyText] = useState("");
  const [replyDonorId, setReplyDonorId] = useState(null);
  const timerRef = useRef(null);
  const autoWaveRef = useRef(null);
  const responsesEndRef = useRef(null);

  const loadData = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    try {
      const [reqRes, respRes] = await Promise.all([
        fetch(`${API_BASE}/requests/${requestId}/get`),
        fetch(`${API_BASE}/requests/${requestId}/responses`),
      ]);
      const reqData = await reqRes.json();
      const respData = await respRes.json();

      if (reqData.request) {
        setRequest(reqData.request);
        setDonors(reqData.request.matched_donors || []);
        setStats(reqData.stats);
        setWave(reqData.request.current_wave || 1);
        setTimeRemaining(reqData.time_remaining || 0);
      }
      if (respData.responses) setResponses(respData.responses);
    } catch (e) {
      console.error("Failed to load dashboard data", e);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    if (!requestId) return;
    loadData();
    const interval = setInterval(loadData, 10000);
    return () => clearInterval(interval);
  }, [requestId, loadData]);

  useEffect(() => {
    if (!isLive) return;
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [isLive]);

  // Countdown timer for auto wave escalation
  useEffect(() => {
    if (timeRemaining <= 0 || stats.confirmed >= stats.required) return;
    autoWaveRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          clearInterval(autoWaveRef.current);
          handleNextWave();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(autoWaveRef.current);
  }, [timeRemaining, stats.confirmed, stats.required]);

  useEffect(() => {
    responsesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [responses]);

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const fmtCountdown = (s) => `${Math.floor(s / 60)}m ${s % 60}s`;

  const confirmed = donors.filter(d => d.status === "confirmed" || (request?.confirmed_ids || []).includes(d.id)).length;
  const contacted = donors.filter(d => d.status === "contacted" && !(request?.confirmed_ids || []).includes(d.id)).length;
  const unavailable = donors.filter(d => d.status === "unavailable").length;
  const required = stats.required || 3;
  const progress = Math.min((confirmed / required) * 100, 100);

  const filtered = activeTab === "all"
    ? donors
    : donors.filter(d => {
        const isConfirmed = (request?.confirmed_ids || []).includes(d.id);
        const effectiveStatus = isConfirmed ? "confirmed" : d.status;
        return effectiveStatus === activeTab;
      });

  const handleConfirm = async (donorId) => {
    try {
      await fetch(`${API_BASE}/requests/${requestId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donor_id: donorId }),
      });
      await loadData();
    } catch (e) {
      console.error("Failed to confirm donor", e);
    }
  };

  const handleNextWave = async () => {
    try {
      const res = await fetch(`${API_BASE}/requests/${requestId}/next-wave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (data.wave) setWave(data.wave);
      await loadData();
    } catch (e) {
      console.error("Failed to advance wave", e);
    }
  };

  const handleDonorReply = async () => {
    if (!replyDonorId || !replyText.trim()) return;
    try {
      await fetch(`${API_BASE}/requests/${requestId}/donor-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donor_id: replyDonorId, message: replyText.trim() }),
      });
      setReplyText("");
      setReplyDonorId(null);
      await loadData();
    } catch (e) {
      console.error("Failed to send donor reply", e);
    }
  };

  const getEffectiveStatus = (d) => {
    if ((request?.confirmed_ids || []).includes(d.id)) return "confirmed";
    return d.status;
  };

  if (!requestId) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-500">No request ID provided. Go back and create a request first.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,700;0,9..40,900&display=swap" rel="stylesheet" />

      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-rose-600 rounded-xl flex items-center justify-center shadow-sm">
              <Droplets size={18} className="text-white" />
            </div>
            <div>
              <h1 className="font-black text-slate-900 text-sm leading-none">Matching Dashboard</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {request?.blood_group || "—"} · {request?.hospital || "—"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 bg-slate-100 rounded-full px-3 py-1.5">
              <Clock size={13} className="text-slate-500" />
              <span className="text-xs font-bold text-slate-700 tabular-nums">{fmt(elapsed)}</span>
            </div>
            <button
              onClick={() => setIsLive(l => !l)}
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all ${isLive ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600"}`}
            >
              <Wifi size={12} />
              {isLive ? "LIVE" : "PAUSED"}
            </button>
            <button onClick={loadData} className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center hover:bg-slate-200 transition-colors">
              <RefreshCw size={14} className="text-slate-600" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex items-center gap-3">
              <svg className="animate-spin h-6 w-6 text-rose-600" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <span className="text-slate-500 font-medium">Matching donors...</span>
            </div>
          </div>
        ) : (
          <>
            {/* Progress Banner with Auto-Wave Countdown */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center">
                    <Activity size={20} className="text-rose-600" />
                  </div>
                  <div>
                    <p className="font-black text-slate-900 text-base">Outreach Progress</p>
                    <p className="text-xs text-slate-500">Wave {wave} of 3 active · {donors.length} donors in pool</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {timeRemaining > 0 && wave < 3 && stats.confirmed < stats.required && (
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      <Timer size={12} />
                      Auto wave in {fmtCountdown(timeRemaining)}
                    </span>
                  )}
                  <AlertCircle size={14} className="text-amber-500" />
                  <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-full border border-amber-200">
                    {required - confirmed} more needed
                  </span>
                </div>
              </div>

              <div className="relative h-4 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-400 transition-all duration-700 relative"
                  style={{ width: `${progress}%` }}
                >
                  <div className="absolute inset-0 bg-white/20 animate-pulse rounded-full" />
                </div>
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-xs text-slate-500">{confirmed} confirmed</span>
                <span className="text-xs font-bold text-slate-700">{Math.round(progress)}% complete</span>
                <span className="text-xs text-slate-500">Goal: {required}</span>
              </div>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Heart} label="Required Donors" value={required} sub={`${request?.blood_group || ""} blood group`} accent />
              <StatCard icon={CheckCircle2} label="Confirmed Donors" value={confirmed} sub={`${required - confirmed} slots remaining`} pulse />
              <StatCard icon={Radio} label="Outreach Wave" value={`W${wave}`} sub={`${contacted} active contacts`} />
              <StatCard icon={Users} label="Total Reached" value={donors.length} sub={`${unavailable} unavailable`} />
            </div>

            {/* Main Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

              {/* Donor Table */}
              <div className="xl:col-span-3 bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-black text-slate-900 text-sm">Donor Pool</h2>
                    <p className="text-xs text-slate-400 mt-0.5">Sorted by composite score</p>
                  </div>
                  <div className="flex bg-slate-100 rounded-xl p-1 gap-1">
                    {["all", "confirmed", "contacted", "unavailable"].map(tab => {
                      const counts = { all: donors.length, confirmed, contacted, unavailable };
                      return (
                        <button key={tab}
                          onClick={() => setActiveTab(tab)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg capitalize transition-all ${activeTab === tab ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                        >
                          {tab === "all" ? `All (${counts.all})` : tab === "confirmed" ? `✓ ${counts.confirmed}` : tab === "contacted" ? `↗ ${counts.contacted}` : `✗ ${counts.unavailable}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50">
                        {["Donor", "Blood", "Area", "Dist.", "Match", "Status", ""].map(h => (
                          <th key={h} className="text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider px-4 py-3 first:pl-5 last:pr-5">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filtered.map((d) => {
                        const effectiveStatus = getEffectiveStatus(d);
                        const cfg = STATUS_CONFIG[effectiveStatus] || STATUS_CONFIG.pending;
                        const StatusIcon = cfg.icon;
                        const proxColor = getProximityColor(d.distance_km);
                        return (
                          <tr key={d.id} className="hover:bg-slate-50 transition-colors group">
                            <td className="px-4 py-3 pl-5">
                              <div>
                                <p className="text-sm font-bold text-slate-800 leading-tight">{d.name}</p>
                                <WaveBadge wave={d.wave || 1} />
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-sm font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg">{d.blood}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                <MapPin size={11} className="text-slate-400 flex-shrink-0" />
                                <span className="text-xs text-slate-600 truncate max-w-[80px]">{d.area}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {d.distance_km !== null && d.distance_km !== undefined ? (
                                <div className="flex items-center gap-1">
                                  <Navigation size={11} className={proxColor} />
                                  <span className={`text-xs font-semibold ${proxColor}`}>{d.distance_km} km</span>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-300">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <ScoreBar score={d.score} />
                            </td>
                            <td className="px-4 py-3">
                              <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                                {cfg.label}
                              </div>
                            </td>
                            <td className="px-4 py-3 pr-5">
                              {effectiveStatus === "contacted" && (
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => handleConfirm(d.id)}
                                    className="opacity-0 group-hover:opacity-100 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-lg transition-all"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    onClick={() => setReplyDonorId(d.id)}
                                    className="opacity-0 group-hover:opacity-100 text-[11px] font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2 py-1 rounded-lg transition-all"
                                  >
                                    Reply
                                  </button>
                                </div>
                              )}
                              {effectiveStatus === "confirmed" && (
                                <CheckCircle2 size={16} className="text-emerald-500 mx-auto" />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Response Panel + Donor Reply */}
              <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-black text-slate-900 text-sm flex items-center gap-2">
                      <MessageSquare size={15} className="text-rose-500" />
                      Donor Responses
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">{responses.length} replies received</p>
                  </div>
                  <div className="flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-50" style={{ maxHeight: 320 }}>
                  {responses.length === 0 && (
                    <div className="p-8 text-center text-slate-400 text-sm">No responses yet</div>
                  )}
                  {responses.map((r) => {
                    const cfg = STATUS_CONFIG[r.badge] ?? STATUS_CONFIG.pending;
                    return (
                      <div key={r.id} className="px-4 py-4 hover:bg-slate-50 transition-colors">
                        <div className="flex items-start">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-sm font-bold text-slate-800">{r.donor}</p>
                              <span className="text-[10px] text-slate-400">{r.time}</span>
                            </div>
                            <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-3 py-2 mb-2">
                              <p className="text-xs text-slate-700 leading-relaxed">{r.msg}</p>
                            </div>
                            <div className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
                              <Shield size={9} />
                              {r.eligibility}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={responsesEndRef} />
                </div>

                {/* Donor Reply Input */}
                <div className="border-t border-slate-100 p-3 bg-slate-50">
                  {replyDonorId ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-600">
                          Replying as donor #{replyDonorId}
                        </p>
                        <button
                          onClick={() => { setReplyDonorId(null); setReplyText(""); }}
                          className="text-[10px] text-slate-400 hover:text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={replyText}
                          onChange={e => setReplyText(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleDonorReply(); } }}
                          placeholder={'Type donor reply... e.g. "Haan aa sakta hoon" or "Sorry cant come"'}
                          className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-rose-300"
                        />
                        <button
                          onClick={handleDonorReply}
                          disabled={!replyText.trim()}
                          className="w-8 h-8 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 rounded-lg flex items-center justify-center transition-colors flex-shrink-0"
                        >
                          <Send size={12} className="text-white" />
                        </button>
                      </div>
                      <div className="flex gap-1.5 overflow-x-auto">
                        {[
                          { label: "✅ Bilkul aa sakta", val: "Haan bilkul, main aa sakta hoon" },
                          { label: "❌ Sorry nahi aa", val: "Sorry bhai, nahi aa sakta" },
                          { label: "🩸 Kal subah", val: "Kal subah aa sakta hoon" },
                          { label: "⏳ Check kar ke", val: "Let me check, 10 min mein bataonga" },
                        ].map(s => (
                          <button
                            key={s.label}
                            onClick={() => setReplyText(s.val)}
                            className="text-[10px] whitespace-nowrap bg-white border border-slate-200 rounded-full px-2 py-1 hover:bg-slate-100 transition-colors text-slate-600"
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 text-center py-1">
                      Hover a contacted donor and click <strong>Reply</strong> to simulate their response
                    </p>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="border-t border-slate-100 p-4 grid grid-cols-2 gap-2">
                  <button
                    onClick={handleNextWave}
                    disabled={wave >= 3 || stats.confirmed >= stats.required}
                    className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white rounded-xl transition-colors"
                  >
                    <Zap size={13} />
                    Next Wave
                  </button>
                  <button
                    onClick={() => navigate(`/final-summary?rid=${requestId}`)}
                    className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                  >
                    <Star size={13} />
                    View Summary
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Strip */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex flex-wrap gap-6">
                {[
                  { icon: TrendingUp, label: "Avg Match Score", val: donors.length ? `${Math.round(donors.reduce((a,d)=>a+d.score,0)/donors.length)}%` : "—", color: "text-emerald-600" },
                  { icon: ArrowUpRight, label: "Response Rate", val: donors.length ? `${Math.round((confirmed + contacted + unavailable) / donors.length * 100)}%` : "—", color: "text-sky-600" },
                  { icon: Clock, label: "Avg Response", val: "8 min", color: "text-amber-600" },
                  { icon: MapPin, label: "Coverage", val: `${new Set(donors.map(d => d.area)).size} areas`, color: "text-violet-600" },
                ].map(({ icon: Icon, label, val, color }) => (
                  <div key={label} className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center">
                      <Icon size={14} className={color} />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 leading-none">{label}</p>
                      <p className={`text-sm font-black ${color} leading-tight`}>{val}</p>
                    </div>
                  </div>
                ))}
              </div>
              <button
                onClick={() => navigate(`/final-summary?rid=${requestId}`)}
                className="flex items-center gap-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 rounded-xl transition-colors"
              >
                Generate Report <ChevronRight size={13} />
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
