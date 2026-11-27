
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, Eye, Plus, RefreshCw, Search } from 'lucide-react';

import {
  createPayment,
  getPaymentById,
  getPayments,
  simulateMockPayment,
  updatePayment,
} from '../../../services/paymentService.js';

import {
  EmptyState,
  Modal,
  PageHeading,
  StatCard,
  StatusBadge,
  formatAmount,
  formatDate,
} from './AdminUi.jsx';

// Constants
const cell = 'px-4 py-3.5 text-sm text-zinc-700';

const inputClass =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-amber-600';

const paymentStatuses = [
  'pending',
  'processing',
  'success',
  'failed',
  'refunded',
];

// Panel Component
const Panel = ({ title, children }) => (
  <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
    <div className="border-b border-zinc-200 p-5">
      <h2 className="font-black text-zinc-950">{title}</h2>
    </div>

    {children}
  </section>
);

// Helper Functions
const paymentId = payment => payment?._id || payment?.id || '';

const getOrder = payment =>
  payment?.order && typeof payment.order === 'object'
    ? payment.order
    : null;

const getOrderId = payment => {
  const order = getOrder(payment);

  return order?._id || order?.id || payment?.order || '—';
};

const getOrderNumber = payment =>
  getOrder(payment)?.orderNumber || '—';

const getCustomer = payment =>
  payment?.customer && typeof payment.customer === 'object'
    ? payment.customer
    : null;

const getProduct = payment => {
  const order = getOrder(payment);

  return order?.product && typeof order.product === 'object'
    ? order.product
    : null;
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const PaymentsManagement = ({ showToast }) => {
  // States
  const [payments, setPayments] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [dialog, setDialog] = useState('');
  const [selectedPayment, setSelectedPayment] = useState(null);

  const [detailStatus, setDetailStatus] = useState('idle');
  const [detailError, setDetailError] = useState('');

  const [createForm, setCreateForm] = useState({
    orderId: '',
    paymentGateway: 'mock',
  });

  const [nextStatus, setNextStatus] = useState('pending');
  const [mockStatus, setMockStatus] = useState('success');

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  // Load Payments
  const loadPayments = useCallback(async signal => {
    setLoadStatus('loading');
    setLoadError('');

    try {
      const result = await getPayments(
        signal ? { signal } : undefined
      );

      if (!Array.isArray(result?.data)) {
        throw new Error('Invalid payments response.');
      }

      setPayments(result.data);
      setLoadStatus('ready');
    } catch (error) {
      if (signal?.aborted) return;

      setLoadError(
        getErrorMessage(error, 'Unable to load payments.')
      );

      setLoadStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadPayments(controller.signal);

    return () => controller.abort();
  }, [loadPayments]);

  // Search and Status Filter
  const filteredPayments = useMemo(() => {
    const search = query.trim().toLowerCase();

    return payments.filter(payment => {
      const customer = getCustomer(payment);
      const product = getProduct(payment);
      const order = getOrder(payment);

      const searchableFields = [
        paymentId(payment),
        getOrderId(payment),
        getOrderNumber(payment),
        customer?.name,
        customer?.email,
        customer?.phone,
        product?.name,
        payment.paymentGateway,
        payment.transactionId,
        payment.gatewayOrderId,
      ];

      const matchesSearch =
        !search ||
        searchableFields.some(value =>
          String(value || '').toLowerCase().includes(search)
        );

      const matchesStatus =
        statusFilter === 'all' ||
        String(payment.status || '').toLowerCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [payments, query, statusFilter]);

  // Payment Details
  const openDetails = async payment => {
    setSelectedPayment(payment);
    setDialog('details');
    setDetailStatus('loading');
    setDetailError('');

    try {
      const result = await getPaymentById(paymentId(payment));

      if (!result?.data || typeof result.data !== 'object') {
        throw new Error('Invalid payment details response.');
      }

      setSelectedPayment(result.data);
      setDetailStatus('ready');
    } catch (error) {
      setDetailError(
        getErrorMessage(error, 'Unable to load payment details.')
      );

      setDetailStatus('error');
    }
  };

  // Update Dialog
  const openUpdate = payment => {
    setSelectedPayment(payment);
    setNextStatus(payment.status || 'pending');
    setActionError('');
    setDialog('update');
  };

  // Mock Payment Dialog
  const openMock = payment => {
    setSelectedPayment(payment);
    setMockStatus('success');
    setActionError('');
    setDialog('mock');
  };

  // Create Payment
  const create = async event => {
    event.preventDefault();

    setBusy(true);
    setActionError('');

    try {
      await createPayment({
        orderId: createForm.orderId.trim(),
        paymentGateway: createForm.paymentGateway,
      });

      showToast?.('Payment created successfully.', 'success');

      setDialog('');

      setCreateForm({
        orderId: '',
        paymentGateway: 'mock',
      });

      await loadPayments();
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Unable to create payment.'
      );

      setActionError(message);
      showToast?.(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  // Confirm Mock Payment
  const confirmMock = async () => {
    if (!selectedPayment) return;

    setBusy(true);
    setActionError('');

    try {
      await simulateMockPayment(
        paymentId(selectedPayment),
        mockStatus
      );

      showToast?.(
        `Mock payment marked ${mockStatus}.`,
        'success'
      );

      setDialog('');

      await loadPayments();
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Unable to simulate mock payment.'
      );

      setActionError(message);
      showToast?.(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  // Update Payment Status
  const confirmUpdate = async () => {
    if (!selectedPayment) return;

    setBusy(true);
    setActionError('');

    try {
      await updatePayment(paymentId(selectedPayment), {
        status: nextStatus,
      });

      showToast?.('Payment status updated.', 'success');

      setDialog('');

      await loadPayments();
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Unable to update payment status.'
      );

      setActionError(message);
      showToast?.(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  // Dashboard Statistics
  const paidCount = payments.filter(
    payment => payment.status === 'success'
  ).length;

  const pendingCount = payments.filter(
    payment => payment.status === 'pending'
  ).length;

  const totalPaid = payments
    .filter(payment => payment.status === 'success')
    .reduce(
      (total, payment) =>
        total + (Number(payment.amount) || 0),
      0
    );

  // Close Dialog
  const closeDialog = () => {
    if (busy) return;

    setDialog('');
    setActionError('');
  };

  // Payment Details Fields
  const detailFields = selectedPayment
    ? [
        ['Payment ID', paymentId(selectedPayment)],
        ['Order ID', getOrderId(selectedPayment)],
        ['Order Number', getOrderNumber(selectedPayment)],
        [
          'Customer Name',
          getCustomer(selectedPayment)?.name,
        ],
        [
          'Customer Email',
          getCustomer(selectedPayment)?.email,
        ],
        [
          'Customer Phone',
          getCustomer(selectedPayment)?.phone,
        ],
        [
          'Product',
          getProduct(selectedPayment)?.name,
        ],
        [
          'Quantity',
          getOrder(selectedPayment)?.configuration?.quantity,
        ],
        ['Gateway', selectedPayment.paymentGateway],
        ['Status', selectedPayment.status],
        [
          'Amount',
          formatAmount(
            selectedPayment.amount,
            selectedPayment.currency || 'INR'
          ),
        ],
        ['Currency', selectedPayment.currency],
        ['Transaction ID', selectedPayment.transactionId],
        ['Gateway Order ID', selectedPayment.gatewayOrderId],
        ['Payment Method', selectedPayment.paymentMethod],
        ['Created At', formatDate(selectedPayment.createdAt)],
        ['Paid At', formatDate(selectedPayment.paidAt)],
        ['Failure Reason', selectedPayment.failureReason],
      ]
    : [];

  return (
    <div className="space-y-6">

      {/* Page Heading */}
      <PageHeading
        title="Payments"
        description="View and manage payment records returned by the backend."
        actions={
          <>
            <button
              type="button"
              onClick={() => loadPayments()}
              disabled={loadStatus === 'loading'}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => {
                setActionError('');
                setDialog('create');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-amber-400"
            >
              <Plus className="h-4 w-4" />
              Create Payment
            </button>
          </>
        }
      />

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Payment Records"
          value={loadStatus === 'ready' ? payments.length : '—'}
          icon={Banknote}
        />

        <StatCard
          label="Successful Payments"
          value={loadStatus === 'ready' ? paidCount : '—'}
          icon={Banknote}
          tone="green"
        />

        <StatCard
          label="Successful Amount"
          value={
            loadStatus === 'ready'
              ? formatAmount(totalPaid)
              : '—'
          }
          icon={Banknote}
          tone="blue"
          detail={
            loadStatus === 'ready'
              ? `${pendingCount} pending`
              : undefined
          }
        />
      </div>

      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        The backend lists and fetches payments for the signed-in
        account. Payment creation also requires an order belonging
        to that account.
      </p>

      {/* Payment Records */}
      <Panel title="Payment Records">

        {/* Search and Filter */}
        <div className="grid gap-3 border-b border-zinc-100 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_200px]">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />

            <input
              aria-label="Search payments"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search payment, order, customer, or product"
              className={`${inputClass} pl-9`}
            />
          </label>

          <select
            aria-label="Filter payments by status"
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            className={inputClass}
          >
            <option value="all">All statuses</option>

            {paymentStatuses.map(status => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        {/* Loading */}
        {loadStatus === 'loading' && (
          <div
            role="status"
            className="py-10 text-center text-sm text-zinc-500"
          >
            Loading payments…
          </div>
        )}

        {/* Error */}
        {loadStatus === 'error' && (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold text-red-700">
              Unable to load payments
            </p>

            <p className="mt-1 text-sm text-zinc-500">
              {loadError}
            </p>

            <button
              type="button"
              onClick={() => loadPayments()}
              className="mt-4 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400"
            >
              Retry
            </button>
          </div>
        )}

        {/* Payments Table */}
        {loadStatus === 'ready' && filteredPayments.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px] text-left">
              <thead>
                <tr className="bg-zinc-950 text-[10px] font-mono uppercase text-zinc-300">
                  {[
                    'Payment ID',
                    'Order',
                    'Customer',
                    'Product',
                    'Gateway',
                    'Date',
                    'Amount',
                    'Status',
                    'Actions',
                  ].map(label => (
                    <th className="px-4 py-3" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100">
                {filteredPayments.map((payment, index) => {
                  const customer = getCustomer(payment);
                  const product = getProduct(payment);

                  return (
                    <tr
                      key={paymentId(payment) || index}
                      className="hover:bg-zinc-50"
                    >
                      {/* Payment ID */}
                      <td className={`${cell} font-mono font-bold`}>
                        {paymentId(payment) || '—'}
                      </td>

                      {/* Order Number and ID */}
                      <td className={cell}>
                        <p className="font-semibold text-zinc-900">
                          {getOrderNumber(payment)}
                        </p>

                        <p className="mt-1 text-xs font-mono text-zinc-400">
                          ID: {getOrderId(payment)}
                        </p>
                      </td>

                      {/* Customer */}
                      <td className={cell}>
                        <p className="font-semibold text-zinc-900">
                          {customer?.name || '—'}
                        </p>

                        <p className="mt-1 text-xs text-zinc-400">
                          {customer?.email || '—'}
                        </p>
                      </td>

                      {/* Product */}
                      <td className={cell}>
                        <p className="font-medium text-zinc-800">
                          {product?.name || '—'}
                        </p>

                        <p className="mt-1 text-xs text-zinc-400">
                          Qty: {getOrder(payment)?.configuration?.quantity ?? '—'}
                        </p>
                      </td>

                      {/* Gateway */}
                      <td className={`${cell} capitalize`}>
                        {payment.paymentGateway || '—'}
                      </td>

                      {/* Date */}
                      <td className={cell}>
                        {formatDate(payment.createdAt)}
                      </td>

                      {/* Amount */}
                      <td className={`${cell} font-semibold`}>
                        {formatAmount(
                          payment.amount,
                          payment.currency || 'INR'
                        )}
                      </td>

                      {/* Status */}
                      <td className={cell}>
                        <StatusBadge value={payment.status} />
                      </td>

                      {/* Actions */}
                      <td className={cell}>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openDetails(payment)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-bold"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>

                          <button
                            type="button"
                            onClick={() => openUpdate(payment)}
                            className="rounded-lg bg-zinc-950 px-3 py-2 text-xs font-bold text-amber-400"
                          >
                            Update
                          </button>

                          {payment.paymentGateway === 'mock' &&
                            payment.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => openMock(payment)}
                                className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-800"
                              >
                                Mock
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Empty State */}
        {loadStatus === 'ready' && filteredPayments.length === 0 && (
          <EmptyState
            title={
              payments.length
                ? 'No payments match these filters'
                : 'No payment records'
            }
            description={
              payments.length
                ? 'Try changing the search or status filter.'
                : 'Payment records will appear here when returned by the backend.'
            }
            icon={Banknote}
          />
        )}

        {/* Footer */}
        <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
          {loadStatus === 'ready'
            ? `Showing ${filteredPayments.length} of ${payments.length} payment records`
            : 'Payment records are loaded from the backend.'}
        </div>
      </Panel>

      {/* Create Payment Modal */}
      {dialog === 'create' && (
        <Modal title="Create Payment" onClose={closeDialog}>
          <form onSubmit={create} className="space-y-4">

            <p className="text-sm text-zinc-600">
              Create a payment for an unpaid order owned by the
              signed-in account.
            </p>

            <label className="block text-xs font-mono font-bold uppercase text-zinc-600">
              Order ID

              <input
                required
                value={createForm.orderId}
                onChange={event =>
                  setCreateForm(current => ({
                    ...current,
                    orderId: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1 normal-case`}
              />
            </label>

            <label className="block text-xs font-mono font-bold uppercase text-zinc-600">
              Payment Gateway

              <select
                value={createForm.paymentGateway}
                onChange={event =>
                  setCreateForm(current => ({
                    ...current,
                    paymentGateway: event.target.value,
                  }))
                }
                className={`${inputClass} mt-1 normal-case`}
              >
                {['stripe', 'razorpay', 'mock', 'other'].map(gateway => (
                  <option key={gateway} value={gateway}>
                    {gateway}
                  </option>
                ))}
              </select>
            </label>

            {actionError && (
              <p role="alert" className="text-sm text-red-700">
                {actionError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>

              <button
                disabled={busy}
                className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50"
              >
                {busy ? 'Creating…' : 'Create Payment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Payment Details Modal */}
      {dialog === 'details' && selectedPayment && (
        <Modal
          title="Payment Details"
          onClose={closeDialog}
          wide
        >
          {detailStatus === 'loading' && (
            <p
              role="status"
              className="py-6 text-center text-sm text-zinc-500"
            >
              Loading payment details…
            </p>
          )}

          {detailStatus === 'error' && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <p>{detailError}</p>

              <button
                type="button"
                onClick={() => openDetails(selectedPayment)}
                className="mt-2 underline"
              >
                Retry
              </button>
            </div>
          )}

          {detailStatus === 'ready' && (
            <div className="space-y-5">

              <div>
                <h3 className="mb-3 text-sm font-bold text-zinc-950">
                  Payment Information
                </h3>

                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {detailFields.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-mono uppercase text-zinc-500">
                        {label}
                      </dt>

                      <dd className="mt-1 break-words text-sm font-semibold text-zinc-900">
                        {value !== null && value !== undefined && value !== ''
                          ? String(value)
                          : '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="border-t border-zinc-100 pt-4">
                <h3 className="mb-3 text-sm font-bold text-zinc-950">
                  Order Information
                </h3>

                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    ['Order Number', getOrderNumber(selectedPayment)],
                    ['Order ID', getOrderId(selectedPayment)],
                    [
                      'Order Status',
                      getOrder(selectedPayment)?.orderStatus,
                    ],
                    [
                      'Payment Status',
                      getOrder(selectedPayment)?.paymentStatus,
                    ],
                    [
                      'Production Stage',
                      getOrder(selectedPayment)?.productionStage,
                    ],
                    [
                      'Material',
                      getOrder(selectedPayment)?.configuration?.material,
                    ],
                    [
                      'Orientation',
                      getOrder(selectedPayment)?.configuration?.orientation,
                    ],
                    [
                      'Design ID',
                      getOrder(selectedPayment)?.design?._id,
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-mono uppercase text-zinc-500">
                        {label}
                      </dt>

                      <dd className="mt-1 break-words text-sm font-semibold text-zinc-900">
                        {value !== null && value !== undefined && value !== ''
                          ? String(value)
                          : '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* Update Payment Modal */}
      {dialog === 'update' && selectedPayment && (
        <Modal
          title="Update Payment Status"
          onClose={closeDialog}
        >
          <div className="space-y-4">

            <label className="block text-sm font-semibold text-zinc-700">
              New Status

              <select
                value={nextStatus}
                onChange={event => setNextStatus(event.target.value)}
                className={`${inputClass} mt-1`}
              >
                {paymentStatuses.map(status => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <p className="text-sm text-zinc-600">
              Apply status{' '}
              <span className="font-bold">{nextStatus}</span>{' '}
              to payment {paymentId(selectedPayment)}?
            </p>

            {actionError && (
              <p role="alert" className="text-sm text-red-700">
                {actionError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmUpdate}
                disabled={busy}
                className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50"
              >
                {busy ? 'Updating…' : 'Confirm Update'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Mock Payment Modal */}
      {dialog === 'mock' && selectedPayment && (
        <Modal
          title="Simulate Mock Payment"
          onClose={closeDialog}
        >
          <div className="space-y-4">

            <p className="text-sm text-zinc-600">
              Confirm a result for pending mock payment{' '}
              {paymentId(selectedPayment)}.
            </p>

            <label className="block text-sm font-semibold text-zinc-700">
              Result

              <select
                value={mockStatus}
                onChange={event => setMockStatus(event.target.value)}
                className={`${inputClass} mt-1`}
              >
                <option value="success">success</option>
                <option value="failed">failed</option>
              </select>
            </label>

            <p className="text-xs text-amber-700">
              Mock settlement is unavailable when the backend runs
              in production.
            </p>

            {actionError && (
              <p role="alert" className="text-sm text-red-700">
                {actionError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmMock}
                disabled={busy}
                className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-amber-400 disabled:opacity-50"
              >
                {busy ? 'Processing…' : 'Confirm Result'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default PaymentsManagement;
