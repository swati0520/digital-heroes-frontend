import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Layers3, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { createDesign, deleteDesign, getDesignById, getDesigns, updateDesign } from '../../../services/designService.js';
import { EmptyState, Modal, PageHeading, StatCard, StatusBadge, formatDate } from './AdminUi.jsx';

const inputClass = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';
const designId = design => design?._id || design?.id;
const errorMessage = (error, fallback) => error.response?.data?.message || error.message || fallback;
const blankForm = () => ({ product: '', name: '', canvasWidth: '', canvasHeight: '', canvasUnit: 'mm', printWidth: '', printHeight: '', elements: '[]', uploadedFiles: '[]', isSaved: true });
const formFromDesign = design => ({
  product: String(design.product?._id || design.product || ''),
  name: design.name || '',
  canvasWidth: String(design.canvas?.width ?? ''),
  canvasHeight: String(design.canvas?.height ?? ''),
  canvasUnit: design.canvas?.unit || 'mm',
  printWidth: String(design.printArea?.width ?? ''),
  printHeight: String(design.printArea?.height ?? ''),
  elements: JSON.stringify(design.elements || [], null, 2),
  uploadedFiles: JSON.stringify(design.uploadedFiles || [], null, 2),
  isSaved: design.isSaved !== false,
});
const parseArray = (value, label) => {
  let parsed;
  try { parsed = JSON.parse(value || '[]'); }
  catch { throw new Error(`${label} must be valid JSON.`); }
  if (!Array.isArray(parsed)) throw new Error(`${label} must be a JSON array.`);
  return parsed;
};
const toPayload = form => {
  const canvasWidth = Number(form.canvasWidth);
  const canvasHeight = Number(form.canvasHeight);
  const printWidth = Number(form.printWidth);
  const printHeight = Number(form.printHeight);
  if ([canvasWidth, canvasHeight, printWidth, printHeight].some(value => !Number.isFinite(value) || value < 1)) {
    throw new Error('Canvas and print area dimensions must all be at least 1.');
  }
  return {
    name: form.name.trim(),
    canvas: { width: canvasWidth, height: canvasHeight, unit: form.canvasUnit },
    printArea: { width: printWidth, height: printHeight },
    elements: parseArray(form.elements, 'Elements'),
    uploadedFiles: parseArray(form.uploadedFiles, 'Uploaded files'),
    isSaved: form.isSaved,
  };
};

const DesignManagement = ({ showToast }) => {
  const [designs, setDesigns] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dialog, setDialog] = useState('');
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('idle');
  const [detailsError, setDetailsError] = useState('');
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState('');
  const [mutationError, setMutationError] = useState('');

  const loadDesigns = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await getDesigns(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The designs response did not contain a design list.');
      setDesigns(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(errorMessage(error, 'Unable to load designs.'));
      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDesigns(controller.signal);
    return () => controller.abort();
  }, [loadDesigns]);

  const filteredDesigns = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return designs.filter(design => {
      const matchesText = !normalizedQuery || [design.name, design.product?.name, design.product]
        .some(value => String(value || '').toLowerCase().includes(normalizedQuery));
      return matchesText && (statusFilter === 'all' || String(design.status || 'draft').toLowerCase() === statusFilter);
    });
  }, [designs, query, statusFilter]);

  const openCreate = () => {
    setForm(blankForm());
    setEditingId(null);
    setFormError('');
    setDialog('form');
  };

  const openEdit = design => {
    setSelectedDesign(design);
    setForm(formFromDesign(design));
    setEditingId(designId(design));
    setFormError('');
    setDialog('form');
  };

  const openDetails = async design => {
    setSelectedDesign(design);
    setDialog('details');
    setDetailsStatus('loading');
    setDetailsError('');
    try {
      const result = await getDesignById(designId(design));
      if (!result?.data || typeof result.data !== 'object') throw new Error('The design details response was invalid.');
      setSelectedDesign(result.data);
      setDetailsStatus('ready');
    } catch (error) {
      setDetailsError(errorMessage(error, 'Unable to load design details.'));
      setDetailsStatus('error');
    }
  };

  const updateField = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  const handleSave = async event => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (!form.name.trim()) throw new Error('Design name is required.');
      const payload = toPayload(form);
      if (editingId) {
        await updateDesign(editingId, payload);
        showToast?.('Design updated successfully.', 'success');
      } else {
        if (!form.product.trim()) throw new Error('Product ID is required.');
        await createDesign({ ...payload, product: form.product.trim() });
        showToast?.('Design created successfully.', 'success');
      }
      setDialog('');
      setEditingId(null);
      await loadDesigns();
    } catch (error) {
      const message = errorMessage(error, 'Unable to save design.');
      setFormError(message);
      showToast?.(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDesign) return;
    setDeleting(true);
    setMutationError('');
    try {
      await deleteDesign(designId(selectedDesign));
      showToast?.('Design deleted successfully.', 'success');
      setDialog('');
      await loadDesigns();
    } catch (error) {
      const message = errorMessage(error, 'Unable to delete design.');
      setMutationError(message);
      showToast?.(message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const closeDialog = () => {
    if (saving || deleting) return;
    setDialog('');
    setMutationError('');
  };

  return <div className="space-y-6">
    <PageHeading title="Designs" description="Review and manage design records returned by the backend." actions={<button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400"><Plus className="h-4 w-4" />Create Design</button>} />
    <StatCard label="Design Records" value={loadStatus === 'ready' ? designs.length : '—'} icon={Layers3} />
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">The current backend design routes scope list, details, edits, and deletion to the signed-in account. This page displays only records returned for the current admin account.</p>

    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="grid gap-3 border-b border-zinc-200 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_200px]"><label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Search designs" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search design or product" className={`${inputClass} pl-9`} /></label><select aria-label="Filter designs by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className={inputClass}><option value="all">All statuses</option>{['draft', 'submitted', 'approved', 'archived'].map(status => <option value={status} key={status}>{status}</option>)}</select></div>
      {loadStatus === 'loading' ? <div role="status" className="py-10 text-center text-sm text-zinc-500">Loading designs…</div>
        : loadStatus === 'error' ? <div className="p-6 text-center"><p className="text-sm font-semibold text-red-700">Unable to load designs</p><p className="mt-1 text-sm text-zinc-500">{loadError}</p><button type="button" onClick={() => loadDesigns()} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400">Retry</button></div>
          : filteredDesigns.length ? <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['Design', 'Product', 'Canvas', 'Status', 'Updated', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{filteredDesigns.map((design, index) => <tr key={designId(design) || index} className="hover:bg-stone-50"><td className="px-4 py-3.5"><div className="text-sm font-semibold text-zinc-900">{design.name || 'Untitled design'}</div><div className="mt-1 font-mono text-[11px] text-zinc-400">{designId(design) || '—'}</div></td><td className="px-4 py-3.5 text-sm text-zinc-600">{design.product?.name || (typeof design.product === 'string' ? design.product : design.product?._id) || '—'}</td><td className="px-4 py-3.5 text-sm text-zinc-600">{design.canvas?.width && design.canvas?.height ? `${design.canvas.width} × ${design.canvas.height} ${design.canvas.unit || ''}` : '—'}</td><td className="px-4 py-3.5"><StatusBadge value={design.status || 'draft'} /></td><td className="px-4 py-3.5 text-sm text-zinc-600">{formatDate(design.updatedAt || design.createdAt)}</td><td className="px-4 py-3.5"><div className="flex gap-2"><button type="button" onClick={() => openDetails(design)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"><Eye className="h-3.5 w-3.5" />View</button><button type="button" onClick={() => openEdit(design)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"><Pencil className="h-3.5 w-3.5" />Edit</button><button type="button" onClick={() => { setSelectedDesign(design); setMutationError(''); setDialog('delete'); }} aria-label={`Delete ${design.name || 'design'}`} className="rounded-lg border border-red-100 p-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>
            : <EmptyState title={designs.length ? 'No designs match these filters' : 'No designs available'} description={designs.length ? 'Try changing the search or status filter.' : 'Design records will appear here when returned by the backend.'} icon={Layers3} />}
      <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">{loadStatus === 'ready' ? `Showing ${filteredDesigns.length} of ${designs.length} design records` : 'Design records are loaded from the backend.'}</div>
    </section>

    {dialog === 'details' && selectedDesign && <Modal title="Design Details" onClose={closeDialog} wide>
      {detailsStatus === 'loading' ? <div role="status" className="py-8 text-center text-sm text-zinc-500">Loading design details…</div>
        : detailsStatus === 'error' ? <div className="py-5 text-center"><p className="text-sm text-red-700">{detailsError}</p><button type="button" onClick={() => openDetails(selectedDesign)} className="mt-3 rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Retry</button></div>
          : <><dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{[['Name', selectedDesign.name], ['Product ID', selectedDesign.product?._id || selectedDesign.product], ['Status', selectedDesign.status || 'draft'], ['Saved', selectedDesign.isSaved === false ? 'No' : 'Yes'], ['Canvas', selectedDesign.canvas ? `${selectedDesign.canvas.width} × ${selectedDesign.canvas.height} ${selectedDesign.canvas.unit || ''}` : '—'], ['Print area', selectedDesign.printArea ? `${selectedDesign.printArea.width} × ${selectedDesign.printArea.height}` : '—'], ['Created', formatDate(selectedDesign.createdAt)], ['Updated', formatDate(selectedDesign.updatedAt)]].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-zinc-900">{value || '—'}</dd></div>)}</dl><div className="mt-5 grid gap-4 sm:grid-cols-2"><div><h3 className="mb-2 text-xs font-mono font-bold uppercase text-zinc-500">Elements</h3><pre className="max-h-56 overflow-auto rounded-lg bg-stone-50 p-3 text-xs">{JSON.stringify(selectedDesign.elements || [], null, 2)}</pre></div><div><h3 className="mb-2 text-xs font-mono font-bold uppercase text-zinc-500">Uploaded files</h3><pre className="max-h-56 overflow-auto rounded-lg bg-stone-50 p-3 text-xs">{JSON.stringify(selectedDesign.uploadedFiles || [], null, 2)}</pre></div></div><div className="mt-5 flex justify-end"><button type="button" onClick={() => openEdit(selectedDesign)} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400"><Pencil className="h-3.5 w-3.5" />Edit Design</button></div></>}
    </Modal>}

    {dialog === 'form' && <Modal title={editingId ? 'Edit Design' : 'Create Design'} onClose={closeDialog} wide>
      <form onSubmit={handleSave} className="space-y-4">
        {!editingId && <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Product ID<input required value={form.product} onChange={updateField('product')} className={`${inputClass} mt-1 normal-case`} placeholder="Backend product ID" /></label>}
        <label className="block text-xs font-mono font-bold uppercase text-zinc-600">Design name<input required value={form.name} onChange={updateField('name')} className={`${inputClass} mt-1 normal-case`} /></label>
        <div className="grid gap-4 sm:grid-cols-3"><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Canvas width<input required type="number" min="1" value={form.canvasWidth} onChange={updateField('canvasWidth')} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Canvas height<input required type="number" min="1" value={form.canvasHeight} onChange={updateField('canvasHeight')} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Canvas unit<select value={form.canvasUnit} onChange={updateField('canvasUnit')} className={`${inputClass} mt-1 normal-case`}>{['mm', 'cm', 'inch', 'px'].map(unit => <option key={unit}>{unit}</option>)}</select></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Print area width<input required type="number" min="1" value={form.printWidth} onChange={updateField('printWidth')} className={`${inputClass} mt-1 normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Print area height<input required type="number" min="1" value={form.printHeight} onChange={updateField('printHeight')} className={`${inputClass} mt-1 normal-case`} /></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Elements (JSON array)<textarea rows="5" value={form.elements} onChange={updateField('elements')} className={`${inputClass} mt-1 font-mono normal-case`} /></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Uploaded files (JSON array)<textarea rows="5" value={form.uploadedFiles} onChange={updateField('uploadedFiles')} className={`${inputClass} mt-1 font-mono normal-case`} /></label></div>
        <label className="flex items-center gap-2 text-sm text-zinc-700"><input type="checkbox" checked={form.isSaved} onChange={event => setForm(current => ({ ...current, isSaved: event.target.checked }))} className="h-4 w-4 accent-amber-500" />Saved design</label>
        {editingId && <p className="text-xs text-zinc-500">Product association is not editable through the current backend update controller.</p>}
        {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={closeDialog} disabled={saving} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button disabled={saving} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Design'}</button></div>
      </form>
    </Modal>}

    {dialog === 'delete' && selectedDesign && <Modal title="Delete Design?" onClose={closeDialog}>
      <p className="text-sm text-zinc-600">Delete <span className="font-semibold text-zinc-900">{selectedDesign.name || 'this design'}</span>? This action cannot be undone.</p>
      {mutationError && <p role="alert" className="mt-3 text-sm text-red-700">{mutationError}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={closeDialog} disabled={deleting} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" onClick={handleDelete} disabled={deleting} className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{deleting ? 'Deleting…' : 'Delete Design'}</button></div>
    </Modal>}
  </div>;
};

export default DesignManagement;
