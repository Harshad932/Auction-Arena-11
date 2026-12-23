import { useState } from 'react';
import {
  TEAM_COLOURS,
  generateAbbreviation,
  getClaimedColoursMap,
  getFranchiseCardStyle,
  hexToRgba,
} from '../roomConstants';

/**
 * Participant-only Franchise Setup & Ready Station.
 * Only rendered for admitted non-host participants once backend provides room role data.
 */
function ParticipantFranchiseSetup({
  participant,
  participants = [],
  apiUnavailable = false,
  onSaveFranchiseAndReady,
}) {
  const claimedColours = getClaimedColoursMap(participants, participant?.userId);
  const existingFranchise = participant?.franchise || null;
  const firstAvailableColour =
    TEAM_COLOURS.find((c) => !claimedColours.has(c.hex.toUpperCase()))?.hex || TEAM_COLOURS[0].hex;

  const [teamName, setTeamName] = useState(existingFranchise?.teamName || '');
  const [abbreviation, setAbbreviation] = useState(existingFranchise?.abbreviation || '');
  const [abbrEdited, setAbbrEdited] = useState(Boolean(existingFranchise?.abbreviation));
  const [selectedColour, setSelectedColour] = useState(
    existingFranchise?.teamColour || firstAvailableColour
  );
  const [feedback, setFeedback] = useState(null);

  const activeColourMeta =
    TEAM_COLOURS.find((c) => c.hex.toUpperCase() === selectedColour.toUpperCase()) || TEAM_COLOURS[0];
  const previewStyle = getFranchiseCardStyle(activeColourMeta.hex);

  const handleNameChange = (event) => {
    const value = event.target.value;
    setTeamName(value);
    if (!abbrEdited) {
      setAbbreviation(generateAbbreviation(value));
    }
  };

  const handleAbbrChange = (event) => {
    const cleaned = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    setAbbreviation(cleaned);
    setAbbrEdited(cleaned.length > 0);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedName = teamName.trim();
    const trimmedAbbr = abbreviation.trim().toUpperCase();

    if (!trimmedName) {
      setFeedback({ isError: true, text: 'Please enter your franchise name.' });
      return;
    }
    if (trimmedAbbr.length < 2 || trimmedAbbr.length > 4) {
      setFeedback({ isError: true, text: 'Abbreviation must be 2 to 4 letters or numbers.' });
      return;
    }
    if (claimedColours.has(activeColourMeta.hex.toUpperCase())) {
      setFeedback({ isError: true, text: 'That colour is already taken. Choose another available colour.' });
      return;
    }

    if (apiUnavailable || !onSaveFranchiseAndReady) {
      setFeedback({
        isError: false,
        text: 'Franchise & colour locking requires backend room APIs, which are not connected yet.',
      });
      return;
    }

    onSaveFranchiseAndReady({
      teamName: trimmedName,
      abbreviation: trimmedAbbr,
      teamColour: activeColourMeta.hex,
    });
  };

  return (
    <aside
      aria-label="Your franchise setup"
      className="broadcast-card p-5 sm:p-6 space-y-5 h-fit lg:sticky lg:top-[88px]"
    >
      <div className="space-y-1">
        <h2 className="font-headline text-[20px] text-[#F8FAFC]">Your Franchise</h2>
        <p className="text-[13px] text-[#94A3B8]">
          Pick a name, abbreviation, and available colour anytime before the auction starts. Colours are claimed first come, first served.
        </p>
      </div>

      {/* Subtle Live Preview */}
      <div
        style={previewStyle}
        className="rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-all"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-11 h-11 rounded-lg font-headline text-[17px] inline-flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: hexToRgba(activeColourMeta.hex, 0.2),
              borderColor: hexToRgba(activeColourMeta.hex, 0.65),
              color: '#F8FAFC',
            }}
          >
            {abbreviation || 'XI'}
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-[#F8FAFC] truncate">
              {teamName.trim() || 'Your Franchise Name'}
            </p>
            <p className="inline-flex items-center gap-1.5 text-[13px] text-[#CBD5E1]">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: activeColourMeta.hex }}
                aria-hidden="true"
              />
              {activeColourMeta.name}
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-slate-700/80 border border-slate-500/50 text-[11px] font-semibold text-[#F8FAFC] shrink-0">
          YOU
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="participant-team-name" className="block text-[13px] font-medium text-[#CBD5E1] mb-1.5">
              Franchise Name
            </label>
            <input
              id="participant-team-name"
              type="text"
              maxLength={40}
              value={teamName}
              onChange={handleNameChange}
              placeholder="e.g. Royal Strikers"
              className="arena-input w-full px-3.5 py-2.5 rounded-lg border text-[14px]"
            />
          </div>
          <div>
            <label htmlFor="participant-team-abbr" className="block text-[13px] font-medium text-[#CBD5E1] mb-1.5">
              Abbreviation
            </label>
            <input
              id="participant-team-abbr"
              type="text"
              maxLength={4}
              value={abbreviation}
              onChange={handleAbbrChange}
              placeholder="RS"
              className="arena-input w-full px-3.5 py-2.5 rounded-lg border font-mono text-[14px] uppercase tracking-wider text-center"
            />
          </div>
        </div>

        {/* 10 High-Separation Colours */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[13px] font-medium text-[#CBD5E1]">Team Colour</span>
            <span className="text-[12px] text-[#94A3B8]">
              {TEAM_COLOURS.length - claimedColours.size} available
            </span>
          </div>
          <div role="radiogroup" aria-label="Select available team colour" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {TEAM_COLOURS.map((colour) => {
              const takenBy = claimedColours.get(colour.hex.toUpperCase());
              const isSelected = !takenBy && selectedColour.toUpperCase() === colour.hex.toUpperCase();

              return (
                <button
                  key={colour.hex}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={Boolean(takenBy)}
                  onClick={() => {
                    if (!takenBy) setSelectedColour(colour.hex);
                  }}
                  title={takenBy ? `Taken by ${takenBy.teamName} (${takenBy.abbreviation})` : colour.name}
                  className={`flex flex-col items-center gap-1 px-2 py-2 rounded-lg border transition-all ${
                    takenBy
                      ? 'opacity-45 cursor-not-allowed bg-[#0E1628] border-slate-700/50 text-slate-500'
                      : isSelected
                        ? 'bg-[#182235] text-[#F8FAFC]'
                        : 'bg-[#0E1628] border-slate-700/60 text-[#CBD5E1] hover:border-slate-500'
                  }`}
                  style={
                    isSelected
                      ? {
                          borderColor: colour.hex,
                          boxShadow: `0 0 0 1px ${colour.hex}`,
                        }
                      : undefined
                  }
                >
                  <span
                    className="w-6 h-6 rounded-full border border-white/25 inline-flex items-center justify-center"
                    style={{ backgroundColor: colour.hex }}
                  >
                    {takenBy && (
                      <span
                        className={`material-symbols-outlined text-[13px] ${
                          colour.checkDark ? 'text-slate-950' : 'text-white'
                        }`}
                        aria-hidden="true"
                      >
                        lock
                      </span>
                    )}
                    {isSelected && (
                      <span
                        className={`material-symbols-outlined text-[14px] ${
                          colour.checkDark ? 'text-slate-950' : 'text-white'
                        }`}
                        aria-hidden="true"
                      >
                        check
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-medium leading-tight text-center">
                    {takenBy ? `Taken · ${takenBy.abbreviation}` : colour.shortName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {feedback && (
          <p className={`text-[13px] ${feedback.isError ? 'text-[#FCA5A5]' : 'text-[#7DD3FC]'}`}>
            {feedback.text}
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3 px-5 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#082F49] text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {participant?.isReady ? 'check_circle' : 'lock'}
          </span>
          <span>
            {participant?.isReady ? 'Marked Ready' : 'Lock Franchise & Ready Up'}
          </span>
        </button>
      </form>
    </aside>
  );
}

export default ParticipantFranchiseSetup;
