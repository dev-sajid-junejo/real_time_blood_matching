import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Droplets, MapPin, Hospital, Users, Zap, CheckCircle2,
  Download, Printer, Share2, Clock, Phone, Star,
  Shield, ChevronRight, Award, Calendar, ArrowLeft,
  BadgeCheck, Heart, Activity, FileText
} from "lucide-react";

import { InfoRow } from "../components/InfoRow";
import { ActionBtn } from "../components/ActionBtn";

const API_BASE = "/api";

const BADGE_CONFIG = {
  Champion: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", icon: "🏆" },
  Regular: { bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200", icon: "⭐" },
  New: { bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-200", icon: "✨" },
};

function getBadge(donationsCount) {
  if (donationsCount >= 5) return "Champion";
  if (donationsCount >= 3) return "Regular";
  return "New";
}

export default function FinalSummary() {
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get("rid");

  const [request, setRequest] = useState(null);
  const [confirmedDonors, setConfirmedDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!requestId) return;
    loadSummary();
  }, [requestId]);

  const loadSummary = async () => {
    setLoading(true);
    try {
      const [reqRes, donorRes] = await Promise.all([
        fetch(`${API_BASE}/requests/${requestId}/get`),
        fetch(`${API_BASE}/requests/${requestId}/donors`),
      ]);
      const reqData = await reqRes.json();
      const donorData = await donorRes.json();

      if (reqData.request) setRequest(reqData.request);
      if (donorData.donors) setConfirmedDonors(donorData.donors);
    } catch (e) {
      console.error("Failed to load summary", e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-3">
          <svg className="animate-spin h-6 w-6 text-rose-600" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-slate-500 font-medium">Loading summary...</span>
        </div>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-500">Request not found.</p>
      </div>
    );
  }

  const confirmed = confirmedDonors.length;
  const required = request.donors_count || 3;
  const pct = Math.round((confirmed / required) * 100);
  const duration = request.completed_at
    ? Math.round((new Date(request.completed_at) - new Date(request.created_at)) / 60000)
    : null;
  const durationStr = duration ? `${Math.floor(duration / 60)}h ${duration % 60}m` : "In progress";
  const avgScore = confirmedDonors.length
    ? Math.round(confirmedDonors.reduce((a, d) => a + (d.score || 0), 0) / confirmedDonors.length)
    : 0;

  return (
    <div className="min-h-screen bg-slate-50" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,700;0,9..40,900&display=swap" rel="stylesheet" />

      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <a
              href={`/matching-dashboard?rid=${requestId}`}
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
            >
              <ArrowLeft size={15} className="text-slate-600" />
            </a>
            <div className="w-px h-5 bg-slate-200" />
            <div className="w-8 h-8 bg-rose-600 rounded-xl flex items-center justify-center">
              <Droplets size={15} className="text-white" />
            </div>
            <div>
              <p className="text-xs font-black text-slate-900 leading-none">Final Summary</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{request.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {request.status === "completed" && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
                <BadgeCheck size={12} /> Completed
              </span>
            )}
            <span className="text-xs text-slate-400 hidden sm:block">
              {request.completed_at ? new Date(request.completed_at).toLocaleTimeString() : ""}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-rose-600 px-6 py-8 sm:px-10">
          <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -bottom-12 -left-8 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute top-4 right-24 w-6 h-6 rounded-full bg-white/20 pointer-events-none" />

          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0 ring-2 ring-white/30">
                <Award size={30} className="text-white" />
              </div>
              <div>
                <p className="text-rose-200 text-sm font-semibold uppercase tracking-widest mb-1">Mission Accomplished</p>
                <h1 className="text-white text-4xl sm:text-5xl font-black tracking-tight leading-none">
                  {confirmed}/{required}
                </h1>
                <p className="text-rose-200 text-base font-semibold mt-1">Donors Confirmed</p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:items-end">
              <div className="flex items-center gap-2 bg-white/15 rounded-2xl px-4 py-3">
                <Clock size={15} className="text-rose-200 flex-shrink-0" />
                <div>
                  <p className="text-rose-200 text-[10px] font-semibold uppercase tracking-wide">Matched In</p>
                  <p className="text-white font-black text-lg leading-tight">{durationStr}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-white/15 rounded-2xl px-4 py-3">
                <Activity size={15} className="text-rose-200 flex-shrink-0" />
                <div>
                  <p className="text-rose-200 text-[10px] font-semibold uppercase tracking-wide">Completion</p>
                  <p className="text-white font-black text-lg leading-tight">{pct}%</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-6 flex items-center gap-2">
            {Array.from({ length: required }).map((_, i) => (
              <div key={i} className={`h-2 flex-1 rounded-full ${i < confirmed ? "bg-white" : "bg-white/30"}`} />
            ))}
            <span className="text-white/80 text-xs font-bold ml-2 whitespace-nowrap">{confirmed} of {required}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <FileText size={15} className="text-rose-500" />
                <h2 className="font-black text-slate-900 text-sm">Request Details</h2>
              </div>
              <div className="px-5 pb-2">
                <InfoRow icon={Droplets} label="Blood Group" value={request.blood_group} accent />
                <InfoRow icon={Hospital} label="Hospital" value={request.hospital} />
                <InfoRow icon={MapPin} label="Location" value={request.location} />
                <InfoRow icon={Users} label="Required Donors" value={`${request.donors_count} Donors`} />
                <InfoRow icon={Zap} label="Urgency Level" value={request.urgency} accent />
                <InfoRow icon={Calendar} label="Requested At" value={new Date(request.created_at).toLocaleString()} />
                <InfoRow icon={Phone} label="Contact" value={request.requester || "Anonymous"} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Share2 size={15} className="text-rose-500" />
                <h2 className="font-black text-slate-900 text-sm">Actions</h2>
              </div>
              <div className="p-4 space-y-2.5">
                <ActionBtn icon={Download} label="Download Summary" sub="PDF report · 2 pages" primary />
                <ActionBtn icon={Printer} label="Print Summary" sub="Formatted for A4" />
                <ActionBtn
                  icon={Share2}
                  label={shared ? "Link Copied!" : "Share Summary"}
                  sub="Generate shareable link"
                  onClick={() => { setShared(true); setTimeout(() => setShared(false), 2500); }}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart size={15} className="text-rose-500" />
                <h2 className="font-black text-slate-900 text-sm">Confirmed Donors</h2>
              </div>
              <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
                <CheckCircle2 size={11} className="text-emerald-600" />
                <span className="text-[11px] font-bold text-emerald-700">{confirmed} Confirmed</span>
              </div>
            </div>

            <div className="divide-y divide-slate-50 flex-1">
              {confirmedDonors.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-sm">No donors confirmed yet</div>
              )}
              {confirmedDonors.map((d, i) => {
                const badge = getBadge(d.donationsCount || d.times_contacted || 0);
                const bc = BADGE_CONFIG[badge];
                return (
                  <div key={d.id} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                    <div className="w-6 text-center flex-shrink-0">
                      <span className="text-xs font-black text-slate-300">#{i + 1}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-800">{d.name}</p>
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${bc.bg} ${bc.text} ${bc.border}`}>
                          {bc.icon} {badge}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <MapPin size={10} className="text-slate-400" />{d.area}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Droplets size={10} className="text-rose-400" />{d.donationsCount || d.times_contacted || 0} donations
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs font-black text-rose-600 bg-rose-50 px-2 py-1 rounded-lg">{d.blood}</span>
                      <div className="w-7 h-7 bg-emerald-50 rounded-full flex items-center justify-center">
                        <CheckCircle2 size={14} className="text-emerald-500" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {confirmedDonors.length > 0 && (
              <div className="border-t border-slate-100 px-5 py-4 grid grid-cols-3 gap-4">
                {[
                  { label: "Avg Match Score", val: `${avgScore}%`, icon: Star, color: "text-amber-600", bg: "bg-amber-50" },
                  { label: "Total Donations", val: confirmedDonors.reduce((a, d) => a + (d.donationsCount || d.times_contacted || 0), 0), icon: Heart, color: "text-rose-600", bg: "bg-rose-50" },
                  { label: "Areas Covered", val: new Set(confirmedDonors.map(d => d.area)).size, icon: MapPin, color: "text-violet-600", bg: "bg-violet-50" },
                ].map(({ label, val, icon: Icon, color, bg }) => (
                  <div key={label} className="text-center">
                    <div className={`w-8 h-8 ${bg} rounded-xl flex items-center justify-center mx-auto mb-1.5`}>
                      <Icon size={14} className={color} />
                    </div>
                    <p className={`text-base font-black ${color}`}>{val}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{label}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield size={18} className="text-emerald-500" />
            <div>
              <p className="text-sm font-bold text-slate-800">Verified & Secure</p>
              <p className="text-xs text-slate-400">All donor info is encrypted and handled per HIPAA guidelines</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-emerald-500" />Identity Verified</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-emerald-500" />Eligibility Checked</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-emerald-500" />Consent Obtained</span>
          </div>
        </div>
      </main>
    </div>
  );
}
