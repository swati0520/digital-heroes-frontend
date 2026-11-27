import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileArchive, FileText, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { EmptyState, Modal, PageHeading, StatCard, formatDate, orderIdOf } from './AdminUi.jsx';
import { deleteProductionFile, downloadProductionFile, getProductions, uploadProductionFile } from '../../../services/productionService.js';

const fileSize = size => size == null ? '—' : size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
const supportedExtensions = ['pdf', 'png', 'jpg', 'jpeg', 'csv', 'svg'];
const filenameFromHeader = (header, fallback) => {
  const value = header?.match(/filename\*?=(?:UTF-8''|\")?([^;\"]+)/i)?.[1]?.trim();
  if (!value) return fallback;
  try { return decodeURIComponent(value); } catch { return value; }
};
const saveBlob = (blob, filename) => {
  if (!(blob instanceof Blob) || !blob.size) throw new Error('The server did not return a file.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const errorMessage = async (error, fallback) => {
  if (error.response?.data instanceof Blob) {
    try { return JSON.parse(await error.response.data.text()).message || fallback; } catch { return fallback; }
  }
  return error.response?.data?.message || error.message || fallback;
};

const ProductionFiles = ({ content, dataStatus, showToast }) => {
  const [productions, setProductions] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState('');
  const [selectedProductionId, setSelectedProductionId] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadProductions = useCallback(async signal => {
    setLoadState('loading');
    setLoadError('');
    try {
      const result = await getProductions(signal ? { signal } : undefined);
      if (!Array.isArray(result?.data)) throw new Error('The production response did not contain a list.');
      setProductions(result.data);
      setLoadState('ready');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(error.response?.data?.message || error.message || 'Unable to load production files.');
      setLoadState('error');
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    loadProductions(controller.signal);
    return () => controller.abort();
  }, [loadProductions]);

  const files = useMemo(() => {
    const configured = Array.isArray(content?.admin?.files) ? content.admin.files : [];
    const fromProductions = productions.flatMap(production => {
      const productionFiles = Array.isArray(production.productionFiles) ? production.productionFiles : [];
      const productionId = production._id || production.id;
      const order = production.order && typeof production.order === 'object' ? production.order : {};
      return productionFiles.map(file => ({
        ...file,
        _key: file._id || file.id,
        fileId: file._id || file.id,
        productionId,
        name: file.fileName,
        createdAt: file.generatedAt,
        orderId: orderIdOf(order) || (typeof production.order === 'string' ? production.order : ''),
      }));
    });
    return [...configured, ...fromProductions].map((file, index) => ({ ...file, _key: file._key || file._id || file.id || `${file.name || file.fileName}-${index}` }));
  }, [content, productions]);
  const fileType = file => (file.type || file.mimeType || file.name?.split('.').pop() || file.fileName?.split('.').pop() || 'file').toString().toUpperCase();

  const openUpload = () => {
    setSelectedProductionId(productions[0]?._id || productions[0]?.id || '');
    setSelectedFile(null);
    setUploadError('');
    setDialog('upload');
  };

  const receiveFile = file => {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!supportedExtensions.includes(extension)) {
      setUploadError('Choose a PDF, PNG, JPEG, CSV, or SVG file.');
      setSelectedFile(null);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setUploadError('The file must be 20 MB or smaller.');
      setSelectedFile(null);
      return;
    }
    setUploadError('');
    setSelectedFile(file);
  };

  const handleUpload = async event => {
    event.preventDefault();
    if (!selectedProductionId || !selectedFile || actionBusy) return;
    setActionBusy(true);
    setUploadError('');
    try {
      const result = await uploadProductionFile(selectedProductionId, selectedFile);
      const file = result?.data;
      if (!file || !(file.id || file._id)) throw new Error('The upload response did not contain the saved file record.');
      setProductions(current => current.map(production =>
        String(production._id || production.id) === String(selectedProductionId)
          ? { ...production, productionFiles: [...(production.productionFiles || []), file] }
          : production
      ));
      setDialog('');
      showToast?.('Production file uploaded.', 'success');
    } catch (error) {
      setUploadError(error.response?.data?.message || error.message || 'Unable to upload production file.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDownload = async file => {
    if (!file.productionId || !file.fileId || actionBusy) return;
    setActionBusy(true);
    setActionError('');
    try {
      const result = await downloadProductionFile(file.productionId, file.fileId);
      saveBlob(result.blob, filenameFromHeader(result.contentDisposition, file.name || 'production-file'));
      showToast?.('Production file downloaded.', 'success');
    } catch (error) {
      const message = await errorMessage(error, 'Unable to download production file.');
      setActionError(message);
      showToast?.(message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedFile?.productionId || !selectedFile?.fileId || actionBusy) return;
    setActionBusy(true);
    setActionError('');
    try {
      const result = await deleteProductionFile(selectedFile.productionId, selectedFile.fileId);
      if (result?.success !== true) throw new Error('The backend did not confirm file deletion.');
      setProductions(current => current.map(production =>
        String(production._id || production.id) === String(selectedFile.productionId)
          ? { ...production, productionFiles: (production.productionFiles || []).filter(file => String(file._id || file.id) !== String(selectedFile.fileId)) }
          : production
      ));
      setDialog('');
      setSelectedFile(null);
      showToast?.('Production file deleted.', 'success');
    } catch (error) {
      const message = await errorMessage(error, 'Unable to delete production file.');
      setActionError(message);
      showToast?.(message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  return <div className="space-y-6">
    <PageHeading title="Production Files" description="View and manage files attached to production records." actions={<div className="flex flex-wrap gap-2"><button type="button" onClick={() => loadProductions()} disabled={loadState === 'loading'} className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-700 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button><button type="button" onClick={openUpload} disabled={!productions.length} className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400 disabled:cursor-not-allowed disabled:opacity-50"><UploadCloud className="h-4 w-4" />Upload File</button></div>} />
    {loadState === 'error' && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{loadError}</span><button type="button" onClick={() => loadProductions()} className="font-bold underline">Retry</button></div>}
    {actionError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><StatCard label="Available Files" value={loadState === 'ready' ? files.length : '—'} icon={FileArchive} /><StatCard label="PDF Files" value={loadState === 'ready' ? files.filter(file => fileType(file) === 'PDF' || fileType(file) === 'APPLICATION/PDF').length : '—'} icon={FileText} tone="red" /><StatCard label="Supported Formats" value="6" icon={FileArchive} detail="PDF · PNG · JPG · JPEG · CSV · SVG" /></div>
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">File Library</h2><p className="text-xs text-zinc-500">Files returned by production records</p></div>
      {loadState === 'loading' && !files.length ? <EmptyState title="Loading files" description="Loading production records…" icon={FileArchive} /> : files.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">{['File Name', 'Type', 'Size', 'Upload Date', 'Order', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{files.map(file => <tr key={file._key}><td className="px-4 py-3.5 text-sm font-semibold text-zinc-900">{file.name || file.fileName || 'Unnamed file'}</td><td className="px-4 py-3.5 text-xs font-mono text-zinc-600">{fileType(file)}</td><td className="px-4 py-3.5 text-sm text-zinc-600">{file.sizeLabel || fileSize(file.size)}</td><td className="px-4 py-3.5 text-sm text-zinc-600">{formatDate(file.uploadedAt || file.createdAt || file.updatedAt)}</td><td className="px-4 py-3.5 font-mono text-xs">{file.orderId || '—'}</td><td className="px-4 py-3.5"><div className="flex gap-2"><button type="button" disabled={!file.productionId || !file.fileId || actionBusy} onClick={() => handleDownload(file)} className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Download ${file.name || 'production file'}`} title={!file.productionId ? 'This file is not attached to a production record.' : undefined}><Download className="h-4 w-4" /></button><button type="button" disabled={!file.productionId || !file.fileId || actionBusy} onClick={() => { setSelectedFile(file); setActionError(''); setDialog('delete'); }} className="rounded-lg border border-red-100 p-2 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Delete ${file.name || 'production file'}`} title={!file.productionId ? 'This file is not attached to a production record.' : undefined}><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div> : <EmptyState title={loadState === 'error' || dataStatus === 'unavailable' ? 'File data unavailable' : 'No files found'} description={loadState === 'error' ? 'Production file records could not be loaded.' : dataStatus === 'unavailable' ? 'Site content file records could not be loaded.' : 'No files are attached to production records.'} icon={FileArchive} />}
    </section>

    {dialog === 'upload' && <Modal title="Upload Production File" onClose={() => { if (!actionBusy) setDialog(''); }}><form onSubmit={handleUpload} className="space-y-4"><label className="block text-xs font-mono font-bold uppercase text-zinc-600">Production record<select required value={selectedProductionId} onChange={event => setSelectedProductionId(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm normal-case">{productions.map(production => <option key={production._id || production.id} value={production._id || production.id}>Order {orderIdOf(production.order) || production.order || production._id}</option>)}</select></label><label className="block text-xs font-mono font-bold uppercase text-zinc-600">File<input required type="file" accept=".pdf,.png,.jpg,.jpeg,.csv,.svg" onChange={event => receiveFile(event.target.files?.[0])} className="mt-1 block w-full text-sm normal-case file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-2" /></label><p className="text-xs text-zinc-500">PDF, PNG, JPEG, CSV or SVG; maximum 20 MB.</p>{selectedFile && <p className="text-sm text-zinc-700">{selectedFile.name} · {fileSize(selectedFile.size)}</p>}{uploadError && <p role="alert" className="text-sm text-red-700">{uploadError}</p>}<div className="flex justify-end gap-2"><button type="button" disabled={actionBusy} onClick={() => setDialog('')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="submit" disabled={!selectedFile || !selectedProductionId || actionBusy} className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50">{actionBusy ? 'Uploading…' : 'Upload File'}</button></div></form></Modal>}
    {dialog === 'delete' && selectedFile && <Modal title="Delete production file?" onClose={() => { if (!actionBusy) setDialog(''); }}><p className="text-sm text-zinc-600">Delete {selectedFile.name || selectedFile.fileName || 'this file'} from the production record?</p>{actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={actionBusy} onClick={() => setDialog('')} className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold">Cancel</button><button type="button" disabled={actionBusy} onClick={handleDelete} className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{actionBusy ? 'Deleting…' : 'Confirm Delete'}</button></div></Modal>}
  </div>;
};

export default ProductionFiles;
