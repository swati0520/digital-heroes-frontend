import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Factory, Plus, RefreshCw, Wrench } from 'lucide-react';
import { createProduction, getProductionById, getProductions, updateProduction } from '../../../services/productionService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, formatDate, orderQuantityOf } from './AdminUi.jsx';

const WORKFLOW_STAGES = ['quote', 'order', 'artwork', 'proof', 'production', 'completed'];
const PRODUCTION_STATUSES = ['pending', 'artwork', 'proof', 'approved', 'in-production', 'completed', 'on-hold'];
const inputClass = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';
const recordId = record => record?._id || record?.id;
const orderRef = record => record?.order?.orderNumber || record?.order?._id || record?.order?.id || record?.order || record?.orderId || '—';
const statusOf = record => record?.status || record?.order?.productionStage || record?.order?.orderStatus || '';
const requestError = (error, fallback) => error.response?.data?.message || error.message || fallback;

const ProductionPipeline = ({ onOpenFiles }) => {
  const [jobs, setJobs] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [jobDetails, setJobDetails] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('idle');
  const [detailsError, setDetailsError] = useState('');
  const [dialog, setDialog] = useState('');
  const [createValues, setCreateValues] = useState({ orderId: '', notes: '' });
  const [pendingJob, setPendingJob] = useState(null);
  const [pendingStatus, setPendingStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadJobs = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getProductions(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The production response did not contain a job list.');
      setJobs(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(requestError(error, 'Unable to load production records.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadJobs(controller.signal);
    return () => controller.abort();
  }, [loadJobs]);

  const statusCounts = useMemo(() => ({
    artwork: jobs.filter(job => statusOf(job) === 'artwork').length,
    proof: jobs.filter(job => ['proof', 'approved'].includes(statusOf(job))).length,
    production: jobs.filter(job => statusOf(job) === 'in-production').length,
    completed: jobs.filter(job => statusOf(job) === 'completed').length,
  }), [jobs]);

  const openCreate = () => {
    setCreateValues({ orderId: '', notes: '' });
    setActionError('');
    setDialog('create');
  };

  const openDetails = async job => {
    setJobDetails(job);
    setDetailsStatus('loading');
    setDetailsError('');
    setDialog('details');
    try {
      const result = await getProductionById(recordId(job));
      if (!result?.data || typeof result.data !== 'object') throw new Error('The production details response was invalid.');
      setJobDetails(result.data);
      setDetailsStatus('ready');
    } catch (error) {
      setDetailsError(requestError(error, 'Unable to load production details.'));
      setDetailsStatus('error');
    }
  };

  const requestStatusChange = (job, status) => {
    if (status === statusOf(job)) return;
    setPendingJob(job);
    setPendingStatus(status);
    setActionError('');
    setDialog('confirm-status');
  };

  const confirmCreate = async event => {
    event?.preventDefault();
    if (!createValues.orderId.trim()) {
      setActionError('Order ID is required.');
      return;
    }
    setBusy(true);
    setActionError('');
    try {
      await createProduction({ orderId: createValues.orderId.trim(), notes: createValues.notes.trim() });
      setSuccessMessage('Production job created successfully.');
      setDialog('');
      await loadJobs();
    } catch (error) {
      setActionError(requestError(error, 'Unable to create production job.'));
      setDialog('create');
    } finally {
      setBusy(false);
    }
  };

  const confirmStatusUpdate = async () => {
    if (!pendingJob) return;
    setBusy(true);
    setActionError('');
    try {
      await updateProduction(recordId(pendingJob), { status: pendingStatus });
      setSuccessMessage(`Production status updated to ${pendingStatus}.`);
      setDialog('');
      setPendingJob(null);
      setPendingStatus('');
      await loadJobs();
    } catch (error) {
      setActionError(requestError(error, 'Unable to update production status.'));
    } finally {
      setBusy(false);
    }
  };

  const detailOrder = jobDetails?.order;
  const currentStatus = jobDetails ? statusOf(jobDetails) : '';
  const assigned = jobDetails?.assignedTo?.name || jobDetails?.assignedTo || '—';
  const product = detailOrder?.product?.name || detailOrder?.product || jobDetails?.product?.name || jobDetails?.productName || '—';
  const customer = detailOrder?.customer?.name || detailOrder?.customer || jobDetails?.customer?.name || jobDetails?.customer || '—';
  const detailQuantity = detailOrder?.configuration?.quantity ?? orderQuantityOf(jobDetails || {});

  return <div className="space-y-6">
    <PageHeading title="Production Pipeline" description="Track work as it moves through the production workflow." actions={<><button type="button" onClick={() => loadJobs()} disabled={loadStatus === 'loading'} className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button><button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400"><Plus className="h-4 w-4" />Create Job</button></>} />
    {successMessage && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{successMessage}</span><button type="button" onClick={() => setSuccessMessage('')} aria-label="Dismiss success message" className="font-bold">×</button></div>}

    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2"><Factory className="h-5 w-5 text-amber-600" /><div><h2 className="font-black text-zinc-950">Production Workflow</h2><p className="text-xs text-zinc-500">Order stages from production records</p></div></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{WORKFLOW_STAGES.map((stage, index) => <div key={stage} className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-stone-50 p-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950 text-xs font-bold text-amber-400">{index + 1}</span><span className="text-xs font-semibold capitalize text-zinc-700">{stage}</span></div>)}</div></section>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{['artwork', 'proof', 'production', 'completed'].map((status, index) => <StatCard key={status} label={`${status[0].toUpperCase()}${status.slice(1)} Jobs`} value={loadStatus === 'ready' ? statusCounts[status] : '—'} icon={Wrench} tone={index === 3 ? 'green' : index === 2 ? 'blue' : 'amber'} />)}</div>

    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"><div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">Production Jobs</h2><p className="text-xs text-zinc-500">{loadStatus === 'ready' ? `${jobs.length} available jobs` : 'Production job records'}</p></div>
      {loadStatus === 'loading' ? <div role="status" className="py-10 text-center text-sm text-zinc-500">Loading production records…</div>
        : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load production records</p><p className="mt-1 text-sm text-zinc-500">{loadError}</p><button type="button" onClick={() => loadJobs()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div>
          : jobs.length ? <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Order ID', 'Product', 'Customer', 'Assigned Team', 'Production Status', 'Priority', 'Due Date', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{jobs.map((job, index) => { const status = statusOf(job); const jobOrder = job.order; const jobProduct = jobOrder?.product?.name || jobOrder?.product || job.product?.name || job.productName || '—'; const jobCustomer = jobOrder?.customer?.name || jobOrder?.customer || job.customer?.name || job.customer || '—'; const assignedTo = job.assignedTo?.name || job.assignedTo || '—'; return <tr key={recordId(job) || index} className="hover:bg-stone-50"><td className="px-4 py-3.5 font-mono text-sm font-bold text-zinc-950">{orderRef(job)}</td><td className="px-4 py-3.5 text-sm text-zinc-700">{jobProduct}</td><td className="px-4 py-3.5 text-sm text-zinc-700">{jobCustomer}</td><td className="px-4 py-3.5 text-sm text-zinc-700">{assignedTo}</td><td className="px-4 py-3.5"><select aria-label={`Update status for ${orderRef(job)}`} value={status} onChange={event => requestStatusChange(job, event.target.value)} className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs capitalize">{PRODUCTION_STATUSES.map(option => <option key={option} value={option}>{option}</option>)}</select></td><td className="px-4 py-3.5"><StatusBadge value={job.priority} /></td><td className="px-4 py-3.5 text-sm text-zinc-700">{formatDate(job.dueDate || job.expectedCompletionDate)}</td><td className="px-4 py-3.5"><button type="button" onClick={() => openDetails(job)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-bold hover:border-amber-400"><Eye className="h-3.5 w-3.5" />View</button></td></tr>; })}</tbody></table></div>
            : <EmptyState title="No production jobs" description="Production jobs will appear here when records are available." icon={Factory} />}
    </section>

    {dialog === 'create' && <Modal title="Create Production Job" onClose={() => { if (!busy) setDialog(''); }}><form onSubmit={event => { event.preventDefault(); setActionError(''); setDialog('confirm-create'); }} className="space-y-4"><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Order ID<input required value={createValues.orderId} onChange={event => setCreateValues(current => ({ ...current, orderId: event.target.value }))} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Notes<textarea rows="3" value={createValues.notes} onChange={event => setCreateValues(current => ({ ...current, notes: event.target.value }))} className={`${inputClass} mt-1 normal-case`} /></label>{actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}<p className="text-xs text-zinc-500">The order must exist, and it can have only one production record.</p><div className="flex justify-end gap-2"><button type="button" onClick={() => setDialog('')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Review Job</button></div></form></Modal>}

    {dialog === 'confirm-create' && <Modal title="Confirm Production Job" onClose={() => { if (!busy) setDialog('create'); }}><p className="text-sm text-zinc-600">Create a production record for order <span className="font-mono font-bold text-zinc-950">{createValues.orderId}</span>?</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setDialog('create')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Back</button><button type="button" disabled={busy} onClick={confirmCreate} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{busy ? 'Creating…' : 'Confirm Create'}</button></div></Modal>}

    {dialog === 'confirm-status' && pendingJob && <Modal title="Confirm Status Change" onClose={() => { if (!busy) setDialog(''); }}><p className="text-sm text-zinc-600">Change order <span className="font-mono font-bold text-zinc-950">{orderRef(pendingJob)}</span> to <span className="font-semibold capitalize text-zinc-950">{pendingStatus}</span>?</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setDialog('')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" disabled={busy} onClick={confirmStatusUpdate} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{busy ? 'Updating…' : 'Confirm Update'}</button></div></Modal>}

    {dialog === 'details' && jobDetails && <Modal title={`Production Job · ${orderRef(jobDetails)}`} onClose={() => setDialog('')} wide>{detailsStatus === 'loading' && <p role="status" className="mb-4 text-sm text-zinc-500">Loading production details…</p>}{detailsStatus === 'error' && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{detailsError}</p><button type="button" onClick={() => openDetails(jobDetails)} className="mt-2 underline">Retry</button></div>}<dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">{[['Order ID', orderRef(jobDetails)], ['Product', product], ['Customer', customer], ['Quantity', detailQuantity ?? '—'], ['Status', currentStatus || '—'], ['Assigned to', assigned], ['Notes', jobDetails.notes || '—'], ['Started', formatDate(jobDetails.startedAt)], ['Completed', formatDate(jobDetails.completedAt)], ['Created', formatDate(jobDetails.createdAt)]].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words font-semibold text-zinc-900">{value}</dd></div>)}</dl><div className="mt-5"><h3 className="mb-2 text-xs font-mono font-bold uppercase text-zinc-500">Production Files</h3>{Array.isArray(jobDetails.productionFiles) && jobDetails.productionFiles.length ? <ul className="space-y-2">{jobDetails.productionFiles.map((file, index) => <li key={file._id || `${file.fileName}-${index}`} className="rounded-lg border border-zinc-200 p-3 text-sm"><span className="font-semibold">{file.fileName || '—'}</span><span className="ml-2 text-xs text-zinc-500">{file.fileType || '—'}</span>{file.fileUrl && <button type="button" onClick={onOpenFiles} className="ml-3 text-xs font-bold text-amber-700 underline">Manage and download files</button>}</li>)}</ul> : <p className="text-sm text-zinc-500">No production files on this record.</p>}</div></Modal>}
  </div>;
};

export default ProductionPipeline;
