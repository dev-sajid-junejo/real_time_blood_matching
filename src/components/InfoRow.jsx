export const InfoRow = ({ icon: Icon, label, value, accent }) => (
  <div className="flex items-start gap-3 py-3 border-b border-slate-100 last:border-0">
    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${accent ? "bg-rose-50" : "bg-slate-100"}`}>
      <Icon size={15} className={accent ? "text-rose-600" : "text-slate-500"} />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-xs text-slate-400 font-medium">{label}</p>
      <p className="text-sm font-bold text-slate-800 mt-0.5 leading-tight">{value}</p>
    </div>
  </div>
);