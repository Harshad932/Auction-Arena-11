import { Link } from 'react-router-dom';

function LobbyStatusState({
  icon = 'hourglass_top',
  badge = 'LOBBY STATUS',
  title,
  message,
  tone = 'primary',
}) {
  const accentClasses =
    tone === 'error'
      ? 'border-[#EF4444]/40 text-[#FCA5A5] bg-[#EF4444]/10'
      : 'border-[#38BDF8]/40 text-[#7DD3FC] bg-[#38BDF8]/12';

  return (
    <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-4">
      <div className="broadcast-card w-full max-w-md p-8 text-center space-y-4">
        <div
          className={`w-14 h-14 mx-auto rounded-full border inline-flex items-center justify-center ${accentClasses}`}
        >
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            {icon}
          </span>
        </div>
        <span className="inline-block text-[12px] font-semibold text-[#94A3B8] uppercase tracking-widest">
          {badge}
        </span>
        <h1 className="font-headline text-[24px] text-[#F8FAFC]">{title}</h1>
        <p className="text-[15px] text-[#CBD5E1]">{message}</p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E293B] border border-slate-600/60 hover:border-[#38BDF8]/50 text-[#F8FAFC] text-[14px] font-semibold transition-colors mt-2"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

export default LobbyStatusState;
