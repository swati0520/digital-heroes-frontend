import { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { fetchSiteContent, publishSiteContent, updateSiteContent } from '../../../services/siteContentApi.js';
import { PageHeading } from './AdminUi.jsx';

const responseDocument = response => response?.data?.data || response?.data || null;
const errorText = error => error.response?.data?.message || error.message || 'Site content request failed.';

export default function SiteContentManagement({ content = {}, dataStatus, refreshSiteContent }) {
  const [json, setJson] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [validationError, setValidationError] = useState('');
  const [published, setPublished] = useState(null);

  useEffect(() => {
    if (dataStatus === 'ready' && !initialized) {
      setJson(JSON.stringify(content, null, 2));
      // The public GET service returns only content, so it does not expose publication metadata.
      setPublished(null);
      setInitialized(true);
    }
  }, [content, dataStatus, initialized]);

  const parseContent = () => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Content must be a JSON object.');
      setValidationError('');
      return parsed;
    } catch (parseError) {
      setValidationError(parseError.message || 'Enter valid JSON content.');
      return null;
    }
  };

  const refreshPublicContent = async () => {
    if (refreshSiteContent) await refreshSiteContent();
    else await fetchSiteContent();
  };

  const save = async () => {
    const parsed = parseContent();
    if (!parsed) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const result = await updateSiteContent({ content: parsed });
      const doc = responseDocument(result);
      if (typeof doc?.isPublished === 'boolean') setPublished(doc.isPublished);
      await refreshPublicContent();
      setSuccess('Site content saved.');
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setBusy(false); }
  };

  const publish = async () => {
    const parsed = parseContent();
    if (!parsed) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      // Publish applies to the stored main document, so persist the editor contents first.
      await updateSiteContent({ content: parsed });
      // The publish controller ignores request data and publishes the current main content document.
      const result = await publishSiteContent();
      const doc = responseDocument(result);
      if (typeof doc?.isPublished === 'boolean') setPublished(doc.isPublished);
      await refreshPublicContent();
      setSuccess('Site content published.');
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setBusy(false); }
  };

  const retryLoad = async () => {
    setError(''); setBusy(true);
    try {
      const nextContent = await (refreshSiteContent ? refreshSiteContent() : fetchSiteContent());
      setJson(JSON.stringify(nextContent || {}, null, 2));
      setInitialized(true);
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6">
    <PageHeading title="Site Content Management" description="Edit the main website content document." actions={<span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700">{published === null ? 'Publication status unavailable' : published ? 'Published' : 'Draft'}</span>} />
    {dataStatus === 'loading' && !initialized && <p role="status" className="rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600">Loading site content…</p>}
    {dataStatus === 'unavailable' && !initialized && <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Site content could not be loaded.</span><button type="button" onClick={retryLoad} disabled={busy} className="font-bold underline">Retry</button></div>}
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    {success && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />{success}</div>}
    {(initialized || dataStatus === 'ready') && <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="border-b border-zinc-200 p-5"><h2 className="font-black text-zinc-950">Main Site Content</h2><p className="mt-1 text-sm text-zinc-500">Edit the JSON object consumed by customer-facing pages.</p></div>
      <div className="space-y-3 p-5">
        {initialized && Object.keys(content || {}).length === 0 && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No published content is currently returned by the public content endpoint. Save a content object to create or update the main document.</p>}
        <label htmlFor="site-content-json" className="block text-xs font-mono font-bold uppercase tracking-wide text-zinc-600">Content JSON</label>
        <textarea id="site-content-json" value={json} onChange={event => { setJson(event.target.value); setValidationError(''); }} rows={20} spellCheck="false" className="w-full rounded-lg border border-zinc-300 bg-zinc-950 p-4 font-mono text-xs leading-5 text-zinc-100 outline-none focus:border-amber-600" />
        {validationError && <p role="alert" className="text-sm text-red-700">{validationError}</p>}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={save} disabled={busy || dataStatus === 'loading'} className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-800 disabled:opacity-50"><Save className="h-4 w-4" />{busy ? 'Saving…' : 'Save'}</button><button type="button" onClick={publish} disabled={busy || dataStatus === 'loading'} className="rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-zinc-950 disabled:opacity-50">{busy ? 'Working…' : 'Publish'}</button></div>
      </div>
    </section>}
  </div>;
}
