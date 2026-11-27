import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Eye, Plus, RefreshCw, Search, ShoppingBag } from 'lucide-react';
import { getContentText } from '../../../services/siteContentApi.js';
import { updateAdminOrder, updateOrder } from '../../../services/orderService.js';
import { getOrdersReport } from '../../../services/reportService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, customerNameOf, formatAmount, formatDate, orderDateOf, orderIdOf, orderQuantityOf, orderStatusOf, orderTotalOf, paymentStatusOf } from './AdminUi.jsx';

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'completed', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const requestError = (error, fallback) => error.response?.data?.message || error.message || fallback;

const OrderManagement = ({ content, orders = [], usersList = [], divisionsState = [], dataStatus, showToast }) => {
  const text = key => getContentText(content, key);
  const [visibleOrders, setVisibleOrders] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [modal, setModal] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('idle');
  const [detailsError, setDetailsError] = useState('');
  const [editingStatus, setEditingStatus] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(0);
  const [lines, setLines] = useState([{ productId: '', quantity: 1, unitPrice: 0 }]);

  const loadOrders = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getOrdersReport(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The orders response did not contain an order list.');
      setVisibleOrders(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(requestError(error, 'Unable to load orders.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadOrders(controller.signal);
    return () => controller.abort();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => visibleOrders.filter(order => {
    const id = String(orderIdOf(order)).toLowerCase();
    const customer = String(customerNameOf(order)).toLowerCase();
    const orderStatus = String(orderStatusOf(order) || '').toLowerCase();
    const paymentStatus = String(paymentStatusOf(order) || '').toLowerCase();
    return (!query || id.includes(query.toLowerCase()) || customer.includes(query.toLowerCase()))
      && (orderFilter === 'all' || orderStatus === orderFilter)
      && (paymentFilter === 'all' || paymentStatus === paymentFilter);
  }), [visibleOrders, query, orderFilter, paymentFilter]);

  const total = line => Number(line.quantity || 0) * Number(line.unitPrice || 0);
  const subtotal = lines.reduce((sum, line) => sum + total(line), 0);
  const calculatedTotal = Math.max(0, subtotal - Number(discount || 0)) * (1 + Number(taxRate || 0) / 100);
  const countStatus = status => visibleOrders.filter(order => String(orderStatusOf(order) || '').toLowerCase() === status).length;
  const knownTotals = visibleOrders.map(orderTotalOf).filter(value => value != null && Number.isFinite(Number(value)));
  const currency = visibleOrders.find(order => order?.pricing?.currency || order?.currency)?.pricing?.currency || visibleOrders.find(order => order?.currency)?.currency || 'INR';

  const refresh = () => {
    setQuery('');
    setOrderFilter('all');
    setPaymentFilter('all');
    loadOrders();
  };

  const openDetails = order => {
    setSelectedOrder(order);
    setModal('details');
    setDetailsStatus('ready');
    setDetailsError('');
  };

  const openNotesEditor = () => {
    setNotes(selectedOrder?.notes || '');
    setNotesError('');
    setModal('notes');
  };

  const saveNotes = async event => {
    event.preventDefault();
    if (!selectedOrder) return;
    setSavingNotes(true);
    setNotesError('');
    try {
      await updateOrder(selectedOrder._id || selectedOrder.id, { notes });
      showToast?.('Order notes updated.', 'success');
      setModal('');
      await loadOrders();
    } catch (error) {
      const message = requestError(error, 'Unable to update order notes.');
      setNotesError(message);
      showToast?.(message, 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const addLine = () => setLines(current => [...current, { productId: '', quantity: 1, unitPrice: 0 }]);
  const updateLine = (index, patch) => setLines(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
  const removeLine = index => setLines(current => current.length > 1 ? current.filter((_, lineIndex) => lineIndex !== index) : current);

  const openCreate = () => {
    setCustomerId('');
    setShippingAddress('');
    setNotes('');
    setDiscount(0);
    setTaxRate(0);
    setLines([{ productId: '', quantity: 1, unitPrice: 0 }]);
    setModal('create');
  };

  const handleCreate = event => {
    event.preventDefault();
    showToast('Order creation is a UI preview. No order was submitted or added to the records.', 'warning');
    setModal('');
  };

  const saveStatus = async event => {
    event.preventDefault();
    if (!selectedOrder) return;
    setSavingStatus(true);
    setStatusError('');
    try {
      const result = await updateAdminOrder(selectedOrder._id || selectedOrder.id, { orderStatus: editingStatus });
      if (!result?.data) throw new Error('The updated order was not returned by the backend.');
      const updated = { ...selectedOrder, ...result.data, customer: selectedOrder.customer, product: selectedOrder.product };
      setVisibleOrders(current => current.map(order => orderIdOf(order) === orderIdOf(selectedOrder) ? updated : order));
      setSelectedOrder(updated);
      showToast?.('Order status updated.', 'success');
      setModal('');
    } catch (error) {
      const message = requestError(error, 'Unable to update order status.');
      setStatusError(message);
      showToast?.(message, 'error');
    } finally {
      setSavingStatus(false);
    }
  };

  const tableCell = 'px-4 py-3.5 align-middle text-sm text-zinc-700';
  const inputClass = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';

  return (
    <div className="space-y-6">
      <PageHeading title="Orders" description="Manage and track customer orders." actions={<>
        <button onClick={refresh} disabled={loadStatus === 'loading'} className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400 hover:bg-zinc-800"><Plus className="h-4 w-4" />Create Order</button>
      </>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Orders" value={visibleOrders.length || '—'} icon={ClipboardList} />
        <StatCard label="Pending Orders" value={visibleOrders.length ? countStatus('pending') : '—'} icon={ShoppingBag} />
        <StatCard label="In Production" value={visibleOrders.length ? visibleOrders.filter(order => ['production', 'processing'].includes(String(orderStatusOf(order) || '').toLowerCase())).length : '—'} icon={RefreshCw} tone="blue" />
        <StatCard label="Completed Orders" value={visibleOrders.length ? countStatus('completed') : '—'} icon={ClipboardList} tone="green" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-zinc-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by order ID or customer" className={`${inputClass} pl-9`} /></div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:w-auto">
            <select aria-label="Filter by order status" value={orderFilter} onChange={event => setOrderFilter(event.target.value)} className={inputClass}><option value="all">All Order Statuses</option>{ORDER_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}</select>
            <select aria-label="Filter by payment status" value={paymentFilter} onChange={event => setPaymentFilter(event.target.value)} className={inputClass}><option value="all">All Payment Statuses</option>{PAYMENT_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}</select>
          </div>
        </div>
        {loadStatus === 'loading' ? <EmptyState title="Loading orders" description="Loading orders from the backend…" icon={ClipboardList} /> : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load orders</p><p className="mt-1 text-sm text-zinc-500">{loadError || (dataStatus === 'unavailable' ? text('states.backendUnavailable') : 'Please try again.')}</p><button type="button" onClick={() => loadOrders()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div> : filteredOrders.length === 0 ? (
          <EmptyState title={query || orderFilter !== 'all' || paymentFilter !== 'all' ? 'No matching orders' : 'No orders available'} description={query || orderFilter !== 'all' || paymentFilter !== 'all' ? 'Try changing the search or filters.' : 'Customer orders will appear here once records are available.'} icon={ClipboardList} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left">
              <thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase tracking-wider text-zinc-300"><th className="px-4 py-3">Order ID</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Order Date</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Total Amount</th><th className="px-4 py-3">Payment Status</th><th className="px-4 py-3">Order Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-zinc-100">{filteredOrders.map((order, index) => {
                const id = orderIdOf(order);
                const items = Array.isArray(order.items) ? order.items.map(item => item.product?.name || item.productName || item.name).filter(Boolean).join(', ') : order.product?.name || order.productName || order.division || '—';
                return <tr key={order._id || order.id || id || index} className="hover:bg-stone-50"><td className={`${tableCell} font-mono font-bold text-zinc-950`}>{id}</td><td className={tableCell}><div className="font-semibold text-zinc-900">{customerNameOf(order)}</div>{order.customer?.email && <div className="text-xs text-zinc-400">{order.customer.email}</div>}</td><td className={tableCell}>{formatDate(orderDateOf(order))}</td><td className={`${tableCell} max-w-[220px] truncate`} title={items}>
                  {items}{orderQuantityOf(order) ? ` · ${orderQuantityOf(order)} pcs` : ''
                  }</td><td className={`${tableCell} font-semibold text-zinc-950`}>{formatAmount(orderTotalOf(order), order?.pricing?.currency || order?.currency || currency)}</td><td className={tableCell}><StatusBadge value={paymentStatusOf(order)} /></td><td className={tableCell}><StatusBadge value={orderStatusOf(order)} /></td><td className={`${tableCell} text-right`}><div className="inline-flex gap-2"><button onClick={() => openDetails(order)} title="View order details" className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:border-amber-400 hover:text-amber-700"><Eye className="h-4 w-4" /></button><button onClick={() => { setSelectedOrder(order); setEditingStatus(String(orderStatusOf(order) || 'pending').toLowerCase()); setStatusError(''); setModal('status'); }} className="rounded-lg bg-zinc-950 px-3 py-2 text-[11px] font-bold text-white hover:bg-zinc-800">Edit Status</button></div></td></tr>;
              })}</tbody>
            </table>
          </div>
        )}
        <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">Showing {filteredOrders.length} of {visibleOrders.length} available orders{knownTotals.length ? ` · ${knownTotals.length} recorded amounts` : ''}</div>
      </section>

      {modal === 'details' && selectedOrder && <Modal title={`Order ${orderIdOf(selectedOrder)}`} onClose={() => setModal('')}>
        {detailsStatus === 'loading' && <p role="status" className="mb-4 text-sm text-zinc-500">Loading order details from the backend…</p>}
        {detailsStatus === 'error' && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{detailsError}</p><button type="button" onClick={() => openDetails(selectedOrder)} className="mt-2 underline">Retry</button></div>}
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{[['Customer', customerNameOf(selectedOrder)], ['Date', formatDate(orderDateOf(selectedOrder))], ['Order status', orderStatusOf(selectedOrder) || '—'], ['Payment status', paymentStatusOf(selectedOrder) || '—'], ['Product', selectedOrder.product?.name || selectedOrder.productName || selectedOrder.product || '—'], ['Total', formatAmount(orderTotalOf(selectedOrder), selectedOrder.pricing?.currency || selectedOrder.currency || currency)], ['Quantity', orderQuantityOf(selectedOrder) ?? '—'], ['Notes', selectedOrder.notes || '—']].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-zinc-900">{value}</dd></div>)}</dl>
        <div className="mt-5 flex justify-end"><button type="button" onClick={openNotesEditor} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Edit Notes</button></div>
      </Modal>}

      {modal === 'status' && selectedOrder && <Modal title="Edit Order Status" onClose={() => { if (!savingStatus) setModal(''); }}><form onSubmit={saveStatus} className="space-y-4"><label className="block text-sm font-semibold text-zinc-700">Order status<select disabled={savingStatus} className={`${inputClass} mt-1`} value={editingStatus} onChange={event => setEditingStatus(event.target.value)}>{ORDER_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}</select></label><p className="text-xs text-zinc-500">The backend validates allowed status transitions.</p>{statusError && <p role="alert" className="text-sm text-red-700">{statusError}</p>}<div className="flex justify-end gap-2"><button type="button" disabled={savingStatus} onClick={() => setModal('')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button disabled={savingStatus} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{savingStatus ? 'Saving…' : 'Save Status'}</button></div></form></Modal>}

      {modal === 'notes' && selectedOrder && <Modal title="Update Order Notes" onClose={() => { if (!savingNotes) setModal('details'); }}><form onSubmit={saveNotes} className="space-y-4"><label className="block text-sm font-semibold text-zinc-700">Notes<textarea rows="4" value={notes} onChange={event => setNotes(event.target.value)} className={`${inputClass} mt-1`} /></label><p className="text-xs text-zinc-500">The backend update endpoint accepts notes only.</p>{notesError && <p role="alert" className="text-sm text-red-700">{notesError}</p>}<div className="flex justify-end gap-2"><button type="button" disabled={savingNotes} onClick={() => setModal('details')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button disabled={savingNotes} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{savingNotes ? 'Saving…' : 'Save Notes'}</button></div></form></Modal>}

      {modal === 'create' && <Modal title="Create Order" onClose={() => setModal('')} wide><form onSubmit={handleCreate} className="space-y-5">
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">This multi-product form remains a preview. The current backend accepts one product per order, requires an order number and product configuration, and assigns the order to the signed-in account rather than the selected customer.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><label className="text-xs font-mono uppercase text-zinc-600">Customer<select required value={customerId} onChange={event => setCustomerId(event.target.value)} className={`${inputClass} mt-1 normal-case` }><option value="">Select customer</option>{usersList.map(user => <option key={user._id || user.id} value={user._id || user.id}>{user.name} · {user.email}</option>)}</select>{!usersList.length && <span className="mt-1 block normal-case text-amber-700">Customer options are not available in the current data.</span>}</label><label className="text-xs font-mono uppercase text-zinc-600">Shipping Address<textarea value={shippingAddress} onChange={event => setShippingAddress(event.target.value)} rows="2" className={`${inputClass} mt-1 normal-case`} /></label></div>


        <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-bold text-zinc-900">Products</h3><button type="button" onClick={addLine} className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-bold hover:bg-zinc-50"><Plus className="h-3.5 w-3.5" />Add product</button></div>
          {lines.map((line, index) => <div key={index} className="grid grid-cols-1 items-end gap-3 rounded-xl border border-zinc-200 p-3 sm:grid-cols-12"><label className="text-xs font-mono uppercase text-zinc-600 sm:col-span-5">Product<select value={line.productId} onChange={event => { const product = divisionsState.find(item => item.id === event.target.value); updateLine(index, { productId: event.target.value, unitPrice: Number(product?.startingPrice) || 0 }); }} className={`${inputClass} mt-1 normal-case`}><option value="">Select product</option>{divisionsState.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label><label className="text-xs font-mono uppercase text-zinc-600 sm:col-span-2">Quantity<input min="1" type="number" value={line.quantity} onChange={event => updateLine(index, { quantity: Number(event.target.value) })} className={`${inputClass} mt-1`} /></label><label className="text-xs font-mono uppercase text-zinc-600 sm:col-span-3">Unit Price<input min="0" type="number" step="0.01" value={line.unitPrice} onChange={event => updateLine(index, { unitPrice: Number(event.target.value) })} className={`${inputClass} mt-1`} /></label><div className="flex items-center justify-between sm:col-span-2"><span className="text-sm font-bold">{formatAmount(total(line))}</span><button type="button" onClick={() => removeLine(index)} aria-label="Remove product" className="px-2 py-2 text-xs font-bold text-red-700">Remove</button></div></div>)}
          {!divisionsState.length && <p className="text-xs text-amber-700">Product options are unavailable in the current Site Content data.</p>}
        </div>


        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><label className="text-xs font-mono uppercase text-zinc-600">Discount<input min="0" type="number" step="0.01" value={discount} onChange={event => setDiscount(Number(event.target.value))} className={`${inputClass} mt-1`} /></label><label className="text-xs font-mono uppercase text-zinc-600">Tax (%)<input min="0" type="number" step="0.01" value={taxRate} onChange={event => setTaxRate(Number(event.target.value))} className={`${inputClass} mt-1`} /></label><div className="rounded-xl bg-zinc-950 p-3 text-white"><div className="text-[10px] font-mono uppercase text-zinc-400">Estimated Total</div><div className="mt-1 text-xl font-black text-amber-400">{formatAmount(calculatedTotal)}</div></div></div>


        <label className="block text-xs font-mono uppercase text-zinc-600">Order Notes<textarea value={notes} onChange={event => setNotes(event.target.value)} rows="3" className={`${inputClass} mt-1 normal-case`} /></label>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setModal('')} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-xs font-bold">Cancel</button><button className="rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-bold text-amber-400">Create Order</button></div>
      </form></Modal>}
    </div>
  );
};

export default OrderManagement;
