export const WaveBadge = ({ wave }) => {
  const colors = ["bg-violet-100 text-violet-700", "bg-sky-100 text-sky-700", "bg-amber-100 text-amber-700"];
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${colors[(wave - 1) % 3]}`}>
      W{wave}
    </span>
  );
};