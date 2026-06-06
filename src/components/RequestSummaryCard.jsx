import { UrgencyBadge } from "./UrgencyBadge";

export const RequestSummaryCard = ({ parsed, visible, onFindDonors, loading }) => {
  if (!visible || !parsed.blood) return null;
  const fields = [
    { icon: "🩸", label: "Blood Group", value: parsed.blood, accent: true },
    { icon: "🏥", label: "Hospital", value: parsed.hospital || "Not specified" },
    { icon: "📍", label: "Location", value: parsed.location || "Not specified" },
    { icon: "👥", label: "Donors Needed", value: `${parsed.donors} Donor${parsed.donors !== 1 ? "s" : ""}` },
  ];

  return (
    <div className="animate-fade-in">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-red-600 to-red-500 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-white text-lg">📋</span>
            <div>
              <p className="text-white font-semibold text-sm">Request Summary</p>
              <p className="text-red-200 text-xs">Parsed from conversation</p>
            </div>
          </div>
          <UrgencyBadge level={parsed.urgency} />
        </div>

        <div className="p-4 grid grid-cols-2 gap-3">
          {fields.map((f) => (
            <div
              key={f.label}
              className={`rounded-xl p-3 ${
                f.accent ? "bg-red-50 border border-red-100" : "bg-gray-50 border border-gray-100"
              }`}
            >
              <p className="text-xs text-gray-500 mb-0.5">{f.icon} {f.label}</p>
              <p className={`font-bold text-sm ${f.accent ? "text-red-700" : "text-gray-800"}`}>
                {f.value}
              </p>
            </div>
          ))}
        </div>

        <div className="px-4 pb-4 flex gap-2">
          <button
            onClick={onFindDonors}
            disabled={loading}
            className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Matching...
              </>
            ) : (
              "🔍 Find Donors"
            )}
          </button>
          <button className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold py-2.5 rounded-xl transition-colors">
            ✏️ Edit Request
          </button>
        </div>
      </div>
    </div>
  );
};
