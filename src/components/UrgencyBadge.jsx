export const UrgencyBadge = ({ level }) => {
  const styles =
    level === "Critical"
      ? "bg-red-100 text-red-700 border-red-200"
      : "bg-amber-100 text-amber-700 border-amber-200";
  const dot = level === "Critical" ? "bg-red-500 animate-pulse" : "bg-amber-500";
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {level}
    </span>
  );
};