import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, FileText } from 'lucide-react';
import { getDashboardSummary, getOrdersReport } from '../../../services/reportService.js';
import { EmptyState, PageHeading, StatCard, StatusBadge, customerNameOf, formatAmount, formatDate, orderDateOf, orderIdOf, orderStatusOf, orderTotalOf } from './AdminUi.jsx';

const messageOf = error => error.response?.data?.message || error.message || 'Unable to load report data.';

export default function ReportsAnalytics() {
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async signal => {
    setLoading(true); setError('');
    try {
      const [summaryResponse, ordersResponse] = await Promise.all([getDashboardSummary(signal ? { signal } : undefined), getOrdersReport(signal ? { signal } : undefined)]);
      if (signal?.aborted) return;
      if (!summaryResponse?.data || !Array.isArray(ordersResponse?.data)) throw new Error('The reports API returned an unexpected response.');
      setSummary(summaryResponse.data); setOrders(ordersResponse.data);
    } catch (err) {
      if (!signal?.aborted) setError(messageOf(err));
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort(); }, [load]);
  const statuses = useMemo(() => orders.reduce((acc, order) => { const key = String(orderStatusOf(order) || 'unknown'); acc[key] = (acc[key] || 0) + 1; return acc; }, {}), [orders]);
  return <div className="space-y-6">
    <PageHeading title="Reports & Analytics" description="Order and dashboard metrics returned by the reports API." actions={<button type="button" onClick={() => load()} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold hover:bg-zinc-50">Refresh</button>} />
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}<button type="button" onClick={() => load()} className="font-bold underline">Retry</button></div>}
    {loading ? <p role="status" className="py-8 text-center text-sm text-zinc-500">Loading reports…</p> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders" value={summary?.totalOrders ?? '—'} icon={FileText} />
        <StatCard label="Completed Orders" value={summary?.completedOrders ?? '—'} icon={FileText} tone="green" />
        <StatCard label="Pending Orders" value={summary?.pendingOrders ?? '—'} icon={FileText} />
        <StatCard label="Total Revenue" value={summary ? formatAmount(summary.totalRevenue) : '—'} icon={Banknote} tone="green" detail="Paid order revenue from dashboard summary" />
      </div>
      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"><div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">Orders by Status</h2></div>{Object.keys(statuses).length ? <div className="divide-y divide-zinc-100">{Object.entries(statuses).map(([status, count]) => <div className="flex items-center justify-between px-5 py-3" key={status}><StatusBadge value={status} /><span className="font-mono text-sm font-bold">{count}</span></div>)}</div> : <EmptyState title="No orders in report" description="The orders report returned no records." />}</section>
      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"><div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">Orders Report</h2></div>{orders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Order', 'Customer', 'Date', 'Total', 'Status'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{orders.map((order, index) => <tr key={order._id || order.id || index}><td className="px-4 py-3.5 font-mono text-sm font-bold">{orderIdOf(order)}</td><td className="px-4 py-3.5 text-sm text-zinc-700">{customerNameOf(order)}</td><td className="px-4 py-3.5 text-sm text-zinc-700">{formatDate(orderDateOf(order))}</td><td className="px-4 py-3.5 text-sm text-zinc-700">{formatAmount(orderTotalOf(order), order.pricing?.currency || 'INR')}</td><td className="px-4 py-3.5"><StatusBadge value={orderStatusOf(order)} /></td></tr>)}</tbody></table></div> : <EmptyState title="No orders in report" description="The orders report returned no records." />}</section>
    </>}
  </div>;
}
