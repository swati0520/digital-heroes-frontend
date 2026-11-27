import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, FileText, Pencil, Plus, Search } from 'lucide-react';
import { createInvoice, getInvoiceById, getInvoices, updateInvoice } from '../../../services/invoiceService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, formatAmount, formatDate } from './AdminUi.jsx';

const inputClass = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';
const Panel = ({ title, children }) => <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"><div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">{title}</h2></div>{children}</section>;
const invoiceId = invoice => invoice?._id || invoice?.id;
const orderRef = invoice => invoice?.order?.orderNumber || invoice?.order?._id || invoice?.order?.id || invoice?.order || '—';
const customerName = invoice => invoice?.customer?.name || invoice?.customer?.email || invoice?.customerName || '—';
const requestError = (error, fallback) => error.response?.data?.message || error.message || fallback;
const paymentStatuses = ['pending', 'paid', 'failed', 'refunded'];
const blankForm = () => ({ invoiceNumber: '', order: '', customer: '', subtotal: '', taxAmount: '0', discountAmount: '0', totalAmount: '', currency: 'INR', paymentStatus: 'pending', issuedAt: '', dueDate: '', pdfUrl: '' });
const formFromInvoice = invoice => ({
  invoiceNumber: invoice.invoiceNumber || '',
  order: String(invoice.order?._id || invoice.order?.id || invoice.order || ''),
  customer: String(invoice.customer?._id || invoice.customer?.id || invoice.customer || ''),
  subtotal: String(invoice.subtotal ?? ''),
  taxAmount: String(invoice.taxAmount ?? 0),
  discountAmount: String(invoice.discountAmount ?? 0),
  totalAmount: String(invoice.totalAmount ?? ''),
  currency: invoice.currency || 'INR',
  paymentStatus: invoice.paymentStatus || 'pending',
  issuedAt: invoice.issuedAt ? new Date(invoice.issuedAt).toISOString().slice(0, 10) : '',
  dueDate: invoice.dueDate ? new Date(invoice.dueDate).toISOString().slice(0, 10) : '',
  pdfUrl: invoice.pdfUrl || '',
});
const toPayload = form => {
  const subtotal = Number(form.subtotal);
  const taxAmount = Number(form.taxAmount);
  const discountAmount = Number(form.discountAmount);
  const totalAmount = Number(form.totalAmount);
  if (!form.invoiceNumber.trim() || !form.order.trim() || !form.customer.trim()) throw new Error('Invoice number, order ID, and customer ID are required.');
  if ([subtotal, taxAmount, discountAmount, totalAmount].some(amount => !Number.isFinite(amount) || amount < 0)) throw new Error('Invoice amounts must be valid non-negative numbers.');
  const payload = {
    invoiceNumber: form.invoiceNumber.trim(),
    order: form.order.trim(),
    customer: form.customer.trim(),
    subtotal,
    taxAmount,
    discountAmount,
    totalAmount,
    currency: form.currency.trim() || 'INR',
    paymentStatus: form.paymentStatus,
    pdfUrl: form.pdfUrl.trim() || null,
  };
  if (form.issuedAt) payload.issuedAt = form.issuedAt;
  payload.dueDate = form.dueDate || null;
  return payload;
};

const InvoiceManagement = () => {
  const [invoices, setInvoices] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dialog, setDialog] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('idle');
  const [detailsError, setDetailsError] = useState('');
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const loadInvoices = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getInvoices(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The invoices response did not contain an invoice list.');
      setInvoices(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(requestError(error, 'Unable to load invoices.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadInvoices(controller.signal);
    return () => controller.abort();
  }, [loadInvoices]);

  const filteredInvoices = useMemo(() => {
    const search = query.trim().toLowerCase();
    return invoices.filter(invoice => {
      const matchesText = !search || [invoice.invoiceNumber, orderRef(invoice), customerName(invoice)]
        .some(value => String(value || '').toLowerCase().includes(search));
      return matchesText && (statusFilter === 'all' || String(invoice.paymentStatus || '').toLowerCase() === statusFilter);
    });
  }, [invoices, query, statusFilter]);

  const openCreate = () => {
    setForm(blankForm());
    setEditingId(null);
    setFormError('');
    setDialog('form');
  };

  const openEdit = invoice => {
    setSelectedInvoice(invoice);
    setForm(formFromInvoice(invoice));
    setEditingId(invoiceId(invoice));
    setFormError('');
    setDialog('form');
  };

  const openDetails = async invoice => {
    setSelectedInvoice(invoice);
    setDetailsStatus('loading');
    setDetailsError('');
    setDialog('details');
    try {
      const result = await getInvoiceById(invoiceId(invoice));
      if (!result?.data || typeof result.data !== 'object') throw new Error('The invoice details response was invalid.');
      setSelectedInvoice(result.data);
      setDetailsStatus('ready');
    } catch (error) {
      setDetailsError(requestError(error, 'Unable to load invoice details.'));
      setDetailsStatus('error');
    }
  };

  const updateField = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  const saveInvoice = async event => {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const payload = toPayload(form);
      if (editingId) {
        await updateInvoice(editingId, payload);
        setSuccessMessage('Invoice updated successfully.');
      } else {
        await createInvoice(payload);
        setSuccessMessage('Invoice created successfully.');
      }
      setDialog('');
      setEditingId(null);
      await loadInvoices();
    } catch (error) {
      const message = requestError(error, 'Unable to save invoice.');
      setFormError(message);
    } finally {
      setBusy(false);
    }
  };

  const closeDialog = () => { if (!busy) { setDialog(''); setFormError(''); } };
  const tableCell = 'px-4 py-3.5 text-sm text-zinc-700';

  return <div className="space-y-6">
    <PageHeading title="Invoices" description="Manage invoice records from the backend." actions={<button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400"><Plus className="h-4 w-4" />Create Invoice</button>} />
    {successMessage && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{successMessage}</span><button type="button" aria-label="Dismiss success message" onClick={() => setSuccessMessage('')} className="font-bold">×</button></div>}
    <StatCard label="Available Invoices" value={loadStatus === 'ready' ? invoices.length : '—'} icon={FileText} />
    <Panel title="Invoice Records">
      <div className="grid gap-3 border-b border-zinc-100 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_200px]"><label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Search invoices" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search invoice, order, or customer" className={`${inputClass} pl-9`} /></label><select aria-label="Filter invoices by payment status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className={inputClass}><option value="all">All payment statuses</option>{paymentStatuses.map(status => <option value={status} key={status}>{status}</option>)}</select></div>
      {loadStatus === 'loading' ? <div role="status" className="py-10 text-center text-sm text-zinc-500">Loading invoices…</div>
        : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load invoices</p><p className="mt-1 text-sm text-zinc-500">{loadError}</p><button type="button" onClick={() => loadInvoices()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div>
          : filteredInvoices.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Invoice', 'Order', 'Customer', 'Issue Date', 'Amount', 'Status', 'Actions'].map(label => <th className="px-4 py-3" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{filteredInvoices.map((invoice, index) => <tr key={invoiceId(invoice) || index}><td className={`${tableCell} font-mono font-bold`}>{invoice.invoiceNumber || '—'}</td><td className={`${tableCell} font-mono`}>{orderRef(invoice)}</td><td className={tableCell}>{customerName(invoice)}</td><td className={tableCell}>{formatDate(invoice.issuedAt || invoice.createdAt)}</td><td className={tableCell}>{formatAmount(invoice.totalAmount, invoice.currency || 'INR')}</td><td className={tableCell}><StatusBadge value={invoice.paymentStatus} /></td><td className={tableCell}><div className="flex gap-2"><button type="button" onClick={() => openDetails(invoice)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"><Eye className="h-3.5 w-3.5" />View</button><button type="button" onClick={() => openEdit(invoice)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"><Pencil className="h-3.5 w-3.5" />Edit</button></div></td></tr>)}</tbody></table></div>
            : <EmptyState title={invoices.length ? 'No invoices match these filters' : 'No invoices available'} description={invoices.length ? 'Try changing the search or payment status filter.' : 'Invoices will appear here when returned by the backend.'} icon={FileText} />}
      <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">{loadStatus === 'ready' ? `Showing ${filteredInvoices.length} of ${invoices.length} invoices` : 'Invoice records are loaded from the backend.'}</div>
    </Panel>

    {dialog === 'details' && selectedInvoice && <Modal title="Invoice Details" onClose={closeDialog} wide>
      {detailsStatus === 'loading' && <p role="status" className="mb-4 text-sm text-zinc-500">Loading invoice details…</p>}
      {detailsStatus === 'error' && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{detailsError}</p><button type="button" onClick={() => openDetails(selectedInvoice)} className="mt-2 underline">Retry</button></div>}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{[['Invoice number', selectedInvoice.invoiceNumber], ['Order', orderRef(selectedInvoice)], ['Customer', customerName(selectedInvoice)], ['Subtotal', formatAmount(selectedInvoice.subtotal, selectedInvoice.currency || 'INR')], ['Tax amount', formatAmount(selectedInvoice.taxAmount, selectedInvoice.currency || 'INR')], ['Discount amount', formatAmount(selectedInvoice.discountAmount, selectedInvoice.currency || 'INR')], ['Total', formatAmount(selectedInvoice.totalAmount, selectedInvoice.currency || 'INR')], ['Payment status', selectedInvoice.paymentStatus], ['Issued', formatDate(selectedInvoice.issuedAt)], ['Due date', formatDate(selectedInvoice.dueDate)], ['PDF URL', selectedInvoice.pdfUrl]].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-zinc-900">{value || '—'}</dd></div>)}</dl>
      {selectedInvoice.pdfUrl && <a href={selectedInvoice.pdfUrl} target="_blank" rel="noreferrer" className="mt-5 inline-block text-sm font-bold text-amber-700 underline">Open invoice PDF</a>}
    </Modal>}

    {dialog === 'form' && <Modal title={editingId ? 'Edit Invoice' : 'Create Invoice'} onClose={closeDialog} wide><form onSubmit={saveInvoice} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Invoice number<input required value={form.invoiceNumber} onChange={updateField('invoiceNumber')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Order ID<input required value={form.order} onChange={updateField('order')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Customer ID<input required value={form.customer} onChange={updateField('customer')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Currency<input required value={form.currency} onChange={updateField('currency')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Subtotal<input required type="number" min="0" step="0.01" value={form.subtotal} onChange={updateField('subtotal')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Tax amount<input type="number" min="0" step="0.01" value={form.taxAmount} onChange={updateField('taxAmount')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Discount amount<input type="number" min="0" step="0.01" value={form.discountAmount} onChange={updateField('discountAmount')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Total amount<input required type="number" min="0" step="0.01" value={form.totalAmount} onChange={updateField('totalAmount')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Payment status<select value={form.paymentStatus} onChange={updateField('paymentStatus')} className={`${inputClass} mt-1 normal-case`}>{paymentStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Issue date<input type="date" value={form.issuedAt} onChange={updateField('issuedAt')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Due date<input type="date" value={form.dueDate} onChange={updateField('dueDate')} className={`${inputClass} mt-1 normal-case`} /></label>
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600 sm:col-span-2">PDF URL<input type="text" value={form.pdfUrl} onChange={updateField('pdfUrl')} className={`${inputClass} mt-1 normal-case`} /></label>
      </div>
      <p className="text-xs text-zinc-500">Order and customer must reference existing records. Each order can have only one invoice.</p>
      {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
      <div className="flex justify-end gap-2"><button type="button" disabled={busy} onClick={closeDialog} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button disabled={busy} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{busy ? 'Saving…' : editingId ? 'Save Changes' : 'Create Invoice'}</button></div>
    </form></Modal>}
  </div>;
};

export default InvoiceManagement;
