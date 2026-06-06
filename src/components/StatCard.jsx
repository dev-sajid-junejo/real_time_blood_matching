export const StatCard = ({ icon: Icon, label, value, sub, accent, pulse }) => (
  <div className={`relative overflow-hidden rounded-2xl p-5 border ${accent ? "bg-rose-600 border-rose-500 text-white" : "bg-white border-slate-200"}`}>
    {accent && <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-white/10" />}
    <div className="flex items-start justify-between mb-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent ? "bg-white/20" : "bg-rose-50"}`}>
        <Icon size={20} className={accent ? "text-white" : "text-rose-600"} />
      </div>
      {pulse && <span className="flex h-2.5 w-2.5 mt-1"><span className="animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 opacity-75"/><span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"/></span>}
    </div>
    <div>
      <p className={`text-3xl font-black tracking-tight ${accent ? "text-white" : "text-slate-900"}`}>{value}</p>
      <p className={`text-sm font-semibold mt-0.5 ${accent ? "text-rose-200" : "text-slate-600"}`}>{label}</p>
      {sub && <p className={`text-xs mt-1 ${accent ? "text-rose-300" : "text-slate-400"}`}>{sub}</p>}
    </div>
  </div>
);