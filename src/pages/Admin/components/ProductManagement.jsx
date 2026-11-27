import { useCallback, useEffect, useState } from 'react';
import { createProduct, deleteProduct, getProducts, updateProduct } from '../../../services/productApi.js';
import { getContentText } from '../../../services/siteContentApi.js';

const DIVISIONS = [
  'labels-stickers',
  'race-event-numbers',
  'mtb-boards',
  'stamps',
  'trophies',
  'laser-cut-work',
];

const emptyForm = () => ({
  name: '', slug: '', division: DIVISIONS[0], description: '', images: '', sizes: '[]', materials: '',
  orientations: 'portrait\nlandscape', minQuantity: '1', maxQuantity: '', basePrice: '', pricePerUnit: '',
  taxRate: '0', volumeDiscounts: '',
});

const toForm = (product) => ({
  name: product.name || '',
  slug: product.slug || '',
  division: product.division || DIVISIONS[0],
  description: product.description || '',
  images: (product.images || []).join('\n'),
  sizes: JSON.stringify(product.configuration?.sizes || [], null, 2),
  materials: (product.configuration?.materials || []).join('\n'),
  orientations: (product.configuration?.orientations || []).join('\n'),
  minQuantity: String(product.configuration?.minQuantity ?? 1),
  maxQuantity: product.configuration?.maxQuantity == null ? '' : String(product.configuration.maxQuantity),
  basePrice: String(product.pricing?.basePrice ?? ''),
  pricePerUnit: String(product.pricing?.pricePerUnit ?? ''),
  taxRate: String(product.pricing?.taxRate ?? 0),
  volumeDiscounts: (product.pricing?.volumeDiscounts || []).map(tier => `${tier.minQuantity}:${tier.discountPercentage}`).join('\n'),
});

const parseList = value => value.split(/\r?\n/).map(item => item.trim()).filter(Boolean);

const toPayload = form => ({
  name: form.name.trim(),
  slug: form.slug.trim().toLowerCase(),
  division: form.division,
  description: form.description.trim(),
  images: parseList(form.images),
  configuration: {
    sizes: JSON.parse(form.sizes || '[]'),
    materials: parseList(form.materials),
    orientations: parseList(form.orientations),
    minQuantity: Number(form.minQuantity),
    maxQuantity: form.maxQuantity === '' ? null : Number(form.maxQuantity),
  },
  pricing: {
    basePrice: Number(form.basePrice),
    pricePerUnit: Number(form.pricePerUnit),
    taxRate: Number(form.taxRate),
    volumeDiscounts: parseList(form.volumeDiscounts).map(line => {
      const [minQuantity, discountPercentage] = line.split(':').map(Number);
      return { minQuantity, discountPercentage };
    }),
  },
});

const ProductManagement = ({ content, dataStatus, showToast }) => {
  const text = key => getContentText(content, key);
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const refreshProducts = useCallback(async () => {
    const result = await getProducts();
    if (!Array.isArray(result?.data)) throw new Error('Invalid products response');
    setProducts(result.data);
    setStatus('ready');
  }, []);

  useEffect(() => {
    let active = true;
    const loadProducts = async () => {
      try {
        const result = await getProducts();
        if (!Array.isArray(result?.data)) throw new Error('Invalid products response');
        if (active) {
          setProducts(result.data);
          setStatus('ready');
        }
      } catch {
        if (active) setStatus('unavailable');
      }
    };
    loadProducts();
    return () => { active = false; };
  }, []);

  const beginEdit = product => {
    setEditingId(product._id);
    setForm(toForm(product));
    setFormError('');
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm());
    setFormError('');
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = toPayload(form);
      if (!payload.name || !payload.slug || !Number.isFinite(payload.configuration.minQuantity) || !Number.isFinite(payload.pricing.basePrice) || !Number.isFinite(payload.pricing.pricePerUnit)) {
        throw new Error('Name, slug, minimum quantity, base price, and price per unit are required.');
      }
      if (payload.pricing.volumeDiscounts.some(tier => !Number.isFinite(tier.minQuantity) || !Number.isFinite(tier.discountPercentage))) {
        throw new Error('Volume discount lines must use minQuantity:discountPercentage.');
      }
      if (editingId) {
        const result = await updateProduct(editingId, payload);
        showToast(result.message || 'Product updated successfully.', 'success');
      } else {
        const result = await createProduct(payload);
        showToast(result.message || 'Product created successfully.', 'success');
      }
      await refreshProducts();
      resetForm();
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Unable to save product.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async product => {
    try {
      const result = await deleteProduct(product._id);
      showToast(result.message || 'Product deleted successfully.', 'success');
      await refreshProducts();
      if (editingId === product._id) resetForm();
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to delete product.', 'error');
    }
  };

  const fieldClass = 'w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-amber-600';
  const labelClass = 'block text-xs font-mono uppercase tracking-wider text-zinc-600 font-bold mb-1.5';
  const setField = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-black text-zinc-900">{text('admin.products.title') || 'Product Management'}</h2>
        {!editingId && <button type="button" onClick={resetForm} className="px-3 py-1.5 rounded bg-zinc-900 text-white text-xs font-mono">Create Product</button>}
      </div>

      <form onSubmit={handleSubmit} className="p-4 rounded-xl border border-zinc-200 space-y-4">
        <h3 className="font-bold text-zinc-900">{editingId ? 'Edit Product' : 'Create Product'}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label><span className={labelClass}>Name</span><input required className={fieldClass} value={form.name} onChange={setField('name')} /></label>
          <label><span className={labelClass}>Slug</span><input required className={fieldClass} value={form.slug} onChange={setField('slug')} /></label>
          <label><span className={labelClass}>Division</span><select className={fieldClass} value={form.division} onChange={setField('division')}>{DIVISIONS.map(division => <option key={division} value={division}>{division}</option>)}</select></label>
          <label><span className={labelClass}>Description</span><input className={fieldClass} value={form.description} onChange={setField('description')} /></label>
          <label><span className={labelClass}>Base Price</span><input required type="number" min="0" step="0.01" className={fieldClass} value={form.basePrice} onChange={setField('basePrice')} /></label>
          <label><span className={labelClass}>Price Per Unit</span><input required type="number" min="0" step="0.01" className={fieldClass} value={form.pricePerUnit} onChange={setField('pricePerUnit')} /></label>
          <label><span className={labelClass}>Tax Rate (%)</span><input type="number" min="0" max="100" step="0.01" className={fieldClass} value={form.taxRate} onChange={setField('taxRate')} /></label>
          <label><span className={labelClass}>Minimum Quantity</span><input required type="number" min="1" className={fieldClass} value={form.minQuantity} onChange={setField('minQuantity')} /></label>
          <label><span className={labelClass}>Maximum Quantity (optional)</span><input type="number" min="1" className={fieldClass} value={form.maxQuantity} onChange={setField('maxQuantity')} /></label>
          <label><span className={labelClass}>Images (one URL per line)</span><textarea className={fieldClass} rows="2" value={form.images} onChange={setField('images')} /></label>
          <label><span className={labelClass}>Materials (one per line)</span><textarea className={fieldClass} rows="2" value={form.materials} onChange={setField('materials')} /></label>
          <label><span className={labelClass}>Orientations (one per line)</span><textarea className={fieldClass} rows="2" value={form.orientations} onChange={setField('orientations')} /></label>
          <label><span className={labelClass}>Sizes (JSON array)</span><textarea required className={fieldClass} rows="3" value={form.sizes} onChange={setField('sizes')} /></label>
          <label><span className={labelClass}>Volume Discounts (minQuantity:discountPercentage per line)</span><textarea className={fieldClass} rows="3" value={form.volumeDiscounts} onChange={setField('volumeDiscounts')} /></label>
        </div>
        {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
        <div className="flex gap-2">
          <button disabled={saving} className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-bold disabled:opacity-50">{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}</button>
          {editingId && <button type="button" onClick={resetForm} className="px-4 py-2 rounded-lg border border-zinc-300 text-xs font-bold">Cancel</button>}
        </div>
      </form>

      {status === 'loading' ? (
        <p className="py-8 text-center text-sm text-zinc-500">Loading products...</p>
      ) : status === 'unavailable' ? (
        <p className="py-8 text-center text-sm text-zinc-500">{dataStatus === 'unavailable' ? text('states.backendUnavailable') : 'Product data is unavailable.'}</p>
      ) : products.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">{text('admin.products.empty') || 'No products available.'}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map(product => (
            <div key={product._id} className="p-4 rounded-xl border border-zinc-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-mono text-zinc-500">{product.division} · {product.slug}</span>
                <h3 className="font-bold text-zinc-900">{product.name}</h3>
                <p className="text-xs font-mono text-amber-700 mt-0.5">{text('admin.products.baseRate') || 'Base Rate'}: {product.pricing?.basePrice ?? '—'} + {product.pricing?.pricePerUnit ?? '—'} / unit</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => beginEdit(product)} className="px-3 py-1.5 rounded bg-zinc-900 text-white text-xs font-mono">Edit</button>
                <button type="button" onClick={() => handleDelete(product)} className="px-3 py-1.5 rounded border border-red-200 text-red-700 text-xs font-mono">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProductManagement;
