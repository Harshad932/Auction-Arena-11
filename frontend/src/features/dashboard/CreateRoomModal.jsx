import { useEffect, useRef, useState } from 'react';
import { ARENA_COLOR_LIST } from '../rooms/arenaLobbyData';

const SHORT_COLOUR_LABELS = {
  blue: 'Blue',
  gold: 'Gold',
  crimson: 'Red',
  emerald: 'Emerald',
  purple: 'Purple',
  orange: 'Orange',
  magenta: 'Magenta',
  cyan: 'Cyan',
  lime: 'Lime',
  silver: 'Silver',
};

const LIGHT_CHECK_KEYS = new Set(['crimson', 'purple', 'magenta']);

function hexToRgba(hex, alpha) {
  const normalized = hex.replace('#', '');
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function generateAbbreviation(name) {
  const words = name
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  return words[0].slice(0, 3).toUpperCase();
}

export default function CreateRoomModal({ isOpen, onClose, onCreateRoom }) {
  const roomNameRef = useRef(null);
  const [roomName, setRoomName] = useState('');
  const [franchiseName, setFranchiseName] = useState('');
  const [abbreviation, setAbbreviation] = useState('');
  const [abbrManuallyEdited, setAbbrManuallyEdited] = useState(false);
  const [selectedColour, setSelectedColour] = useState(ARENA_COLOR_LIST[0]);
  const [feedback, setFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setRoomName('');
      setFranchiseName('');
      setAbbreviation('');
      setAbbrManuallyEdited(false);
      setSelectedColour(ARENA_COLOR_LIST[0]);
      setFeedback('');
      setIsSubmitting(false);
      return undefined;
    }
    setFeedback('');
    const focusTimer = window.setTimeout(() => roomNameRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleFranchiseNameChange = (value) => {
    setFranchiseName(value);
    if (!abbrManuallyEdited) {
      setAbbreviation(generateAbbreviation(value));
    }
  };

  const handleAbbreviationChange = (value) => {
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    setAbbreviation(cleaned);
    setAbbrManuallyEdited(cleaned.length > 0);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const cleanRoomName = roomName.trim();
    const cleanFranchiseName = franchiseName.trim();
    const cleanAbbr = abbreviation.trim().toUpperCase();

    if (!cleanRoomName) {
      setFeedback('Please enter a room name.');
      roomNameRef.current?.focus();
      return;
    }
    if (!cleanFranchiseName) {
      setFeedback('Please enter your franchise name.');
      return;
    }
    if (cleanAbbr.length < 2 || cleanAbbr.length > 4) {
      setFeedback('Abbreviation must be 2 to 4 letters or numbers.');
      return;
    }
    if (!selectedColour?.hex) {
      setFeedback('Please choose a team colour for your franchise.');
      return;
    }

    setFeedback('');
    setIsSubmitting(true);
    try {
      await onCreateRoom({
        roomName: cleanRoomName,
        franchiseName: cleanFranchiseName,
        abbreviation: cleanAbbr,
        teamColour: selectedColour.hex,
      });
    } catch (err) {
      setFeedback(
        err?.data?.error?.details?.[0]?.message ||
          err?.data?.message ||
          'Unable to create room right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewHex = selectedColour.hex;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-room-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-scrim/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-lg bg-surface-container-low border border-primary/50 shadow-2xl">
        <div className="sticky top-0 z-10 px-gutter-lg py-4 border-b border-outline-variant/50 flex items-center justify-between bg-surface-container/95 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
              gavel
            </span>
            <h2 id="create-room-title" className="font-headline text-title-lg text-on-surface">
              Create Auction Room
            </h2>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close Create Room modal"
            className="w-8 h-8 rounded-DEFAULT bg-surface-container-high border border-outline-variant text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-gutter-lg space-y-4">
          <div>
            <label htmlFor="room-name-input" className="block font-body text-label-lg text-on-surface mb-1.5">
              Room Name
            </label>
            <input
              ref={roomNameRef}
              id="room-name-input"
              type="text"
              required
              maxLength={60}
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="e.g. Friday Night Premier League"
              className="arena-input w-full px-4 py-2.5 rounded-DEFAULT border font-body text-body-md"
            />
          </div>

          <div className="pt-3 border-t border-outline-variant/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">
                Your Host Franchise
              </span>
              <span className="font-body text-label-sm text-outline">Locked when room launches</span>
            </div>

            <div
              className="rounded-DEFAULT border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all duration-state-change"
              style={{
                borderColor: hexToRgba(previewHex, 0.58),
                background: `linear-gradient(135deg, ${hexToRgba(previewHex, 0.16)}, rgba(15, 23, 42, 0.74))`,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-sm font-headline text-title-md inline-flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: hexToRgba(previewHex, 0.22),
                    borderColor: hexToRgba(previewHex, 0.78),
                    color: '#F8FAFC',
                  }}
                >
                  {abbreviation || 'XI'}
                </span>
                <div className="min-w-0">
                  <p className="font-body text-label-lg text-on-surface truncate">
                    {franchiseName.trim() || 'Your Franchise Name'}
                  </p>
                  <p className="inline-flex items-center gap-1.5 font-mono text-label-sm text-on-surface-variant">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: previewHex }}
                    />
                    <span>{selectedColour.name}</span>
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-sm bg-surface-container-lowest/80 border border-secondary/50 font-mono text-label-sm text-secondary shrink-0">
                HOST
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="franchise-name-input"
                  className="block font-body text-label-md text-on-surface mb-1"
                >
                  Franchise Name
                </label>
                <input
                  id="franchise-name-input"
                  type="text"
                  required
                  maxLength={40}
                  value={franchiseName}
                  onChange={(e) => handleFranchiseNameChange(e.target.value)}
                  placeholder="e.g. Mumbai Blasters"
                  className="arena-input w-full px-3.5 py-2.5 rounded-DEFAULT border font-body text-body-md"
                />
              </div>
              <div>
                <label
                  htmlFor="franchise-abbr-input"
                  className="block font-body text-label-md text-on-surface mb-1"
                >
                  Abbreviation
                </label>
                <input
                  id="franchise-abbr-input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={4}
                  value={abbreviation}
                  onChange={(e) => handleAbbreviationChange(e.target.value)}
                  placeholder="MB"
                  className="arena-input w-full px-3.5 py-2.5 rounded-DEFAULT border font-mono text-body-md uppercase tracking-wider text-center"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-body text-label-md text-on-surface">Team Colour</span>
                <span className="font-mono text-label-sm text-outline">10 unique colours</span>
              </div>
              <div
                role="radiogroup"
                aria-label="Choose your franchise colour"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                {ARENA_COLOR_LIST.map((colour) => {
                  const isSelected = selectedColour.hex === colour.hex;
                  const checkClass = LIGHT_CHECK_KEYS.has(colour.key)
                    ? 'text-white'
                    : 'text-slate-950';
                  return (
                    <button
                      key={colour.key}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedColour(colour)}
                      className={`flex flex-col items-center gap-1 px-2 py-2 rounded-DEFAULT border transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        isSelected
                          ? 'text-on-surface bg-surface-container/70'
                          : 'border-outline-variant/60 bg-surface-container/50 hover:bg-surface-container-high text-on-surface-variant'
                      }`}
                      style={
                        isSelected
                          ? {
                              borderColor: colour.hex,
                              boxShadow: `0 0 0 1px ${colour.hex}, 0 0 14px ${hexToRgba(colour.hex, 0.35)}`,
                            }
                          : undefined
                      }
                    >
                      <span
                        className="w-6 h-6 rounded-full border border-white/25 inline-flex items-center justify-center"
                        style={{ backgroundColor: colour.hex }}
                      >
                        {isSelected ? (
                          <span
                            className={`material-symbols-outlined text-label-md font-bold ${checkClass}`}
                            aria-hidden="true"
                          >
                            check
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={`font-body text-[11px] leading-tight text-center ${
                          isSelected ? 'text-on-surface' : 'text-on-surface-variant'
                        }`}
                      >
                        {SHORT_COLOUR_LABELS[colour.key] || colour.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-DEFAULT bg-surface-container-lowest/80 border border-outline-variant/50 px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="font-body text-label-md text-on-surface-variant">Arena Rules</span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">
              2–10 Owners · ₹120 Cr · 15–20 Squad
            </span>
          </div>

          {feedback ? (
            <p className="font-body text-label-md text-error" role="alert">
              {feedback}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-gaming btn-gaming-primary w-full py-3 px-gutter-lg rounded-DEFAULT text-on-primary-container font-body text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-title-md relative z-10" aria-hidden="true">
              rocket_launch
            </span>
            <span className="relative z-10">
              {isSubmitting ? 'Launching Room...' : 'Launch Private Room'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
