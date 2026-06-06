import { ChevronRight } from "lucide-react";

export const ActionBtn = ({ icon: Icon, label, sub, onClick, primary }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-3 px-5 py-4 rounded-2xl border font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] text-left w-full ${
      primary
        ? "bg-rose-600 border-rose-500 text-white hover:bg-rose-700 shadow-md shadow-rose-200"
        : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
    }`}
  >
    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${primary ? "bg-white/20" : "bg-slate-100"}`}>
      <Icon size={17} className={primary ? "text-white" : "text-slate-600"} />
    </div>
    <div>
      <p className={`text-sm font-bold leading-tight ${primary ? "text-white" : "text-slate-800"}`}>{label}</p>
      {sub && <p className={`text-xs mt-0.5 ${primary ? "text-rose-200" : "text-slate-400"}`}>{sub}</p>}
    </div>
    <ChevronRight size={15} className={`ml-auto flex-shrink-0 ${primary ? "text-rose-300" : "text-slate-300"}`} />
  </button>
);