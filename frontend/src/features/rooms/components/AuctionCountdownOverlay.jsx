function AuctionCountdownOverlay({ seconds }) {
  if (seconds === null || seconds === undefined) return null;

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={`Auction starting in ${seconds} seconds`}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#050912]/88 backdrop-blur-md"
    >
      <div className="text-center space-y-4">
        <span className="inline-block font-mono text-[13px] text-[#00D4FF] uppercase tracking-[0.28em]">
          AUCTION STARTING IN
        </span>
        <div
          key={seconds}
          className="font-headline text-[128px] leading-none text-[#00E676] drop-shadow-[0_0_40px_rgba(0,230,118,0.65)] tabular-nums"
        >
          {Math.max(1, seconds)}
        </div>
        <p className="font-body text-[15px] text-[#CBD5E1]">
          All franchises locked in — entering live arena...
        </p>
      </div>
    </div>
  );
}

export default AuctionCountdownOverlay;
