import { useState } from 'react';
import {
  useGetAdminUsersQuery,
  useUpdateAdminUserStatusMutation,
} from '../../features/admin/adminApi';

export default function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const { data, isLoading, isFetching, refetch } = useGetAdminUsersQuery({
    search,
    status,
    page,
    limit: 20,
  });
  const [updateUserStatus, { isLoading: isUpdating }] = useUpdateAdminUserStatusMutation();

  const handleToggleStatus = async (user) => {
    const nextStatus = user.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const ok = window.confirm(
      nextStatus === 'SUSPENDED'
        ? `Suspend @${user.username}? This will immediately revoke their session and disconnect their live sockets.`
        : `Reactivate @${user.username}?`
    );
    if (!ok) return;

    setMessage('');
    setError('');
    try {
      await updateUserStatus({ userId: user.id, accountStatus: nextStatus }).unwrap();
      setMessage(`@${user.username} is now ${nextStatus}.`);
    } catch (err) {
      setError(err?.data?.message || 'Unable to update account status.');
    }
  };

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl text-white tracking-tight">
            User Management
          </h1>
          <p className="text-sm text-slate-400">
            Search registered accounts and suspend or reactivate users ({pagination.total} total)
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 cursor-pointer"
        >
          {isFetching ? 'Syncing...' : 'Refresh'}
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search username, email, or name..."
          className="flex-1 min-w-[220px] px-3.5 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3.5 py-2 rounded-lg bg-[#0b1526] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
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

      <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-900/90 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{u.fullName}</div>
                      <div className="text-xs font-mono text-slate-400">@{u.username}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 font-mono text-xs">{u.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                          u.role === 'ADMIN'
                            ? 'bg-amber-400/15 text-amber-300 border-amber-400/40'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                          u.accountStatus === 'ACTIVE'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {u.accountStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400 font-mono whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role === 'ADMIN' ? (
                        <span className="text-xs text-slate-500 font-mono">Protected</span>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleStatus(u)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                            u.accountStatus === 'ACTIVE'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/40 hover:bg-rose-500/25'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25'
                          }`}
                        >
                          {u.accountStatus === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                        </button>
                      )}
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
    </div>
  );
}
