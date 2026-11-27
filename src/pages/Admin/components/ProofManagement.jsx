import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Download, Eye, FileCheck2, Plus, Trash2, X } from 'lucide-react';
import { createProof, deleteProof, downloadProofFile, getProofById, getProofs, updateProof } from '../../../services/proofService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, formatDate } from './AdminUi.jsx';

const inputClass = 'w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-amber-600';
const proofId = proof => proof?._id || proof?.id;
const orderRef = proof => proof?.order?.orderNumber || proof?.order?._id || proof?.order?.id || proof?.order || proof?.orderId || '—';
const customerRef = proof => proof?.customer?.name || proof?.customer?.email || proof?.customer?._id || proof?.customer || '—';
const requestError = (error, fallback) => error.response?.data?.message || error.message || fallback;
const blankCreateForm = () => ({ orderId: '', version: '1', fileUrl: '' });

const ProofManagement = ({ user, showToast }) => {
  const [proofs, setProofs] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState('');
  const [activeProof, setActiveProof] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('idle');
  const [detailsError, setDetailsError] = useState('');
  const [createValues, setCreateValues] = useState(blankCreateForm);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [proofDownloading, setProofDownloading] = useState(false);

  const loadProofs = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getProofs(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The proofs response did not contain a proof list.');
      setProofs(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(requestError(error, 'Unable to load proofs.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadProofs(controller.signal);
    return () => controller.abort();
  }, [loadProofs]);

  const counts = useMemo(() => ({
    pending: proofs.filter(proof => proof.status === 'pending').length,
    approved: proofs.filter(proof => proof.status === 'approved').length,
    rejected: proofs.filter(proof => proof.status === 'rejected').length,
  }), [proofs]);

  const currentUserId = user?._id || user?.id;
  const canReview = proof => {
    const ownerId = proof?.customer?._id || proof?.customer?.id || proof?.customer;
    return Boolean(currentUserId && ownerId && String(ownerId) === String(currentUserId));
  };

  const openDetails = async proof => {
    setActiveProof(proof);
    setDetailsStatus('loading');
    setDetailsError('');
    setDialog('view');
    try {
      const result = await getProofById(proofId(proof));
      if (!result?.data || typeof result.data !== 'object') throw new Error('The proof details response was invalid.');
      setActiveProof(result.data);
      setDetailsStatus('ready');
    } catch (error) {
      setDetailsError(requestError(error, 'Unable to load proof details.'));
      setDetailsStatus('error');
    }
  };

  const openCreate = () => {
    setCreateValues(blankCreateForm());
    setActionError('');
    setDialog('create');
  };

  const confirmCreate = async () => {
    const version = Number(createValues.version);
    if (!createValues.orderId.trim() || !Number.isInteger(version) || version < 1 || !createValues.fileUrl.trim()) {
      setActionError('Enter an order ID, a whole-number version of at least 1, and a file URL.');
      setDialog('create');
      return;
    }
    setBusy(true);
    setActionError('');
    try {
      await createProof({ orderId: createValues.orderId.trim(), version, fileUrl: createValues.fileUrl.trim() });
      setSuccessMessage('Proof created successfully.');
      setDialog('');
      await loadProofs();
    } catch (error) {
      setActionError(requestError(error, 'Unable to create proof.'));
      setDialog('create');
    } finally {
      setBusy(false);
    }
  };

  const openApprove = proof => {
    setActiveProof(proof);
    setActionError('');
    setDialog('approve');
  };

  const confirmApprove = async () => {
    if (!activeProof) return;
    setBusy(true);
    setActionError('');
    try {
      await updateProof(proofId(activeProof), { status: 'approved', customerComment: '' });
      setSuccessMessage('Proof approved successfully.');
      setDialog('');
      setActiveProof(null);
      await loadProofs();
    } catch (error) {
      setActionError(requestError(error, 'Unable to approve proof.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!activeProof) return;
    setBusy(true);
    setActionError('');
    try {
      await deleteProof(proofId(activeProof));
      setSuccessMessage('Proof deleted successfully.');
      setDialog('');
      setActiveProof(null);
      await loadProofs();
    } catch (error) {
      setActionError(requestError(error, 'Unable to delete proof.'));
    } finally {
      setBusy(false);
    }
  };

  const closeDialog = () => { if (!busy) { setDialog(''); setActionError(''); } };
  const handleProofDownload = async () => {
    const id = proofId(activeProof);
    if (!id || proofDownloading) return;
    setProofDownloading(true);
    setDetailsError('');
    try {
      const result = await downloadProofFile(id);
      if (!(result?.blob instanceof Blob) || !result.blob.size) throw new Error('The server did not return a proof file.');
      const objectUrl = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = result.contentDisposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1] ? decodeURIComponent(result.contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)[1]) : `Proof-${id}.bin`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast?.('Proof file downloaded.', 'success');
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Unable to download proof file.';
      setDetailsError(message);
      showToast?.(message, 'error');
    } finally {
      setProofDownloading(false);
    }
  };
  const tableCell = 'px-4 py-3.5 text-sm text-zinc-700';

  return <div className="space-y-6">
    <PageHeading title="Proof Management" description="Review customer proofs and approval status." actions={<button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400"><Plus className="h-4 w-4" />Create Proof</button>} />
    {successMessage && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{successMessage}</span><button type="button" onClick={() => setSuccessMessage('')} aria-label="Dismiss success message" className="font-bold">×</button></div>}
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><StatCard label="Pending Approval" value={loadStatus === 'ready' ? counts.pending : '—'} icon={FileCheck2} /><StatCard label="Approved" value={loadStatus === 'ready' ? counts.approved : '—'} icon={Check} tone="green" /><StatCard label="Rejected" value={loadStatus === 'ready' ? counts.rejected : '—'} icon={X} tone="red" /></div>

    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"><div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">Proofs</h2><p className="text-xs text-zinc-500">{loadStatus === 'ready' ? `${proofs.length} available proof records` : 'Proof records'}</p></div>
      {loadStatus === 'loading' ? <div role="status" className="py-10 text-center text-sm text-zinc-500">Loading proof records…</div>
        : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load proofs</p><p className="mt-1 text-sm text-zinc-500">{loadError}</p><button type="button" onClick={() => loadProofs()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div>
          : proofs.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Order ID', 'Customer', 'Version', 'Submitted Date', 'Approval Status', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{proofs.map((proof, index) => <tr key={proofId(proof) || index}><td className={`${tableCell} font-mono font-bold`}>{orderRef(proof)}</td><td className={tableCell}>{customerRef(proof)}</td><td className={tableCell}>{proof.version ?? '—'}</td><td className={tableCell}>{formatDate(proof.createdAt)}</td><td className={tableCell}><StatusBadge value={proof.status} /></td><td className={tableCell}><div className="flex gap-2"><button type="button" onClick={() => openDetails(proof)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-bold"><Eye className="h-3.5 w-3.5" />View</button><button type="button" onClick={() => openApprove(proof)} disabled={proof.status !== 'pending' || !canReview(proof)} title={!canReview(proof) ? 'The backend only permits the proof owner to approve it.' : undefined} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Approve</button><button type="button" onClick={() => { setActiveProof(proof); setDialog('reject-info'); }} disabled={proof.status !== 'pending'} title="The backend does not accept rejected as an update status." className="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Reject</button><button type="button" onClick={() => { setActiveProof(proof); setActionError(''); setDialog('delete'); }} aria-label={`Delete proof for order ${orderRef(proof)}`} className="rounded-lg border border-red-100 p-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>
            : <EmptyState title="No proofs found" description="Proofs will appear here when returned by the backend." icon={FileCheck2} />}
    </section>

    {dialog === 'view' && activeProof && <Modal title={`Proof · ${orderRef(activeProof)}`} onClose={closeDialog} wide>
      {detailsStatus === 'loading' && <p role="status" className="mb-4 text-sm text-zinc-500">Loading proof details…</p>}
      {detailsStatus === 'error' && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{detailsError}</p><button type="button" onClick={() => openDetails(activeProof)} className="mt-2 underline">Retry</button></div>}
      <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">{[['Customer', customerRef(activeProof)], ['Version', activeProof.version], ['Submitted', formatDate(activeProof.createdAt)], ['Status', activeProof.status], ['Customer comment', activeProof.customerComment], ['Order ID', orderRef(activeProof)]].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words font-semibold text-zinc-900">{value || '—'}</dd></div>)}</dl>
      {activeProof.fileUrl && <button type="button" onClick={handleProofDownload} disabled={proofDownloading} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-amber-700 underline disabled:opacity-50"><Download className="h-4 w-4" />{proofDownloading ? 'Downloading proof…' : 'Download proof file'}</button>}
    </Modal>}

    {dialog === 'create' && <Modal title="Create Proof" onClose={closeDialog}><form onSubmit={event => { event.preventDefault(); setActionError(''); setDialog('confirm-create'); }} className="space-y-4"><label className="block text-xs font-mono uppercase text-zinc-600">Order ID<input required className={`${inputClass} mt-1 normal-case`} value={createValues.orderId} onChange={event => setCreateValues(current => ({ ...current, orderId: event.target.value }))} /></label><label className="block text-xs font-mono uppercase text-zinc-600">Version<input required type="number" min="1" step="1" className={`${inputClass} mt-1`} value={createValues.version} onChange={event => setCreateValues(current => ({ ...current, version: event.target.value }))} /></label><label className="block text-xs font-mono uppercase text-zinc-600">Proof File URL<input required type="text" className={`${inputClass} mt-1 normal-case`} value={createValues.fileUrl} onChange={event => setCreateValues(current => ({ ...current, fileUrl: event.target.value }))} /></label>{actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}<p className="text-xs text-zinc-500">The order must exist, and its customer is assigned to the proof by the backend.</p><div className="flex justify-end gap-2"><button type="button" onClick={closeDialog} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Review Proof</button></div></form></Modal>}

    {dialog === 'confirm-create' && <Modal title="Confirm Proof Creation" onClose={() => { if (!busy) setDialog('create'); }}><p className="text-sm text-zinc-600">Create version {createValues.version} for order <span className="font-mono font-bold text-zinc-950">{createValues.orderId}</span>?</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setDialog('create')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Back</button><button type="button" disabled={busy} onClick={confirmCreate} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{busy ? 'Creating…' : 'Confirm Create'}</button></div></Modal>}

    {dialog === 'approve' && activeProof && <Modal title="Approve proof?" onClose={closeDialog}><p className="text-sm text-zinc-600">Confirm approval for proof version {activeProof.version} on order {orderRef(activeProof)}?</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={closeDialog} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" disabled={busy} onClick={confirmApprove} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? 'Approving…' : 'Confirm'}</button></div></Modal>}

    {dialog === 'reject-info' && activeProof && <Modal title="Reject proof" onClose={closeDialog}><p className="text-sm text-zinc-600">The backend update controller does not accept the rejected status. It only accepts approved or changes-requested, and updates are scoped to the proof owner. No update request was sent.</p><div className="mt-5 flex justify-end"><button type="button" onClick={closeDialog} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Close</button></div></Modal>}

    {dialog === 'delete' && activeProof && <Modal title="Delete proof?" onClose={closeDialog}><p className="text-sm text-zinc-600">Delete proof version {activeProof.version} for order {orderRef(activeProof)}? This action cannot be undone.</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={closeDialog} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" disabled={busy} onClick={confirmDelete} className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? 'Deleting…' : 'Confirm Delete'}</button></div></Modal>}
  </div>;
};

export default ProofManagement;
