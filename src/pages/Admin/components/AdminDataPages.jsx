import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Banknote, Bell, Building2, FileText, Search, Settings2 } from 'lucide-react';
import { EmptyState, PageHeading, StatCard, StatusBadge, customerNameOf, formatAmount, formatDate, orderDateOf, orderIdOf, orderStatusOf, orderTotalOf, paymentStatusOf } from './AdminUi.jsx';
import { getOrdersReport } from '../../../services/reportService.js';

const cell = 'px-4 py-3.5 text-sm text-zinc-700';
const Panel = ({ title, children }) => <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"><div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">{title}</h2></div>{children}</section>;

export { default as PaymentsPage } from './PaymentsManagement.jsx';

export { default as InvoicesPage } from './InvoiceManagement.jsx';

export function ReportsPage({ orders = [], users = [], dataStatus }) {
  const records = Array.isArray(orders) ? orders : [];
  const totals = records.map(orderTotalOf).filter(value => value != null && Number.isFinite(Number(value))).map(Number);
  const revenue = totals.length ? totals.reduce((sum, value) => sum + value, 0) : null;
  const statuses = records.reduce((acc, order) => { const key = orderStatusOf(order) || 'unknown'; acc[key] = (acc[key] || 0) + 1; return acc; }, {});
  const customers = Array.isArray(users) ? users.length : new Set(records.map(order => order.customer?._id || order.customer?.id || order.customer?.email).filter(Boolean)).size;
  return <div className="space-y-6"><PageHeading title="Reports & Analytics" description="Summary calculated from records currently available to the admin panel." /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Orders" value={records.length || '—'} icon={FileText} /><StatCard label="Recorded Revenue" value={revenue == null ? '—' : formatAmount(revenue)} icon={Banknote} tone="green" detail={totals.length ? `${totals.length} orders with totals` : 'No recorded totals'} /><StatCard label="Customers" value={customers || '—'} icon={FileText} /><StatCard label="Order Statuses" value={Object.keys(statuses).length || '—'} icon={FileText} /></div><Panel title="Orders by Status">{records.length ? <div className="divide-y divide-zinc-100">{Object.entries(statuses).map(([status, count]) => <div className="flex items-center justify-between px-5 py-3" key={status}><StatusBadge value={status} /><span className="font-mono text-sm font-bold">{count}</span></div>)}</div> : <EmptyState title={dataStatus === 'unavailable' ? 'Report data unavailable' : 'No report data'} description={dataStatus === 'unavailable' ? 'Order records could not be loaded.' : 'Reports will populate when order records are available.'} />}</Panel><p className="text-xs text-zinc-500">These summaries are derived from available order records and are not a replacement for backend reporting.</p></div>;
}

export function ArchivePage() {
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const loadOrders = useCallback(async signal => {
    setLoadState('loading');
    setLoadError('');
    try {
      const result = await getOrdersReport(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The reports response did not contain an order list.');
      setOrders(result.data);
      setLoadState('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(error.response?.data?.message || error.message || 'Unable to load archived orders.');
      setLoadState('error');
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    loadOrders(controller.signal);
    return () => controller.abort();
  }, [loadOrders]);
  const archived = useMemo(() => orders
    .filter(order => ['completed', 'cancelled'].includes(String(orderStatusOf(order) || '').toLowerCase()))
    .filter(order => `${orderIdOf(order)} ${customerNameOf(order)}`.toLowerCase().includes(query.toLowerCase())), [orders, query]);
  return <div className="space-y-6">
    <PageHeading title="Order Archive" description="Completed and cancelled orders from the Admin reports API." actions={<button type="button" onClick={() => loadOrders()} disabled={loadState === 'loading'} className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-700 disabled:opacity-50">Refresh</button>} />
    <Panel title="Archived Orders">
      <div className="border-b border-zinc-100 p-4"><label className="relative block max-w-md"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Search archived orders" className="w-full rounded-lg border border-zinc-300 py-2 pl-9 pr-3 text-sm" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search order or customer" /></label></div>
      {loadState === 'loading' ? <EmptyState title="Loading orders" description="Loading order records from the Admin reports API…" icon={Archive} />
        : loadState === 'error' ? <div role="alert" className="p-6 text-center"><p className="text-sm text-red-700">{loadError}</p><button type="button" onClick={() => loadOrders()} className="mt-3 font-bold underline">Retry</button></div>
          : archived.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Order', 'Customer', 'Date', 'Total', 'Status'].map(x => <th className="px-4 py-3" key={x}>{x}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{archived.map((order, i) => <tr key={order._id || order.id || i}><td className={`${cell} font-mono font-bold`}>{orderIdOf(order)}</td><td className={cell}>{customerNameOf(order)}</td><td className={cell}>{formatDate(orderDateOf(order))}</td><td className={cell}>{formatAmount(orderTotalOf(order), order.currency || order.pricing?.currency || 'INR')}</td><td className={cell}><StatusBadge value={orderStatusOf(order)} /></td></tr>)}</tbody></table></div>
            : <EmptyState title="No archived orders" description={query ? 'No archived orders match your search.' : 'Completed or cancelled orders will appear here.'} icon={Archive} />}
    </Panel>
  </div>;
}

export function SettingsPage() {
  const [values, setValues] = useState({ storeName: '', supportEmail: '', phone: '', legalName: '', address: '', taxId: '', taxRate: '', currency: 'INR' });
  const [notifications, setNotifications] = useState({ orderUpdates: true, paymentUpdates: true, proofUpdates: true, productionUpdates: false });
  const update = key => event => setValues(current => ({ ...current, [key]: event.target.value }));
  const toggle = key => setNotifications(current => ({ ...current, [key]: !current[key] }));
  const fieldClass = 'mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-800 outline-none focus:border-amber-600';
  const field = (label, key, type = 'text') => <label className="block text-xs font-mono font-bold uppercase tracking-wide text-zinc-600" key={key}>{label}<input className={fieldClass} type={type} value={values[key]} onChange={update(key)} /></label>;
  const alerts = [['orderUpdates', 'Order updates'], ['paymentUpdates', 'Payment updates'], ['proofUpdates', 'Proof updates'], ['productionUpdates', 'Production updates']];
  return <div className="space-y-6">
    <PageHeading title="Settings" description="Configure general, company, tax, currency, and notification preferences." />
    <Panel title="General Settings"><div className="grid gap-4 p-5 sm:grid-cols-2">{field('Store name', 'storeName')}{field('Support email', 'supportEmail', 'email')}{field('Contact phone', 'phone', 'tel')}<label className="block text-xs font-mono font-bold uppercase tracking-wide text-zinc-600">Currency<select className={fieldClass} value={values.currency} onChange={update('currency')}>{['INR', 'USD', 'EUR', 'GBP'].map(currency => <option key={currency}>{currency}</option>)}</select></label></div></Panel>
    <Panel title="Company Information"><div className="grid gap-4 p-5 sm:grid-cols-2">{field('Legal company name', 'legalName')}{field('Tax registration number', 'taxId')}<label className="block text-xs font-mono font-bold uppercase tracking-wide text-zinc-600 sm:col-span-2">Business address<textarea className={fieldClass} rows="3" value={values.address} onChange={update('address')} /></label></div></Panel>
    <Panel title="Tax"><div className="max-w-sm p-5">{field('Default tax rate (%)', 'taxRate', 'number')}<p className="mt-2 text-xs text-zinc-500">This value is a settings preview and does not affect product pricing or order totals.</p></div></Panel>
    <Panel title="Notifications"><div className="divide-y divide-zinc-100">{alerts.map(([key, label]) => <label key={key} className="flex cursor-pointer items-center justify-between gap-4 p-5"><span className="text-sm font-semibold text-zinc-800">{label}</span><input type="checkbox" checked={notifications[key]} onChange={() => toggle(key)} className="h-4 w-4 accent-amber-500" /></label>)}</div></Panel>
    <p className="flex items-center gap-2 text-xs text-zinc-500"><Settings2 className="h-4 w-4" /><Building2 className="h-4 w-4" /><Bell className="h-4 w-4" />Settings are held in this page session and are not saved. No Settings API is available.</p>
  </div>;
}
