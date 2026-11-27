import { FileQuestion } from 'lucide-react';

export const PageHeading = ({ title, description, actions }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-black tracking-tight text-zinc-950 sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const StatCard = ({ label, value, icon: Icon, tone = 'amber', detail }) => {
  const toneClasses = tone === 'green' ? 'bg-emerald-50 text-emerald-700' : tone === 'blue' ? 'bg-sky-50 text-sky-700' : tone === 'red' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700';
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-zinc-500">{label}</p>
          <p className="mt-2 text-2xl font-black text-zinc-950">{value ?? '—'}</p>
          {detail && <p className="mt-1 text-xs text-zinc-500">{detail}</p>}
        </div>
        {Icon && <span className={`rounded-xl p-2.5 ${toneClasses}`}><Icon className="h-5 w-5" /></span>}
      </div>
    </div>
  );
};

const statusColors = {
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  pending: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  processing: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  production: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  rejected: 'bg-red-50 text-red-700 ring-red-600/20',
  failed: 'bg-red-50 text-red-700 ring-red-600/20',
  cancelled: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
  refunded: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  inactive: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
};

export const StatusBadge = ({ value }) => {
  if (!value) return <span className="text-zinc-400">—</span>;
  const label = String(value).replaceAll('-', ' ');
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${statusColors[label.toLowerCase()] || 'bg-zinc-100 text-zinc-700 ring-zinc-500/20'}`}>{label}</span>;
};

export const EmptyState = ({ title = 'No records found', description = 'Records will appear here when they are available.', icon: Icon = FileQuestion }) => (
  <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
    <span className="mb-4 rounded-2xl bg-amber-50 p-3 text-amber-700"><Icon className="h-7 w-7" /></span>
    <h3 className="text-base font-bold text-zinc-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-zinc-500">{description}</p>
  </div>
);

export const Modal = ({ title, onClose, children, wide = false }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
      <div className="sticky top-0 flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-4">
        <h2 className="text-lg font-black text-zinc-950">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg px-3 py-1.5 text-sm font-semibold text-zinc-500 hover:bg-zinc-100">Close</button>
      </div>
      <div className="p-5">{children}</div>
    </section>
  </div>
);

export const orderIdOf = order => order?.orderNumber || order?.id || order?._id || '—';
export const customerNameOf = order => order?.customer?.name || order?.customerName || order?.customer || '—';
export const orderDateOf = order => order?.createdAt || order?.orderDate || order?.date;
export const orderTotalOf = order => order?.pricing?.total ?? order?.totalAmount ?? order?.total;
export const orderQuantityOf = order => order?.configuration?.quantity ?? order?.qty;
export const orderStatusOf = order => order?.orderStatus || order?.status || order?.productionStage;
export const paymentStatusOf = order => order?.paymentStatus;

export const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const formatAmount = (value, currency = 'INR') => {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—';
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(value)); }
  catch { return `${currency} ${Number(value).toFixed(2)}`; }
};
