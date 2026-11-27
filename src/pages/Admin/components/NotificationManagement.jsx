import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Check, Plus, Search, Trash2 } from 'lucide-react';
import { createNotification, deleteNotification, getNotifications, markAsRead } from '../../../services/notificationService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, formatDate } from './AdminUi.jsx';

const inputClass = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';
const notificationId = notification => notification?._id || notification?.id;
const requestError = (error, fallback) => error.response?.data?.message || error.message || fallback;
const notificationTypes = ['order', 'payment', 'proof', 'production', 'system'];
const blankForm = () => ({ recipient: '', order: '', title: '', message: '', type: 'system' });

const NotificationManagement = () => {
  const [notifications, setNotifications] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [readFilter, setReadFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dialog, setDialog] = useState('');
  const [activeNotification, setActiveNotification] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const loadNotifications = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getNotifications(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The notifications response did not contain a notification list.');
      setNotifications(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(requestError(error, 'Unable to load notifications.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadNotifications(controller.signal);
    return () => controller.abort();
  }, [loadNotifications]);

  const filteredNotifications = useMemo(() => {
    const search = query.trim().toLowerCase();
    return notifications.filter(notification => {
      const textMatches = !search || [notification.title, notification.message, notification.type, notification.order]
        .some(value => String(value || '').toLowerCase().includes(search));
      const readMatches = readFilter === 'all' || (readFilter === 'read' ? notification.isRead : !notification.isRead);
      const typeMatches = typeFilter === 'all' || notification.type === typeFilter;
      return textMatches && readMatches && typeMatches;
    });
  }, [notifications, query, readFilter, typeFilter]);

  const openCreate = () => {
    setForm(blankForm());
    setFormError('');
    setDialog('create');
  };

  const saveNotification = async event => {
    event.preventDefault();
    if (!form.recipient.trim() || !form.title.trim() || !form.message.trim()) {
      setFormError('Recipient ID, title, and message are required.');
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      const payload = {
        recipient: form.recipient.trim(),
        title: form.title.trim(),
        message: form.message.trim(),
        type: form.type,
      };
      if (form.order.trim()) payload.order = form.order.trim();
      await createNotification(payload);
      setSuccessMessage('Notification created successfully.');
      setDialog('');
      await loadNotifications();
    } catch (error) {
      setFormError(requestError(error, 'Unable to create notification.'));
    } finally {
      setBusy(false);
    }
  };

  const handleMarkRead = async notification => {
    if (notification.isRead) return;
    setBusy(true);
    setActionError('');
    try {
      await markAsRead(notificationId(notification));
      setSuccessMessage('Notification marked as read.');
      await loadNotifications();
    } catch (error) {
      setActionError(requestError(error, 'Unable to mark notification as read.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!activeNotification) return;
    setBusy(true);
    setActionError('');
    try {
      await deleteNotification(notificationId(activeNotification));
      setSuccessMessage('Notification deleted successfully.');
      setDialog('');
      setActiveNotification(null);
      await loadNotifications();
    } catch (error) {
      setActionError(requestError(error, 'Unable to delete notification.'));
    } finally {
      setBusy(false);
    }
  };

  const closeDialog = () => { if (!busy) { setDialog(''); setFormError(''); setActionError(''); } };
  const unreadCount = notifications.filter(notification => !notification.isRead).length;

  return <div className="space-y-6">
    <PageHeading title="Notifications" description="Manage notifications for the signed-in account and send notifications to users." actions={<button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400"><Plus className="h-4 w-4" />Create Notification</button>} />
    {successMessage && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{successMessage}</span><button type="button" aria-label="Dismiss success message" onClick={() => setSuccessMessage('')} className="font-bold">×</button></div>}
    {actionError && dialog !== 'delete' && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}
    <div className="grid gap-4 sm:grid-cols-2"><StatCard label="Notifications" value={loadStatus === 'ready' ? notifications.length : '—'} icon={Bell} /><StatCard label="Unread" value={loadStatus === 'ready' ? unreadCount : '—'} icon={Bell} tone="blue" /></div>
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">The backend returns notifications for the signed-in account. Create requires an existing recipient ID; optional order IDs must also reference an existing order.</p>

    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="grid gap-3 border-b border-zinc-200 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_180px_180px]"><label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Search notifications" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search title or message" className={`${inputClass} pl-9`} /></label><select aria-label="Filter notifications by read status" value={readFilter} onChange={event => setReadFilter(event.target.value)} className={inputClass}><option value="all">All read statuses</option><option value="unread">Unread</option><option value="read">Read</option></select><select aria-label="Filter notifications by type" value={typeFilter} onChange={event => setTypeFilter(event.target.value)} className={inputClass}><option value="all">All types</option>{notificationTypes.map(type => <option value={type} key={type}>{type}</option>)}</select></div>
      {loadStatus === 'loading' ? <div role="status" className="py-10 text-center text-sm text-zinc-500">Loading notifications…</div>
        : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load notifications</p><p className="mt-1 text-sm text-zinc-500">{loadError}</p><button type="button" onClick={() => loadNotifications()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div>
          : filteredNotifications.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Notification', 'Type', 'Order', 'Created', 'Read Status', 'Actions'].map(label => <th className="px-4 py-3" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{filteredNotifications.map((notification, index) => <tr key={notificationId(notification) || index} className={!notification.isRead ? 'bg-amber-50/40' : ''}><td className="px-4 py-3.5"><div className="text-sm font-semibold text-zinc-900">{notification.title}</div><div className="mt-1 max-w-md text-xs text-zinc-500">{notification.message}</div></td><td className="px-4 py-3.5"><StatusBadge value={notification.type} /></td><td className="px-4 py-3.5 font-mono text-xs text-zinc-600">{notification.order?._id || notification.order?.id || notification.order || '—'}</td><td className="px-4 py-3.5 text-sm text-zinc-600">{formatDate(notification.createdAt)}</td><td className="px-4 py-3.5"><StatusBadge value={notification.isRead ? 'read' : 'unread'} /></td><td className="px-4 py-3.5"><div className="flex gap-2"><button type="button" onClick={() => handleMarkRead(notification)} disabled={busy || notification.isRead} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"><Check className="h-3.5 w-3.5" />Read</button><button type="button" onClick={() => { setActiveNotification(notification); setActionError(''); setDialog('delete'); }} aria-label={`Delete notification ${notification.title}`} className="rounded-lg border border-red-100 p-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>
            : <EmptyState title={notifications.length ? 'No notifications match these filters' : 'No notifications available'} description={notifications.length ? 'Try changing the search or filters.' : 'Notifications will appear here when returned by the backend.'} icon={Bell} />}
      <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">{loadStatus === 'ready' ? `Showing ${filteredNotifications.length} of ${notifications.length} notifications` : 'Notification records are loaded from the backend.'}</div>
    </section>

    {dialog === 'create' && <Modal title="Create Notification" onClose={closeDialog}><form onSubmit={saveNotification} className="space-y-4"><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Recipient ID<input required value={form.recipient} onChange={event => setForm(current => ({ ...current, recipient: event.target.value }))} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Order ID (optional)<input value={form.order} onChange={event => setForm(current => ({ ...current, order: event.target.value }))} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Title<input required value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Message<textarea required rows="4" value={form.message} onChange={event => setForm(current => ({ ...current, message: event.target.value }))} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Type<select value={form.type} onChange={event => setForm(current => ({ ...current, type: event.target.value }))} className={`${inputClass} mt-1 normal-case`}>{notificationTypes.map(type => <option value={type} key={type}>{type}</option>)}</select></label>{formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}<div className="flex justify-end gap-2"><button type="button" onClick={closeDialog} disabled={busy} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button disabled={busy} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{busy ? 'Creating…' : 'Create Notification'}</button></div></form></Modal>}

    {dialog === 'delete' && activeNotification && <Modal title="Delete Notification?" onClose={closeDialog}><p className="text-sm text-zinc-600">Delete <span className="font-semibold text-zinc-900">{activeNotification.title}</span>? This action cannot be undone.</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={closeDialog} disabled={busy} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" onClick={confirmDelete} disabled={busy} className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? 'Deleting…' : 'Confirm Delete'}</button></div></Modal>}
  </div>;
};

export default NotificationManagement;
