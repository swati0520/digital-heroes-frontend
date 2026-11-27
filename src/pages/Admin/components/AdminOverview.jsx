import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Banknote, Clock3, ShoppingCart } from 'lucide-react';
import { getDashboardSummary, getOrdersReport } from '../../../services/reportService.js';
import { customerNameOf, formatAmount, formatDate, orderDateOf, orderIdOf, orderStatusOf, orderTotalOf, StatCard, StatusBadge } from './AdminUi.jsx';

const errorMessage = error => error.response?.data?.message || error.message || 'Unable to load report data.';

const AdminOverview = ({ onOpenOrders }) => {
  const [summary, setSummary] = useState(null);
  const [summaryState, setSummaryState] = useState('loading');
  const [summaryError, setSummaryError] = useState('');
  const [orders, setOrders] = useState([]);
  const [ordersState, setOrdersState] = useState('loading');
  const [ordersError, setOrdersError] = useState('');

  const loadDashboard = useCallback(async signal => {
    setSummaryState('loading');
    setSummaryError('');
    setOrdersState('loading');
    setOrdersError('');
    const [summaryResult, ordersResult] = await Promise.allSettled([
      getDashboardSummary(signal ? { signal } : undefined),
      getOrdersReport(signal ? { signal } : undefined),
    ]);
    if (signal?.aborted) return;

    if (summaryResult.status === 'fulfilled' && summaryResult.value?.data && typeof summaryResult.value.data === 'object') {
      setSummary(summaryResult.value.data);
      setSummaryState('ready');
    } else {
      setSummaryError(summaryResult.status === 'rejected' ? errorMessage(summaryResult.reason) : 'Dashboard summary response was invalid.');
      setSummaryState('error');
    }

    if (ordersResult.status === 'fulfilled' && Array.isArray(ordersResult.value?.data)) {
      setOrders(ordersResult.value.data);
      setOrdersState('ready');
    } else {
      setOrdersError(ordersResult.status === 'rejected' ? errorMessage(ordersResult.reason) : 'Orders report response was invalid.');
      setOrdersState('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const statusCounts = useMemo(() => orders.reduce((counts, order) => {
    const status = String(orderStatusOf(order) || 'unknown').toLowerCase();
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {}), [orders]);
  const chartOrders = useMemo(() => orders
    .filter(order => String(order.paymentStatus || '').toLowerCase() === 'paid' && orderDateOf(order) && Number.isFinite(Number(orderTotalOf(order))))
    .sort((a, b) => new Date(orderDateOf(a)) - new Date(orderDateOf(b)))
    .slice(-8), [orders]);
  const maxValue = Math.max(...chartOrders.map(order => Number(orderTotalOf(order))), 0);
  const chartPoints = chartOrders.map((order, index) => `${chartOrders.length < 2 ? 50 : 8 + index * (84 / (chartOrders.length - 1))},${maxValue ? 82 - Number(orderTotalOf(order)) / maxValue * 68 : 82}`).join(' ');

  return <div className="space-y-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-2xl font-black tracking-tight text-zinc-950 sm:text-3xl">Dashboard Overview</h1><p className="mt-1 text-sm text-zinc-500">A live view of orders and business activity.</p></div>
      <span className="text-xs font-mono text-zinc-500">{summaryState === 'loading' || ordersState === 'loading' ? 'Loading reports…' : summaryState === 'error' && ordersState === 'error' ? 'Reports unavailable' : 'Live report data'}</span>
    </div>

    {(summaryState === 'error' || ordersState === 'error') && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{summaryState === 'error' ? summaryError : ordersError}</span><button type="button" onClick={() => loadDashboard()} className="font-bold underline">Retry</button></div>}

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Total Orders" value={summaryState === 'ready' ? summary.totalOrders : '—'} icon={ShoppingCart} />
      <StatCard label="Total Revenue" value={summaryState === 'ready' ? formatAmount(summary.totalRevenue) : '—'} icon={Banknote} tone="green" />
      <StatCard label="Completed Orders" value={summaryState === 'ready' ? summary.completedOrders : '—'} icon={ShoppingCart} tone="blue" />
      <StatCard label="Pending Orders" value={summaryState === 'ready' ? summary.pendingOrders : '—'} icon={Clock3} />
    </div>

    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-zinc-100 p-5"><div><h2 className="font-black text-zinc-950">Recent Orders</h2><p className="text-xs text-zinc-500">Latest orders returned by the reports API</p></div><button onClick={onOpenOrders} className="text-xs font-bold text-amber-700 hover:underline">View all</button></div>
        {ordersState === 'loading' ? <p role="status" className="py-8 text-center text-sm text-zinc-500">Loading recent orders…</p> : ordersState === 'error' ? <p className="py-8 text-center text-sm text-red-700">{ordersError}</p> : orders.length ? <div className="divide-y divide-zinc-100">{orders.slice(0, 5).map((order, index) => <div key={orderIdOf(order) || index} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><div className="font-mono text-xs font-bold text-zinc-900">{orderIdOf(order)}</div><div className="mt-1 text-sm text-zinc-600">{customerNameOf(order)}</div><div className="text-xs text-zinc-400">{formatDate(orderDateOf(order))}</div></div><div className="flex items-center gap-3"><span className="text-sm font-bold">{formatAmount(orderTotalOf(order), order?.pricing?.currency || 'INR')}</span><StatusBadge value={orderStatusOf(order)} /></div></div>)}</div> : <p className="py-8 text-center text-sm text-zinc-500">No orders were returned by the reports API.</p>}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="mb-5"><h2 className="font-black text-zinc-950">Order Status Overview</h2><p className="text-xs text-zinc-500">Counts from the orders report</p></div>
        {ordersState === 'loading' ? <p role="status" className="py-8 text-center text-sm text-zinc-500">Loading order statuses…</p> : ordersState === 'error' ? <p className="py-8 text-center text-sm text-red-700">{ordersError}</p> : Object.keys(statusCounts).length ? <div className="space-y-3">{Object.entries(statusCounts).map(([status, count]) => <div key={status} className="flex items-center justify-between rounded-xl bg-stone-50 px-4 py-3"><StatusBadge value={status} /><span className="font-mono text-sm font-bold text-zinc-900">{count}</span></div>)}</div> : <p className="py-8 text-center text-sm text-zinc-500">No order status data is available.</p>}
      </section>
    </div>

    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"><div className="mb-4"><h2 className="font-black text-zinc-950">Paid Order Totals</h2><p className="text-xs text-zinc-500">Paid order totals by recorded order date</p></div>{ordersState === 'loading' ? <p role="status" className="py-10 text-center text-sm text-zinc-500">Loading chart data…</p> : ordersState === 'error' ? <p className="py-10 text-center text-sm text-red-700">{ordersError}</p> : chartOrders.length > 1 ? <><div className="h-48"><svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full"><polyline points={chartPoints} fill="none" stroke="#f59e0b" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" /></svg></div><div className="mt-2 flex justify-between text-[10px] text-zinc-400"><span>{formatDate(orderDateOf(chartOrders[0]))}</span><span>{formatDate(orderDateOf(chartOrders.at(-1)))}</span></div></> : <p className="py-10 text-center text-sm text-zinc-500">The API returned fewer than two dated paid orders with totals.</p>}</section>
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2"><Activity className="h-4 w-4 text-amber-600" /><div><h2 className="font-black text-zinc-950">Recent Activities</h2><p className="text-xs text-zinc-500">Activity feed</p></div></div><p className="py-8 text-center text-sm text-zinc-500">Activity records are not provided by the reports endpoints.</p></section>
    </div>
  </div>;
};

export default AdminOverview;
