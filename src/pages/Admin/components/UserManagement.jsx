import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, RefreshCw, Search, Trash2, Users } from 'lucide-react';
import { deleteUser, getUserById, getUsers, updateUser } from '../../../services/userService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, formatDate } from './AdminUi.jsx';

const emptyAddress = { street: '', city: '', state: '', postalCode: '', country: '' };
const inputClass = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';
const userId = user => user?._id || user?.id;
const errorMessage = (error, fallback) => error.response?.data?.message || error.message || fallback;
const addressFrom = address => ({ ...emptyAddress, ...(address && typeof address === 'object' ? address : {}) });

const UserManagement = ({ dataStatus, showToast }) => {
  const [users, setUsers] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [activeDialog, setActiveDialog] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('idle');
  const [detailsError, setDetailsError] = useState('');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [mutationError, setMutationError] = useState('');

  const loadUsers = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getUsers(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The users response did not contain a user list.');
      setUsers(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(errorMessage(error, 'Unable to load users.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return users.filter(user => {
      const matchesQuery = !normalizedQuery || [user.name, user.email, user.phone]
        .some(value => String(value || '').toLowerCase().includes(normalizedQuery));
      const matchesRole = roleFilter === 'all' || String(user.role || '').toLowerCase() === roleFilter;
      const matchesAccount = accountFilter === 'all'
        || (accountFilter === 'active' ? user.isActive !== false : user.isActive === false);
      return matchesQuery && matchesRole && matchesAccount;
    });
  }, [users, query, roleFilter, accountFilter]);

  const openDetails = async user => {
    setSelectedUser(user);
    setActiveDialog('details');
    setDetailsStatus('loading');
    setDetailsError('');
    try {
      const result = await getUserById(userId(user));
      if (!result?.data || typeof result.data !== 'object') throw new Error('The user details response was invalid.');
      setSelectedUser(result.data);
      setDetailsStatus('ready');
    } catch (error) {
      setDetailsError(errorMessage(error, 'Unable to load user details.'));
      setDetailsStatus('error');
    }
  };

  const openEdit = user => {
    setSelectedUser(user);
    setForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || 'customer',
      isActive: user.isActive !== false,
      address: addressFrom(user.address),
    });
    setMutationError('');
    setActiveDialog('edit');
  };

  const updateField = key => event => setForm(current => ({ ...current, [key]: event.target.value }));
  const updateAddress = key => event => setForm(current => ({
    ...current,
    address: { ...current.address, [key]: event.target.value },
  }));

  const handleSave = async event => {
    event.preventDefault();
    if (!selectedUser || !form) return;
    setSaving(true);
    setMutationError('');
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      role: form.role,
      address: form.address,
      isActive: form.isActive,
    };
    try {
      await updateUser(userId(selectedUser), payload);
      showToast?.('User updated successfully.', 'success');
      setActiveDialog('');
      await loadUsers();
    } catch (error) {
      const message = errorMessage(error, 'Unable to update user.');
      setMutationError(message);
      showToast?.(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUser) return;
    setDeleting(true);
    setMutationError('');
    try {
      await deleteUser(userId(selectedUser));
      showToast?.('User deleted successfully.', 'success');
      setActiveDialog('');
      await loadUsers();
    } catch (error) {
      const message = errorMessage(error, 'Unable to delete user.');
      setMutationError(message);
      showToast?.(message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const closeDialog = () => {
    if (saving || deleting) return;
    setActiveDialog('');
    setMutationError('');
  };

  const displayAddress = address => {
    if (!address) return '—';
    if (typeof address === 'string') return address || '—';
    return [address.street, address.city, address.state, address.postalCode, address.country]
      .filter(Boolean).join(', ') || '—';
  };

  return <div className="space-y-6">
    <PageHeading
      title="Users"
      description="Manage customer and admin accounts from the user directory."
      actions={<button type="button" onClick={() => loadUsers()} disabled={loadStatus === 'loading'} className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button>}
    />
    <StatCard label="Users" value={loadStatus === 'ready' ? users.length : '—'} icon={Users} />

    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="grid gap-3 border-b border-zinc-200 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_180px_180px]">
        <label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Search users" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name, email, or phone" className={`${inputClass} pl-9`} /></label>
        <select aria-label="Filter users by role" value={roleFilter} onChange={event => setRoleFilter(event.target.value)} className={inputClass}><option value="all">All roles</option><option value="customer">Customer</option><option value="admin">Admin</option></select>
        <select aria-label="Filter users by account status" value={accountFilter} onChange={event => setAccountFilter(event.target.value)} className={inputClass}><option value="all">All account statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
      </div>

      {loadStatus === 'loading' ? <div className="py-10 text-center text-sm text-zinc-500" role="status">Loading users…</div>
        : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load users</p><p className="mt-1 text-sm text-zinc-500">{loadError || (dataStatus === 'unavailable' ? 'The backend is unavailable.' : 'Please try again.')}</p><button type="button" onClick={() => loadUsers()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div>
          : filteredUsers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Name', 'Email', 'Role', 'Account', 'Joined', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{filteredUsers.map((user, index) => <tr key={userId(user) || index} className="hover:bg-stone-50"><td className="px-4 py-3.5 text-sm font-semibold text-zinc-900">{user.name || '—'}</td><td className="px-4 py-3.5 text-sm text-zinc-600">{user.email || '—'}</td><td className="px-4 py-3.5"><StatusBadge value={user.role || 'customer'} /></td><td className="px-4 py-3.5"><StatusBadge value={user.isActive === false ? 'inactive' : 'active'} /></td><td className="px-4 py-3.5 text-sm text-zinc-600">{formatDate(user.createdAt)}</td><td className="px-4 py-3.5"><div className="flex gap-2"><button type="button" onClick={() => openDetails(user)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"><Eye className="h-3.5 w-3.5" />View</button><button type="button" onClick={() => openEdit(user)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"><Pencil className="h-3.5 w-3.5" />Edit</button><button type="button" onClick={() => { setSelectedUser(user); setMutationError(''); setActiveDialog('delete'); }} aria-label={`Delete ${user.name || 'user'}`} className="rounded-lg border border-red-100 p-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>
            : <EmptyState title={users.length ? 'No users match these filters' : 'No users available'} description={users.length ? 'Try changing the search or filters.' : 'User accounts will appear here when returned by the backend.'} icon={Users} />}
      <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">{loadStatus === 'ready' ? `Showing ${filteredUsers.length} of ${users.length} users` : 'User records are loaded from the backend.'}</div>
    </section>

    {activeDialog === 'details' && selectedUser && <Modal title="User Details" onClose={closeDialog}>
      {detailsStatus === 'loading' ? <div className="py-8 text-center text-sm text-zinc-500" role="status">Loading user details…</div>
        : detailsStatus === 'error' ? <div className="py-5 text-center"><p className="text-sm text-red-700">{detailsError}</p><button type="button" onClick={() => openDetails(selectedUser)} className="mt-3 rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Retry</button></div>
          : <><dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{[['Name', selectedUser.name], ['Email', selectedUser.email], ['Role', selectedUser.role], ['Account', selectedUser.isActive === false ? 'Inactive' : 'Active'], ['Joined', formatDate(selectedUser.createdAt)], ['Last login', formatDate(selectedUser.lastLogin)], ['Phone', selectedUser.phone], ['Address', displayAddress(selectedUser.address)]].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-zinc-900">{value || '—'}</dd></div>)}</dl><div className="mt-5 flex justify-end"><button type="button" onClick={() => openEdit(selectedUser)} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400"><Pencil className="h-3.5 w-3.5" />Edit User</button></div></>}
    </Modal>}

    {activeDialog === 'edit' && selectedUser && form && <Modal title="Edit User" onClose={closeDialog}>
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Name<input required maxLength="100" value={form.name} onChange={updateField('name')} className={`${inputClass} mt-1 normal-case`} /></label>
          <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Email<input required type="email" value={form.email} onChange={updateField('email')} className={`${inputClass} mt-1 normal-case`} /></label>
          <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Phone<input value={form.phone} onChange={updateField('phone')} className={`${inputClass} mt-1 normal-case`} /></label>
          <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Role<select value={form.role} onChange={updateField('role')} className={`${inputClass} mt-1 normal-case`}><option value="customer">Customer</option><option value="admin">Admin</option></select></label>
          <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Account status<select value={form.isActive ? 'active' : 'inactive'} onChange={event => setForm(current => ({ ...current, isActive: event.target.value === 'active' }))} className={`${inputClass} mt-1 normal-case`}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          {Object.entries({ street: 'Street', city: 'City', state: 'State', postalCode: 'Postal code', country: 'Country' }).map(([key, label]) => <label key={key} className="block text-xs font-mono font-bold uppercase text-zinc-600">{label}<input value={form.address[key]} onChange={updateAddress(key)} className={`${inputClass} mt-1 normal-case`} /></label>)}
        </div>
        {mutationError && <p role="alert" className="text-sm text-red-700">{mutationError}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={closeDialog} disabled={saving} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button disabled={saving} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{saving ? 'Saving…' : 'Save Changes'}</button></div>
      </form>
    </Modal>}

    {activeDialog === 'delete' && selectedUser && <Modal title="Delete User?" onClose={closeDialog}>
      <p className="text-sm text-zinc-600">Delete <span className="font-semibold text-zinc-900">{selectedUser.name || selectedUser.email}</span>? This permanently removes the user account.</p>
      {mutationError && <p role="alert" className="mt-3 text-sm text-red-700">{mutationError}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={closeDialog} disabled={deleting} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" onClick={handleDelete} disabled={deleting} className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{deleting ? 'Deleting…' : 'Delete User'}</button></div>
    </Modal>}
  </div>;
};

export default UserManagement;
