import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Eye, FileText, Layers, MessageSquare, Package, RefreshCw, Sparkles, Trash2, User } from 'lucide-react';
import { getContentText } from '../../services/siteContentApi.js';
import { getProfile, updateProfile } from '../../services/authService.js';
import { getDesigns, deleteDesign } from '../../services/designService.js';
import { createOrder, getOrders } from '../../services/orderService.js';
import { getProofs, updateProof } from '../../services/proofService.js';
import { getPayments, createPayment, simulateMockPayment } from '../../services/paymentService.js';
import { getNotifications, markAsRead, deleteNotification } from '../../services/notificationService.js';
import { downloadInvoicePdf, getInvoiceById, getInvoices } from '../../services/invoiceService.js';
import { downloadProofFile } from '../../services/proofService.js';

const requestError = (error, fallback) => error?.response?.data?.message || error?.message || fallback;
const asList = result => {
  if (!Array.isArray(result?.data)) throw new Error('The backend response did not contain a list.');
  return result.data;
};
const recordId = record => record?._id || record?.id || '';
const makeOrderNumber = () => `DH-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
const EMPTY_LIST = [];
const filenameFromHeader = (header, fallback) => {
  const value = header?.match(/filename\*?=(?:UTF-8''|\")?([^;\"]+)/i)?.[1]?.trim();
  if (!value) return fallback;
  try { return decodeURIComponent(value); } catch { return value; }
};
const triggerBlobDownload = (blob, filename) => {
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
const downloadError = async (error, fallback) => {
  if (error.response?.data instanceof Blob) {
    try {
      const payload = JSON.parse(await error.response.data.text());
      return payload.message || fallback;
    } catch { return fallback; }
  }
  return requestError(error, fallback);
};

const Customer = ({content, products = EMPTY_LIST, productsStatus, user = {}, navigate, navigateToDivision, navigateToDesign, showToast, initialTab = 'proofs' }) => {
  const text = key => getContentText(content, key);

  const [activeTab, setActiveTab] = useState(initialTab); // proofs | orders | designs | invoices | profile
  useEffect(() => setActiveTab(initialTab), [initialTab]);
  const [revisionText, setRevisionText] = useState({});
  const [activeRevisionId, setActiveRevisionId] = useState(null);
  const [profile, setProfile] = useState(user);
  const [profileForm, setProfileForm] = useState({ name: user.name || '', company: user.company || '', phone: user.phone || '', address: typeof user.address === 'string' ? user.address : '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [orders, setOrders] = useState([]);
  const [savedDesigns, setSavedDesigns] = useState([]);
  const [proofs, setProofs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [invoiceDetails, setInvoiceDetails] = useState(null);
  const [invoiceDetailsState, setInvoiceDetailsState] = useState('idle');
  const [invoiceDetailsError, setInvoiceDetailsError] = useState('');
  const [busyInvoiceId, setBusyInvoiceId] = useState('');
  const [busyProofFileId, setBusyProofFileId] = useState('');
  const [loadState, setLoadState] = useState({ profile: 'loading', orders: 'loading', designs: 'loading', proofs: 'loading', payments: 'loading', notifications: 'loading', invoices: 'loading' });
  const [loadErrors, setLoadErrors] = useState({});
  const [busyPaymentId, setBusyPaymentId] = useState('');
  const [busyNotificationId, setBusyNotificationId] = useState('');

  useEffect(() => {
    if (!profile) return;
    setProfileForm({
      name: profile.name || '',
      company: profile.company || '',
      phone: profile.phone || '',
      address: typeof profile.address === 'string' ? profile.address : profile.address && typeof profile.address === 'object' ? Object.values(profile.address).filter(Boolean).join(', ') : '',
    });
  }, [profile]);

  useEffect(() => {
    if (productsStatus === 'loading') return undefined;
    let active = true;
    const productsPromise = Promise.resolve(products);
    const load = async (key, request, save, fallback) => {
      try {
        const result = await request();
        let value = key === 'profile' ? result?.data : asList(result);
        if (key === 'profile' && (!value || typeof value !== 'object' || !value.role)) throw new Error('The profile response was invalid.');
        if (key === 'orders' || key === 'proofs' || key === 'designs') {
          const products = await productsPromise;
          const productById = new Map(products.map(product => [recordId(product), product]));
          value = value.map(record => {
            if (key === 'orders') {
              const productId = typeof record.product === 'object' ? recordId(record.product) : record.product;
              return { ...record, product: productById.get(String(productId)) || record.product };
            }
            if (key === 'designs') {
              const productId = typeof record.product === 'object' ? recordId(record.product) : record.product;
              return { ...record, product: productById.get(String(productId)) || record.product };
            }
            const order = record.order && typeof record.order === 'object' ? record.order : {};
            const productId = typeof order.product === 'object' ? recordId(order.product) : order.product;
            return { ...record, order: { ...order, product: productById.get(String(productId)) || order.product } };
          });
        }
        if (key === 'orders') value = value.map(order => {
          const config = order.configuration || {};
          const size = config.size || {};
          const product = order.product && typeof order.product === 'object' ? order.product : {};
          return { ...order, id: order.orderNumber || recordId(order), date: order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '', division: product.division || '', productionStage: order.productionStage || order.orderStatus || '', productName: product.name || '', specs: [config.material, size.width && size.height ? `${size.width} × ${size.height} ${size.unit || ''}` : ''].filter(Boolean).join(' · '), qty: config.quantity, total: order.pricing?.total, currency: order.pricing?.currency || 'INR' };
        });
        if (key === 'designs') value = value.map(design => {
          const productId = typeof design.product === 'object' ? recordId(design.product) : design.product;
          const product = design.product && typeof design.product === 'object' ? design.product : {};
          return { ...design, id: recordId(design), dimensions: design.canvas ? `${design.canvas.width} × ${design.canvas.height} ${design.canvas.unit || ''}` : '', elementsCount: Array.isArray(design.elements) ? design.elements.length : 0, previewBg: '#f4f4f5', previewAccent: '#18181b', previewTitle: design.name, previewSubtitle: design.status || '', divisionName: product.division || '', divisionId: productId, updatedAt: design.updatedAt ? new Date(design.updatedAt).toLocaleDateString() : '' };
        });
        if (!active) return;
        save(value);
        setLoadState(current => ({ ...current, [key]: 'ready' }));
      } catch (error) {
        if (!active) return;
        setLoadErrors(current => ({ ...current, [key]: requestError(error, fallback) }));
        setLoadState(current => ({ ...current, [key]: 'error' }));
      }
    };

    load('profile', getProfile, setProfile, 'Unable to load your profile.');
    load('orders', getOrders, setOrders, 'Unable to load your orders.');
    load('designs', getDesigns, setSavedDesigns, 'Unable to load your saved designs.');
    load('proofs', getProofs, setProofs, 'Unable to load your proofs.');
    load('payments', getPayments, setPayments, 'Unable to load your payments.');
    load('notifications', getNotifications, setNotifications, 'Unable to load your notifications.');
    load('invoices', getInvoices, setInvoices, 'Unable to load your invoices.');
    return () => { active = false; };
  }, [products, productsStatus]);

  const activeProofOrders = proofs.map(proof => {
    const order = proof.order && typeof proof.order === 'object' ? proof.order : {};
    const product = order.product && typeof order.product === 'object' ? order.product : {};
    const configuration = order.configuration || {};
    const size = configuration.size || {};
    return {
      ...proof,
      id: recordId(proof),
      orderId: order.orderNumber || recordId(order),
      proofStatus: proof.status,
      proofVersion: proof.version,
      proofSpecifications: proof.status,
      proofFileName: proof.fileUrl,
      proofNotes: proof.customerComment || '',
      productName: product.name || 'Product',
      qty: configuration.quantity,
      division: product.division || '',
      specs: [configuration.material, size.width && size.height ? `${size.width} × ${size.height} ${size.unit || ''}` : ''].filter(Boolean).join(' · '),
    };
  });

  const handleApproveProof = async proofId => {
    try {
      const result = await updateProof(proofId, { status: 'approved', customerComment: '' });
      if (!result?.data) throw new Error('The updated proof was not returned by the backend.');
      setProofs(current => current.map(proof => recordId(proof) === proofId ? result.data : proof));
    } catch (error) {
      showToast(requestError(error, text('states.backendUnavailable')), 'error');
    }
  };

  const handleSubmitRevision = async proofId => {
    const note = revisionText[proofId];
    if (!note || !note.trim()) return;
    try {
      const result = await updateProof(proofId, { status: 'changes-requested', customerComment: note.trim() });
      if (!result?.data) throw new Error('The updated proof was not returned by the backend.');
      setProofs(current => current.map(proof => recordId(proof) === proofId ? result.data : proof));
      setActiveRevisionId(null);
    } catch (error) {
      showToast(requestError(error, text('states.backendUnavailable')), 'error');
    }
  };

  const handleReorder = async order => {
    const productId = typeof order.product === 'object' ? recordId(order.product) : order.product;
    if (!productId || !order.configuration || !order.pricing) {
      showToast('This order does not contain the configuration required to reorder.', 'error');
      return;
    }
    try {
      const payload = {
        orderNumber: makeOrderNumber(),
        product: productId,
        configuration: order.configuration,
        pricing: order.pricing,
        notes: order.notes || '',
      };
      const result = await createOrder(payload);
      const created = result?.data;
      if (!created) throw new Error('The new order was not returned by the backend.');
      const product = typeof order.product === 'object' ? order.product : null;
      const config = created.configuration || {};
      const size = config.size || {};
      const displayOrder = {
        ...created,
        product,
        id: created.orderNumber || recordId(created),
        date: created.createdAt ? new Date(created.createdAt).toLocaleDateString() : '',
        division: product?.division || '',
        productionStage: created.productionStage || created.orderStatus || '',
        productName: product?.name || '',
        specs: [config.material, size.width && size.height ? `${size.width} × ${size.height} ${size.unit || ''}` : ''].filter(Boolean).join(' · '),
        qty: config.quantity,
        total: created.pricing?.total,
        currency: created.pricing?.currency || 'INR',
      };
      setOrders(current => [displayOrder, ...current]);
      showToast('Order placed again.', 'success');
    } catch (error) {
      showToast(requestError(error, 'Unable to reorder this item.'), 'error');
    }
  };

  const handleDeleteDesign = async design => {
    try {
      await deleteDesign(recordId(design));
      setSavedDesigns(current => current.filter(item => recordId(item) !== recordId(design)));
      showToast('Design deleted.', 'success');
    } catch (error) {
      showToast(requestError(error, 'Unable to delete design.'), 'error');
    }
  };

  const handleProfileSubmit = async event => {
    event.preventDefault();
    setProfileSaving(true);
    try {
      const result = await updateProfile({
        name: profileForm.name.trim(),
        company: profileForm.company.trim(),
        phone: profileForm.phone.trim(),
        address: profileForm.address.trim(),
      });
      const updatedProfile = result?.data;
      if (!updatedProfile || typeof updatedProfile !== 'object') throw new Error('The updated profile was not returned by the backend.');
      setProfile(updatedProfile);
      showToast('Profile updated.', 'success');
    } catch (error) {
      showToast(requestError(error, 'Unable to update your profile.'), 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePayment = async order => {
    const orderId = recordId(order);
    if (!orderId || busyPaymentId) return;
    if (!import.meta.env.DEV) {
      showToast('Mock payments are disabled in production and no live payment gateway is configured.', 'warning');
      return;
    }
    setBusyPaymentId(orderId);
    try {
      const created = await createPayment({ orderId, paymentGateway: 'mock' });
      let payment = created?.data;
      if (!payment?._id && !payment?.id) throw new Error('The payment response did not include a payment record.');
      setPayments(current => [payment, ...current.filter(item => recordId(item) !== recordId(payment))]);
      const simulated = await simulateMockPayment(recordId(payment), 'success');
      if (!simulated?.data) throw new Error('The updated payment was not returned by the backend.');
      payment = simulated.data;
      setPayments(current => current.map(item => recordId(item) === recordId(payment) ? payment : item));
      if (String(payment.status).toLowerCase() === 'success') {
        setOrders(current => current.map(item => recordId(item) === orderId ? { ...item, paymentStatus: 'paid' } : item));
        showToast('Mock payment confirmed by the backend. No real charge was made.', 'success');
      } else {
        setOrders(current => current.map(item => recordId(item) === orderId ? { ...item, paymentStatus: payment.status || 'pending' } : item));
        showToast(`Mock payment was ${payment.status || 'not confirmed'}.`, 'error');
      }
    } catch (error) {
      showToast(requestError(error, 'Unable to create payment.'), 'error');
    } finally {
      setBusyPaymentId('');
    }
  };

  const handleNotificationRead = async notification => {
    const id = recordId(notification);
    setBusyNotificationId(id);
    try {
      const result = await markAsRead(id);
      if (!result?.data) throw new Error('The updated notification was not returned by the backend.');
      setNotifications(current => current.map(item => recordId(item) === id ? result.data : item));
    } catch (error) {
      showToast(requestError(error, 'Unable to mark notification as read.'), 'error');
    } finally {
      setBusyNotificationId('');
    }
  };

  const handleNotificationDelete = async notification => {
    const id = recordId(notification);
    setBusyNotificationId(id);
    try {
      await deleteNotification(id);
      setNotifications(current => current.filter(item => recordId(item) !== id));
    } catch (error) {
      showToast(requestError(error, 'Unable to delete notification.'), 'error');
    } finally {
      setBusyNotificationId('');
    }
  };

  const handleViewInvoice = async invoice => {
    const id = recordId(invoice);
    if (!id) return;
    setInvoiceDetails(null);
    setInvoiceDetailsError('');
    setInvoiceDetailsState('loading');
    try {
      const result = await getInvoiceById(id);
      if (!result?.data || typeof result.data !== 'object') throw new Error('The invoice details response was invalid.');
      setInvoiceDetails(result.data);
      setInvoiceDetailsState('ready');
    } catch (error) {
      setInvoiceDetailsError(requestError(error, 'Unable to load this invoice.'));
      setInvoiceDetailsState('error');
    }
  };

  const handleDownloadInvoice = async invoice => {
    const id = recordId(invoice);
    if (!id || busyInvoiceId) return;
    setBusyInvoiceId(id);
    try {
      const result = await downloadInvoicePdf(id);
      const safeNumber = String(invoice.invoiceNumber || id).replace(/[\\/:*?\"<>|]+/g, '-');
      const filename = filenameFromHeader(result.contentDisposition, `Invoice-${safeNumber}.pdf`);
      triggerBlobDownload(result.blob, filename);
      showToast('Invoice PDF downloaded.', 'success');
    } catch (error) {
      showToast(await downloadError(error, 'Unable to download this invoice.'), 'error');
    } finally {
      setBusyInvoiceId('');
    }
  };

  const handleDownloadProof = async proof => {
    const id = proof.id || recordId(proof);
    if (!id || busyProofFileId) return;
    setBusyProofFileId(id);
    try {
      const result = await downloadProofFile(id);
      triggerBlobDownload(result.blob, filenameFromHeader(result.contentDisposition, `Proof-${id}.bin`));
      showToast('Proof file downloaded.', 'success');
    } catch (error) {
      showToast(await downloadError(error, 'Unable to download this proof.'), 'error');
    } finally {
      setBusyProofFileId('');
    }
  };

  const tabs = [
    { id: 'proofs', key: 'customer.tabs.proofs', icon: Eye, count: loadState.proofs === 'ready' ? activeProofOrders.length : null },
    { id: 'orders', key: 'customer.tabs.orders', icon: Package, count: loadState.orders === 'ready' ? orders.length : null },
    { id: 'designs', key: 'customer.tabs.designs', icon: Layers, count: loadState.designs === 'ready' ? savedDesigns.length : null },
    { id: 'invoices', key: 'customer.tabs.invoices', icon: FileText },
    { id: 'profile', key: 'customer.tabs.profile', icon: User }
  ];

  return (
    <div className="bg-stone-100 min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Customer Portal Header */}
        <div className="bg-zinc-950 text-white rounded-2xl p-6 sm:p-8 mb-8 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-amber-500 text-zinc-950 font-bold">
                {text('customer.portalBadge')}
              </span>
              <span className="text-xs font-mono text-zinc-400">{profile?.tier || text('states.unavailable')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black mt-2">{profile?.company || profile?.name || text('customer.profileNotConfigured')}</h1>
            <p className="text-xs text-zinc-400 font-mono mt-1">
              {text('customer.accountLead')}: {profile?.name || text('states.unavailable')} • {profile?.email || text('states.unavailable')}
            </p>
          </div>

          <div className="text-xs font-mono text-zinc-300">{loadState.orders === 'ready' ? `${orders.length} total orders` : loadState.orders === 'error' ? 'Order count unavailable' : 'Loading order count…'}</div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate('designer')}
              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {text('customer.newDesign')}
            </button>
            <button
              onClick={() => navigate('catalog')}
              className="px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs uppercase tracking-wider border border-zinc-700"
            >
              {text('customer.newQuote')}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-6">
          {tabs.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setActiveTab(t.id);
                  const paths = { proofs: 'dashboard', orders: 'orders', designs: 'designs', profile: 'profile' };
                  if (paths[t.id]) navigate(paths[t.id]);
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider flex items-center gap-2 whitespace-nowrap border transition-all ${
                  activeTab === t.id
                    ? 'bg-zinc-900 text-amber-400 border-zinc-900 font-bold shadow'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{text(t.key)}</span>
                {typeof t.count === 'number' && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    activeTab === t.id ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-200 text-zinc-800'
                  }`}>
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ACTIVE PROOFS & SIGN-OFF */}
        {activeTab === 'proofs' && (
          <div className="space-y-6">
            <section className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-black text-zinc-900">Recent Orders</h2>
                <span className="text-xs font-mono text-zinc-500">{loadState.orders === 'ready' ? `${orders.length} total` : ''}</span>
              </div>
              {loadState.orders === 'loading' ? <p role="status" className="text-sm text-zinc-500">Loading orders…</p> : loadState.orders === 'error' ? <p role="alert" className="text-sm text-red-700">{loadErrors.orders}</p> : orders.length === 0 ? <p className="text-sm text-zinc-500">{text('customer.orders.empty')}</p> : <div className="divide-y divide-zinc-100">{orders.slice(0, 3).map(order => <div key={order._id || order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="font-mono text-sm font-bold text-zinc-900">{order.id}</p><p className="text-xs text-zinc-500">{order.date} {order.productName && `· ${order.productName}`}</p></div><div className="text-right"><p className="text-xs font-semibold uppercase text-zinc-700">{order.orderStatus}</p><p className="text-xs text-zinc-500">Payment: {order.paymentStatus || '—'}</p></div></div>)}</div>}
            </section>
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
                <h2 className="text-lg font-black text-zinc-900 mb-4">Payments</h2>
                {loadState.payments === 'loading' ? <p role="status" className="text-sm text-zinc-500">Loading payments…</p> : loadState.payments === 'error' ? <p role="alert" className="text-sm text-red-700">{loadErrors.payments}</p> : payments.length === 0 ? <p className="text-sm text-zinc-500">No payment records found.</p> : <div className="divide-y divide-zinc-100">{payments.slice(0, 4).map(payment => <div key={recordId(payment)} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span className="text-sm text-zinc-700">{payment.order?.orderNumber || payment.order || 'Payment'}</span><span className="text-xs font-mono font-bold uppercase text-zinc-800">{payment.status}</span></div>)}</div>}
              </div>
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
                <h2 className="text-lg font-black text-zinc-900 mb-4">Notifications</h2>
                {loadState.notifications === 'loading' ? <p role="status" className="text-sm text-zinc-500">Loading notifications…</p> : loadState.notifications === 'error' ? <p role="alert" className="text-sm text-red-700">{loadErrors.notifications}</p> : notifications.length === 0 ? <p className="text-sm text-zinc-500">No notifications found.</p> : <div className="divide-y divide-zinc-100">{notifications.slice(0, 4).map(notification => <div key={recordId(notification)} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-semibold text-zinc-900">{notification.title}</p><p className="text-xs text-zinc-500">{notification.message}</p><p className="mt-1 text-[10px] font-mono uppercase text-zinc-400">{notification.isRead ? 'Read' : 'Unread'}</p></div><div className="flex shrink-0 gap-1">{!notification.isRead && <button type="button" disabled={busyNotificationId === recordId(notification)} onClick={() => handleNotificationRead(notification)} className="rounded border border-zinc-200 px-2 py-1 text-[10px] font-bold text-zinc-700 disabled:opacity-50">Read</button>}<button type="button" disabled={busyNotificationId === recordId(notification)} onClick={() => handleNotificationDelete(notification)} className="rounded border border-red-200 px-2 py-1 text-[10px] font-bold text-red-700 disabled:opacity-50">Delete</button></div></div>)}</div>}
              </div>
            </section>
            {loadState.proofs === 'loading' ? (
              <div role="status" className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">Loading proofs…</div>
            ) : loadState.proofs === 'error' ? (
              <div role="alert" className="bg-white rounded-2xl border border-red-200 p-12 text-center text-sm text-red-700">{loadErrors.proofs}</div>
            ) : activeProofOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-zinc-900">{text('customer.proofs.emptyTitle')}</h3>
                <p className="text-sm text-zinc-500 mt-1">
                  {text('customer.proofs.emptyDescription')}
                </p>
              </div>
            ) : (
              activeProofOrders.map(order => (
                <div key={order.id} className="bg-white rounded-2xl border-2 border-amber-500/60 p-6 sm:p-8 shadow-md">
                  <div className="flex flex-col lg:flex-row gap-8">
                    {/* Proof Sheet Visual */}
                    <div className="lg:w-80 bg-zinc-950 rounded-xl p-5 text-white border border-zinc-800 flex flex-col justify-between shrink-0">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                        <span>{text('customer.proofs.proofLabel')} {order.proofVersion}</span>
                        <span className="text-amber-400">{order.proofSpecifications}</span>
                      </div>
                      <div className="my-6 p-4 border-2 border-dashed border-red-500/70 rounded-lg bg-zinc-900 text-center">
                        <span className="text-[9px] font-mono text-red-400 block mb-1">{text('customer.proofs.trimBleedVerified')}</span>
                        <div className="font-black text-base tracking-tight">{order.productName}</div>
                        <div className="text-[11px] font-mono text-amber-400 mt-1">{text('customer.proofs.quantity')}: {order.qty} {text('customer.orders.units')}</div>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        {order.proofFileName ? (
                          <button type="button" onClick={() => handleDownloadProof(order)} disabled={busyProofFileId === order.id} className="inline-flex items-center gap-2 rounded border border-zinc-700 px-2.5 py-2 text-zinc-200 hover:border-amber-500 disabled:opacity-50">
                            <Download className="h-3.5 w-3.5 text-amber-400" />
                            {busyProofFileId === order.id ? 'Downloading proof…' : text('customer.proofs.fileLabel')}
                          </button>
                        ) : <span>{text('customer.proofs.fileLabel')}: unavailable</span>}
                      </div>
                    </div>

                    {/* Proof Controls */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-mono font-bold text-zinc-500">
                            {text('customer.proofs.jobLabel')} {order.orderId} • {order.division}
                          </span>
                          <span className="text-xs font-mono px-2.5 py-1 rounded font-bold bg-zinc-100 text-zinc-800">
                            {order.proofStatus.toUpperCase()}
                          </span>
                        </div>
                        <h3 className="text-xl font-black text-zinc-900 mb-2">{order.productName}</h3>
                        <p className="text-xs font-mono text-zinc-600 mb-4">{order.specs}</p>

                        <div className="bg-stone-50 border border-zinc-200 rounded-lg p-3.5 text-xs text-zinc-700 mb-5">
                          <span className="font-mono font-bold text-zinc-900 block mb-1">{text('customer.proofs.technicianNote')}</span>
                          {order.proofNotes}
                        </div>
                      </div>

                      {activeRevisionId === order.id ? (
                        <div className="space-y-3 bg-stone-50 p-4 rounded-xl border border-zinc-200">
                          <label className="block text-xs font-mono font-bold text-zinc-800">
                            {text('customer.proofs.revisionLabel')}
                          </label>
                          <textarea
                            rows={2}
                            value={revisionText[order.id] || ''}
                            onChange={e => setRevisionText({ ...revisionText, [order.id]: e.target.value })}
                            placeholder={text('customer.proofs.revisionPlaceholder')}
                            className="w-full p-2.5 rounded-lg border border-zinc-300 text-sm"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleSubmitRevision(order.id)}
                              className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-bold uppercase"
                            >
                              {text('customer.proofs.sendRevision')}
                            </button>
                            <button
                              onClick={() => setActiveRevisionId(null)}
                              className="px-4 py-2 rounded-lg bg-zinc-200 text-zinc-800 text-xs font-bold uppercase"
                            >
                              {text('common.cancel')}
                            </button>
                          </div>
                        </div>
                      ) : order.proofStatus === 'pending' ? (
                        <div className="flex flex-wrap gap-3">
                          <button
                            onClick={() => handleApproveProof(order.id)}
                            className="px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {text('customer.proofs.approve')}
                          </button>
                          <button
                            onClick={() => setActiveRevisionId(order.id)}
                            className="px-5 py-3 rounded-lg bg-white hover:bg-stone-50 text-zinc-900 border border-zinc-300 font-bold text-xs uppercase tracking-wider flex items-center gap-2"
                          >
                            <MessageSquare className="w-4 h-4 text-amber-600" />
                            {text('customer.proofs.requestRevision')}
                          </button>
                        </div>
                      ) : <p className="text-xs font-mono text-zinc-500">Proof review status: {order.proofStatus}</p>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: ORDER HISTORY & ONE-CLICK REORDER */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {loadState.orders === 'loading' ? (
              <div role="status" className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">Loading orders…</div>
            ) : loadState.orders === 'error' ? (
              <div role="alert" className="bg-white rounded-2xl border border-red-200 p-12 text-center text-sm text-red-700">{loadErrors.orders}</div>
            ) : orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">{text('customer.orders.empty')}</div>
            ) : orders.map(order => (
              <div key={order.id} className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-black text-zinc-900">{order.id}</span>
                    <span className="text-xs font-mono text-zinc-500">• {order.date}</span>
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-semibold">
                      {order.division}
                    </span>
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded font-bold bg-zinc-100 text-zinc-800">
                      {order.productionStage}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900">{order.productName}</h3>
                  <p className="text-xs font-mono text-zinc-500">{order.specs}</p>
                </div>

                <div className="flex flex-wrap items-center gap-4 lg:justify-end">
                  <div className="text-left lg:text-right">
                    <div className="text-xs font-mono text-zinc-500">{order.qty} {text('customer.orders.units')}</div>
                    <div className="text-lg font-black font-mono text-zinc-900">{order.total} {order.currency}</div>
                  </div>
                  <button
                    onClick={() => order.paymentStatus === 'paid' ? handleReorder(order) : handlePayment(order)}
                    disabled={busyPaymentId === recordId(order) || (!import.meta.env.DEV && order.paymentStatus !== 'paid')}
                    title={!import.meta.env.DEV && order.paymentStatus !== 'paid' ? 'Payments are unavailable in production because the backend mock flow is disabled and no gateway is configured.' : undefined}
                    className="px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-amber-400 font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {busyPaymentId === recordId(order) ? 'Processing…' : order.paymentStatus === 'paid' ? text('customer.orders.reorder') : import.meta.env.DEV ? 'Mock pay' : 'Payment unavailable'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: SAVED DESIGNS VAULT */}
        {activeTab === 'designs' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {loadState.designs === 'loading' ? (
              <div role="status" className="md:col-span-3 bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">Loading designs…</div>
            ) : loadState.designs === 'error' ? (
              <div role="alert" className="md:col-span-3 bg-white rounded-2xl border border-red-200 p-12 text-center text-sm text-red-700">{loadErrors.designs}</div>
            ) : savedDesigns.length === 0 ? (
              <div className="md:col-span-3 bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">{text('customer.designs.empty')}</div>
            ) : savedDesigns.map(dsn => (
              <div key={dsn.id} className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm flex flex-col justify-between">
                <div>
                  <div
                    style={{ backgroundColor: dsn.previewBg }}
                    className="h-44 p-5 flex flex-col justify-between border-b border-zinc-200"
                  >
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>{dsn.id}</span>
                      <span>{dsn.dimensions}</span>
                    </div>
                    <div className="my-auto text-center">
                      <div className="font-black text-lg tracking-tight" style={{ color: dsn.previewAccent }}>
                        {dsn.previewTitle}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-1">{dsn.previewSubtitle}</div>
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {dsn.elementsCount} {text('customer.designs.vectorLayers')}
                    </div>
                  </div>

                  <div className="p-5">
                    <span className="text-[11px] font-mono text-amber-700 font-bold">{dsn.divisionName}</span>
                    <h3 className="text-base font-bold text-zinc-900 mt-0.5">{dsn.name}</h3>
                    <p className="text-xs text-zinc-500 mt-1">{text('customer.designs.lastEdited')} {dsn.updatedAt}</p>
                  </div>
                </div>

                <div className="px-5 pb-5 flex gap-2">
                  <button
                    onClick={() => navigateToDesign?.(recordId(dsn))}
                    className="flex-1 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold uppercase"
                  >
                    {text('customer.designs.openInCad')}
                  </button>
                  <button
                    onClick={() => {
                      handleDeleteDesign(dsn);
                    }}
                    className="p-2.5 rounded-lg border border-zinc-200 hover:bg-red-50 text-zinc-500 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: INVOICES */}
        {activeTab === 'invoices' && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-950 text-zinc-300 font-mono text-xs uppercase">
                    <th className="py-3.5 px-5">{text('customer.invoices.columns.number')}</th>
                    <th className="py-3.5 px-5">{text('customer.invoices.columns.reference')}</th>
                    <th className="py-3.5 px-5">{text('customer.invoices.columns.issueDate')}</th>
                    <th className="py-3.5 px-5">{text('customer.invoices.columns.amount')}</th>
                    <th className="py-3.5 px-5">{text('customer.invoices.columns.status')}</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 text-sm">
                  {loadState.invoices === 'loading' ? (
                    <tr><td colSpan={6} role="status" className="px-5 py-10 text-center text-sm text-zinc-500">Loading your invoices…</td></tr>
                  ) : loadState.invoices === 'error' ? (
                    <tr><td colSpan={6} role="alert" className="px-5 py-10 text-center text-sm text-red-700">{loadErrors.invoices}</td></tr>
                  ) : invoices.length === 0 ? (
                    <tr><td colSpan={6} className="px-5 py-10 text-center text-sm text-zinc-500">No invoices found.</td></tr>
                  ) : invoices.map(invoice => (
                    <tr key={recordId(invoice)} className="hover:bg-stone-50">
                      <td className="py-4 px-5 font-mono font-bold text-zinc-900">{invoice.invoiceNumber || recordId(invoice)}</td>
                      <td className="py-4 px-5">
                        <div className="font-semibold text-zinc-900">{invoice.order?.orderNumber || invoice.order?.orderId || (typeof invoice.order === 'string' ? invoice.order : recordId(invoice.order)) || '—'}</div>
                      </td>
                      <td className="py-4 px-5 font-mono text-xs text-zinc-600">{invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString() : '—'}</td>
                      <td className="py-4 px-5 font-mono font-bold text-zinc-900">{invoice.totalAmount ?? '—'} {invoice.currency || 'INR'}</td>
                      <td className="py-4 px-5">
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-bold">
                          {invoice.paymentStatus || '—'}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button type="button" onClick={() => handleViewInvoice(invoice)} className="rounded border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-amber-500">Details</button>
                          <button type="button" disabled={busyInvoiceId === recordId(invoice)} onClick={() => handleDownloadInvoice(invoice)} className="px-3 py-1.5 rounded bg-zinc-900 text-white text-xs font-mono inline-flex items-center gap-1.5 hover:bg-zinc-700 disabled:opacity-50">
                            <Download className="w-3.5 h-3.5 text-amber-400" />
                            {busyInvoiceId === recordId(invoice) ? 'Downloading…' : text('customer.invoices.pdfAction')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {invoiceDetailsState !== 'idle' && (
              <section className="border-t border-zinc-200 p-5 sm:p-6" aria-live="polite">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-bold text-zinc-900">Invoice Details</h3>
                  <button type="button" onClick={() => { setInvoiceDetails(null); setInvoiceDetailsState('idle'); setInvoiceDetailsError(''); }} className="text-xs font-semibold text-zinc-500 underline">Close</button>
                </div>
                {invoiceDetailsState === 'loading' && <p role="status" className="text-sm text-zinc-500">Loading invoice details…</p>}
                {invoiceDetailsState === 'error' && <p role="alert" className="text-sm text-red-700">{invoiceDetailsError}</p>}
                {invoiceDetailsState === 'ready' && invoiceDetails && <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">{[['Invoice', invoiceDetails.invoiceNumber], ['Order', invoiceDetails.order?.orderNumber || recordId(invoiceDetails.order)], ['Subtotal', invoiceDetails.subtotal], ['Tax', invoiceDetails.taxAmount], ['Discount', invoiceDetails.discountAmount], ['Total', invoiceDetails.totalAmount], ['Currency', invoiceDetails.currency], ['Payment status', invoiceDetails.paymentStatus], ['Issued', invoiceDetails.issuedAt ? new Date(invoiceDetails.issuedAt).toLocaleDateString() : '—'], ['Due date', invoiceDetails.dueDate ? new Date(invoiceDetails.dueDate).toLocaleDateString() : '—']].map(([label, value]) => <div key={label}><dt className="text-xs font-mono uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words font-semibold text-zinc-900">{value ?? '—'}</dd></div>)}</dl>}
              </section>
            )}
          </div>
        )}

        {/* TAB 5: PROFILE SETTINGS */}
        {activeTab === 'profile' && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 max-w-2xl shadow-sm space-y-6">
            <div>
              <h2 className="text-xl font-black text-zinc-900">
                {text('customer.profile.title') || 'Profile Information'}
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                Your registered account information.
              </p>
            </div>

            {loadState.profile === 'loading' && (
              <p role="status" className="text-sm text-zinc-500">
                Loading profile...
              </p>
            )}

            {loadState.profile === 'error' && (
              <p role="alert" className="text-sm text-red-700">
                {loadErrors.profile}
              </p>
            )}

            {loadState.profile === 'ready' && (
              <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <label className="block text-xs font-mono font-bold text-zinc-500">
                  Contact Name
                  <input required maxLength={120} value={profileForm.name} onChange={event => setProfileForm(current => ({ ...current, name: event.target.value }))} className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-sans font-normal text-zinc-900" />
                </label>
                <div>
                  <label className="block text-xs font-mono font-bold text-zinc-500">Email Address</label>
                  <div className="mt-2 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 break-all">{profile?.email || '—'}</div>
                </div>
                <label className="block text-xs font-mono font-bold text-zinc-500">
                  Company Name
                  <input maxLength={160} value={profileForm.company} onChange={event => setProfileForm(current => ({ ...current, company: event.target.value }))} className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-sans font-normal text-zinc-900" />
                </label>
                <label className="block text-xs font-mono font-bold text-zinc-500">
                  Phone Number
                  <input type="tel" maxLength={40} value={profileForm.phone} onChange={event => setProfileForm(current => ({ ...current, phone: event.target.value }))} className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-sans font-normal text-zinc-900" />
                </label>
                <label className="sm:col-span-2 block text-xs font-mono font-bold text-zinc-500">
                  Dispatch Address
                  <textarea rows={3} maxLength={500} value={profileForm.address} onChange={event => setProfileForm(current => ({ ...current, address: event.target.value }))} className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-sans font-normal text-zinc-900" />
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={profileSaving} className="rounded-lg bg-zinc-950 px-5 py-3 text-xs font-bold uppercase tracking-wide text-amber-400 disabled:cursor-wait disabled:opacity-50">
                    {profileSaving ? 'Saving…' : 'Save Profile'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

export default Customer;


