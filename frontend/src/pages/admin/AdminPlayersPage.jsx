import { useState } from 'react';
import {
  useCreateAdminPlayerMutation,
  useGetAdminPlayersQuery,
  useImportAdminPlayersMutation,
  useToggleAdminPlayerActiveMutation,
  useUpdateAdminPlayerMutation,
  useUploadAdminPlayerPhotoMutation,
} from '../../features/admin/adminApi';

const CATEGORIES = [
  'MARQUEE',
  'BATTERS',
  'ALL_ROUNDERS',
  'WICKETKEEPERS',
  'FAST_BOWLERS',
  'SPINNERS',
];

const ROLES = [
  'BATTER',
  'ALL_ROUNDER',
  'WICKETKEEPER',
  'FAST_BOWLER',
  'SPINNER',
];

const EMPTY_FORM = {
  fullName: '',
  nationality: 'India',
  dateOfBirth: '1998-01-01',
  primaryRole: 'BATTER',
  secondaryRole: '',
  battingStyle: 'RIGHT_HAND',
  bowlingStyle: '',
  category: 'BATTERS',
  basePriceCrores: '1.00',
  emerging: false,
  uncapped: false,
  isFixed: false,
  isActive: true,
  photographKey: '',
};

function parseCsvText(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const parseLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = parseLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = parseLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

export default function AdminPlayersPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [primaryRole, setPrimaryRole] = useState('');
  const [nationality, setNationality] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('');
  const [isFixedFilter, setIsFixedFilter] = useState('');
  const [page, setPage] = useState(1);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [importResult, setImportResult] = useState(null);
  const [importError, setImportError] = useState('');

  const { data, isLoading, isFetching, refetch } = useGetAdminPlayersQuery({
    search,
    category,
    primaryRole,
    nationality,
    isActive: isActiveFilter,
    isFixed: isFixedFilter,
    page,
    limit: 25,
  });

  const [createPlayer, { isLoading: isCreating }] = useCreateAdminPlayerMutation();
  const [updatePlayer, { isLoading: isUpdating }] = useUpdateAdminPlayerMutation();
  const [toggleActive] = useToggleAdminPlayerActiveMutation();
  const [uploadPhoto] = useUploadAdminPlayerPhotoMutation();
  const [importPlayers, { isLoading: isImporting }] = useImportAdminPlayersMutation();

  const openAddModal = () => {
    setEditingPlayer(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (player) => {
    setEditingPlayer(player);
    setForm({
      fullName: player.fullName || '',
      nationality: player.nationality || 'India',
      dateOfBirth: player.dateOfBirth || '1998-01-01',
      primaryRole: player.primaryRole || 'BATTER',
      secondaryRole: player.secondaryRole || '',
      battingStyle: player.battingStyle || '',
      bowlingStyle: player.bowlingStyle || '',
      category: player.category || 'BATTERS',
      basePriceCrores: (Number(player.basePrice) / 10_000_000).toFixed(2),
      emerging: Boolean(player.emerging),
      uncapped: Boolean(player.uncapped),
      isFixed: Boolean(player.isFixed),
      isActive: Boolean(player.isActive),
      photographKey: player.photographKey || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Photo must be 5 MB or smaller.');
      return;
    }
    setFormError('');
    setPhotoBusy(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await uploadPhoto({
        playerName: form.fullName || 'player',
        dataUrl,
      }).unwrap();
      setForm((prev) => ({ ...prev, photographKey: res.data.photographKey }));
    } catch (err) {
      setFormError(err?.data?.message || err?.message || 'Photo upload failed.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSavePlayer = async (e) => {
    e.preventDefault();
    setFormError('');
    const baseCrores = Number(form.basePriceCrores);
    if (!Number.isFinite(baseCrores) || baseCrores < 0.1 || baseCrores > 50) {
      setFormError('Base price (Cr) must be between 0.10 and 50.00.');
      return;
    }
    const payload = {
      fullName: form.fullName.trim(),
      nationality: form.nationality.trim(),
      dateOfBirth: form.dateOfBirth,
      primaryRole: form.primaryRole,
      secondaryRole: form.secondaryRole || null,
      battingStyle: form.battingStyle || null,
      bowlingStyle: form.bowlingStyle || null,
      category: form.category,
      basePrice: String(Math.round(baseCrores * 10_000_000)),
      emerging: form.emerging,
      uncapped: form.uncapped,
      isFixed: form.isFixed,
      isActive: form.isActive,
      photographKey: form.photographKey.trim() || null,
    };
    try {
      if (editingPlayer) {
        await updatePlayer({ playerId: editingPlayer.id, body: payload }).unwrap();
        setMessage(`Updated "${payload.fullName}".`);
      } else {
        await createPlayer(payload).unwrap();
        setMessage(`Added "${payload.fullName}".`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.data?.message || 'Unable to save player.');
    }
  };

  const handleToggleActive = async (player) => {
    setMessage('');
    setError('');
    try {
      await toggleActive({ playerId: player.id, isActive: !player.isActive }).unwrap();
      setMessage(
        `"${player.fullName}" ${!player.isActive ? 'activated' : 'deactivated'}.`
      );
    } catch (err) {
      setError(err?.data?.message || 'Unable to toggle player status.');
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    setImportResult(null);
    setImportError('');
  };

  const runImport = async (dryRun) => {
    setImportError('');
    setImportResult(null);
    const trimmed = importText.trim();
    if (!trimmed) {
      setImportError('Paste JSON/CSV content or upload a file first.');
      return;
    }
    let records;
    try {
      if (trimmed.startsWith('[')) {
        records = JSON.parse(trimmed);
      } else {
        records = parseCsvText(trimmed);
      }
    } catch (err) {
      setImportError(`Parse error: ${err.message}`);
      return;
    }
    if (!Array.isArray(records) || records.length === 0) {
      setImportError('No player rows found in input.');
      return;
    }
    try {
      const res = await importPlayers({ records, duplicateMode, dryRun }).unwrap();
      setImportResult(res.data);
      if (!dryRun) {
        setMessage(
          `Import complete: ${res.data.created} created, ${res.data.updated} updated, ${res.data.skippedDuplicates} duplicates skipped.`
        );
      }
    } catch (err) {
      setImportError(err?.data?.message || 'Import request failed.');
    }
  };

  const items = data?.items || [];
  const nationalities = data?.nationalities || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl text-white tracking-tight">
            Player Management
          </h1>
          <p className="text-sm text-slate-400">
            Add, edit, toggle active status, upload photos, or bulk import CSV/JSON ({pagination.total} matched)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportOpen(true);
              setImportResult(null);
              setImportError('');
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-400/40 text-amber-300 hover:bg-amber-500/25 cursor-pointer"
          >
            Bulk Import CSV/JSON
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/30 cursor-pointer"
          >
            + Add Player
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 cursor-pointer"
          >
            {isFetching ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search player name..."
          className="px-3 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
        />
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={primaryRole}
          onChange={(e) => {
            setPrimaryRole(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white"
        >
          <option value="">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select
          value={nationality}
          onChange={(e) => {
            setNationality(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white"
        >
          <option value="">All Nationalities</option>
          <option value="__indian__">Indian Only</option>
          <option value="__overseas__">Overseas Only</option>
          {nationalities.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <select
          value={isActiveFilter}
          onChange={(e) => {
            setIsActiveFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white"
        >
          <option value="">Active: All</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
        <select
          value={isFixedFilter}
          onChange={(e) => {
            setIsFixedFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white"
        >
          <option value="">Fixed: All</option>
          <option value="true">Fixed Only</option>
          <option value="false">Non-Fixed Only</option>
        </select>
      </div>

      {message ? (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-sm">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="px-4 py-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm">
          {error}
        </div>
      ) : null}

      {/* Table */}
      <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-900/90 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Nation</th>
                <th className="px-4 py-3">Base</th>
                <th className="px-4 py-3">Flags</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    Loading players...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    No players match these filters.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className={`hover:bg-slate-800/40 ${!p.isActive ? 'opacity-55' : ''}`}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        {p.photographKey ? (
                          <img
                            src={`/${p.photographKey.replace(/^\/+/, '')}`}
                            alt={p.fullName}
                            className="w-8 h-10 rounded object-cover object-top bg-slate-900 border border-slate-700 shrink-0"
                            onError={(e) => {
                              e.currentTarget.style.visibility = 'hidden';
                            }}
                          />
                        ) : (
                          <div className="w-8 h-10 rounded bg-slate-800 border border-slate-700 shrink-0" />
                        )}
                        <div className="font-semibold text-white">{p.fullName}</div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-sky-300">{p.category}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-300">{p.primaryRole}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-300">{p.nationality}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-amber-300 whitespace-nowrap">
                      ₹{p.basePriceCrores.toFixed(2)} Cr
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {p.isFixed ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/40 text-[10px] font-mono">
                            FIXED
                          </span>
                        ) : null}
                        {p.emerging ? (
                          <span className="px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-300 border border-sky-400/40 text-[10px] font-mono">
                            EMG
                          </span>
                        ) : null}
                        {p.uncapped ? (
                          <span className="px-1.5 py-0.5 rounded bg-purple-400/15 text-purple-300 border border-purple-400/40 text-[10px] font-mono">
                            UNC
                          </span>
                        ) : null}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                            p.isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                          }`}
                        >
                          {p.isActive ? 'ACTIVE' : 'OFF'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs text-slate-100 hover:bg-slate-700 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
                          p.isActive
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
                            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                        }`}
                      >
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg bg-[#0b1526] border border-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg bg-[#0b1526] border border-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm grid place-items-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSavePlayer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#08101e] border border-slate-700 p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-xl text-white">
                {editingPlayer ? `Edit ${editingPlayer.fullName}` : 'Add New Player'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 text-slate-300 grid place-items-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError ? (
              <div className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
                {formError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Full Name</span>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Nationality</span>
                <input
                  required
                  value={form.nationality}
                  onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Date of Birth</span>
                <input
                  required
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Base Price (Cr)</span>
                <input
                  required
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="50"
                  value={form.basePriceCrores}
                  onChange={(e) => setForm({ ...form, basePriceCrores: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Category</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Primary Role</span>
                <select
                  value={form.primaryRole}
                  onChange={(e) => setForm({ ...form, primaryRole: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Secondary Role (optional)</span>
                <select
                  value={form.secondaryRole}
                  onChange={(e) => setForm({ ...form, secondaryRole: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="">None</option>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Batting Style</span>
                <input
                  value={form.battingStyle}
                  onChange={(e) => setForm({ ...form, battingStyle: e.target.value })}
                  placeholder="RIGHT_HAND / LEFT_HAND"
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </label>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs text-slate-400">Bowling Style</span>
                <input
                  value={form.bowlingStyle}
                  onChange={(e) => setForm({ ...form, bowlingStyle: e.target.value })}
                  placeholder="RIGHT_ARM_FAST / RIGHT_ARM_LEG_BREAK / etc."
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </label>
            </div>

            {/* Flags */}
            <div className="flex flex-wrap gap-4 text-xs text-slate-200">
              {['isFixed', 'emerging', 'uncapped', 'isActive'].map((flag) => (
                <label key={flag} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form[flag]}
                    onChange={(e) => setForm({ ...form, [flag]: e.target.checked })}
                  />
                  <span className="font-mono">{flag}</span>
                </label>
              ))}
            </div>

            {/* Photo Upload & Preview */}
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex flex-wrap items-center gap-4">
              {form.photographKey ? (
                <img
                  src={`/${form.photographKey.replace(/^\/+/, '')}`}
                  alt="Preview"
                  className="w-16 h-20 rounded-lg object-cover object-top bg-slate-950 border border-slate-700"
                />
              ) : (
                <div className="w-16 h-20 rounded-lg bg-slate-950 border border-dashed border-slate-700 grid place-items-center text-[10px] text-slate-500">
                  No Photo
                </div>
              )}
              <div className="flex-1 min-w-[200px] flex flex-col gap-2">
                <input
                  value={form.photographKey}
                  onChange={(e) => setForm({ ...form, photographKey: e.target.value })}
                  placeholder="players/example.webp or uploads/players/..."
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                />
                <label className="inline-flex items-center gap-2 text-xs text-sky-300 cursor-pointer">
                  <input
                    type="file"
                    accept="image/webp,image/png,image/jpeg"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <span className="px-3 py-1 rounded bg-sky-500/15 border border-sky-400/40 hover:bg-sky-500/25">
                    {photoBusy ? 'Uploading...' : 'Upload Photo (PNG/JPG/WebP, max 5MB)'}
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating || isUpdating || photoBusy}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-500/25 border border-sky-400/60 text-sky-100 cursor-pointer disabled:opacity-50"
              >
                {editingPlayer ? 'Save Changes' : 'Create Player'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Bulk Import Modal */}
      {importOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm grid place-items-center p-4"
          onClick={() => setImportOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#08101e] border border-slate-700 p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-xl text-white">Bulk Import Players (CSV / JSON)</h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 text-slate-300 grid place-items-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Columns/keys: <code className="text-sky-300">fullName, nationality, dateOfBirth, primaryRole, secondaryRole, battingStyle, bowlingStyle, category, basePrice, emerging, uncapped, isFixed, isActive, photographKey</code>. Max 500 rows per batch.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept=".json,.csv,application/json,text/csv"
                onChange={handleImportFile}
                className="text-xs text-slate-300"
              />
              <select
                value={duplicateMode}
                onChange={(e) => setDuplicateMode(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
              >
                <option value="skip">Duplicates: Skip existing</option>
                <option value="update">Duplicates: Update existing</option>
              </select>
            </div>

            <textarea
              rows={8}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Paste JSON array [...] or CSV text with header row...'
              className="w-full p-3 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
            />

            {importError ? (
              <div className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
                {importError}
              </div>
            ) : null}

            {importResult ? (
              <div className="rounded-xl bg-slate-900/90 border border-slate-700 p-3 text-xs flex flex-col gap-2">
                <div className="font-mono text-amber-300">
                  {importResult.dryRun ? 'PREVIEW (no changes saved)' : 'IMPORT COMPLETE'} —
                  Total: {importResult.totalReceived} | Create: {importResult.created} | Update: {importResult.updated} | Skipped Dupes: {importResult.skippedDuplicates} | Errors: {importResult.errors.length}
                </div>
                {importResult.duplicateNames.length > 0 ? (
                  <div className="text-slate-300">
                    Duplicates detected ({importResult.duplicateNames.length}):{' '}
                    {importResult.duplicateNames.slice(0, 12).map((d) => d.fullName).join(', ')}
                    {importResult.duplicateNames.length > 12 ? '…' : ''}
                  </div>
                ) : null}
                {importResult.errors.length > 0 ? (
                  <div className="text-rose-300 max-h-28 overflow-y-auto">
                    {importResult.errors.slice(0, 10).map((er) => (
                      <div key={`${er.row}-${er.fullName}`}>
                        Row {er.row} ({er.fullName}): {er.message}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isImporting}
                onClick={() => runImport(true)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-400/40 text-amber-200 cursor-pointer disabled:opacity-50"
              >
                Check Duplicates (Preview)
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={() => runImport(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 border border-emerald-400/50 text-emerald-100 cursor-pointer disabled:opacity-50"
              >
                Run Import
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
