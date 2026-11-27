import { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, Upload } from 'lucide-react';
import DivisionArtPreview from '../../components/common/DivisionArtPreview';
import { getContentText } from '../../services/siteContentApi.js';
import { getProductById } from '../../services/productApi.js';
import { calculatePrice } from '../../services/pricingService.js';
import { createOrder } from '../../services/orderService.js';

const Product = ({content, products = [], productsStatus, productsError, divisionsState = [], dataStatus, selectedDivisionId, navigateToDivision, productConfig, setProductConfig, navigate, navigateToLogin, showToast, user = {} }) => {
  const uiText = {
    'states.backendUnavailable': 'This action is unavailable right now.',
    'product.emptyTitle': 'Configure Production Specifications',
    'product.noProduct': 'No product is available.',
    'product.specificationSuffix': 'SPECIFICATION',
    'product.leadTimeLabel': 'Lead Time',
    'product.prepressUnavailable': 'No pre-press rules are available.',
    'product.volumeUnavailable': 'No volume pricing is available.',
    'product.stepLabel': 'STEP 1 OF 2',
    'product.configureTitle': 'Configure Production Specifications',
    'product.referenceLabel': 'Project / PO Reference Label',
    'product.referencePlaceholder': 'Optional job or event reference',
    'product.sizeLabel': '1. Format & Trim Dimensions',
    'product.materialLabel': '2. Industrial Substrate / Stock',
    'product.finishLabel': '3. Overlaminate & Finishing Hardware',
    'product.quantityLabel': '4. Production Run Quantity',
    'product.minimumQuantity': 'Min',
    'product.discountApplied': 'VOLUME DISCOUNT APPLIED',
    'product.pieces': 'pcs',
    'product.customQuantity': 'Custom Qty:',
    'product.backendQuote': 'Backend Quote',
    'product.priceUnavailable': 'Price unavailable',
    'product.pricingUnavailable': 'Pricing is unavailable.',
    'product.dispatchLabel': 'Est. Dispatch',
    'product.proofLabel': 'Pre-Press Proof',
    'product.customizeCta': 'Customize in Web-to-Print Studio',
    'product.submitOrderCta': 'Submit Order & Request Proof',
  };
  const text = key => getContentText(content, key) || uiText[key] || '';
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productStatus, setProductStatus] = useState('loading');
  const [productError, setProductError] = useState('');
  const [activeTab, setActiveTab] = useState('specs'); // specs | prepress | volume
  const [pricing, setPricing] = useState(null);
  const [pricingStatus, setPricingStatus] = useState('idle');
  const [pricingError, setPricingError] = useState('');
  const [orderStatus, setOrderStatus] = useState('idle');
  const [orderError, setOrderError] = useState('');

  useEffect(() => {
    if (productsStatus === 'loading') return undefined;
    if (productsStatus === 'unavailable') {
      setProductStatus('unavailable');
      return undefined;
    }

    let active = true;
    const requestedId = selectedDivisionId;
    const exactProduct = products.find(product => product._id === requestedId || product.slug === requestedId);
    const product = exactProduct || products.find(item => item.division === requestedId) || (!requestedId ? products[0] : null);

    const loadProduct = async () => {
      if (!product) {
        setSelectedProduct(null);
        setProductStatus('empty');
        return;
      }
      setProductStatus('loading');
      setProductError('');
      try {
        const result = exactProduct ? await getProductById(product._id) : { data: product };
        if (!result?.data) throw new Error('Invalid product response');
        if (active) {
          setSelectedProduct(result.data);
          setProductStatus('ready');
          setActiveTab('specs');
        }
      } catch (error) {
        if (active) {
          setSelectedProduct(null);
          setProductStatus('unavailable');
          setProductError(error.response?.data?.message || error.message || 'Product data is unavailable.');
        }
      }
    };
    loadProduct();
    return () => { active = false; };
  }, [products, productsStatus, selectedDivisionId]);

  const division = divisionsState.find(item => item.id === selectedProduct?.division || item.id === selectedDivisionId) || {};
  const sizes = Array.isArray(selectedProduct?.configuration?.sizes) && selectedProduct.configuration.sizes.length
    ? selectedProduct.configuration.sizes
    : Array.isArray(division.sizes) ? division.sizes : [];
  const materials = Array.isArray(selectedProduct?.configuration?.materials) && selectedProduct.configuration.materials.length
    ? selectedProduct.configuration.materials
    : Array.isArray(division.materials) ? division.materials : [];
  const finishes = Array.isArray(division.finishes) ? division.finishes : [];
  const minimumQuantity = selectedProduct?.configuration?.minQuantity ?? division.minQty ?? 1;
  const quantity = Number(productConfig.quantity) || minimumQuantity;
  const productView = {
    ...division,
    id: selectedProduct?._id || division.id,
    name: selectedProduct?.name || division.name,
    description: selectedProduct?.description || division.description,
    specs: Array.isArray(division.specs) ? division.specs : [],
    sizes,
    materials,
    finishes,
    minQty: minimumQuantity,
    quantityOptions: Array.isArray(division.quantityOptions) ? division.quantityOptions : [],
  };

  useEffect(() => {
    if (!selectedProduct) return;
    const firstSize = sizes[0];
    const firstMaterial = materials[0];
    const firstFinish = finishes[0];
    setProductConfig(current => ({
      ...current,
      sizeId: firstSize?.id || firstSize?._id || firstSize?.name || (typeof firstSize === 'string' ? firstSize : ''),
      materialId: firstMaterial || '',
      finishId: firstFinish?.id || '',
      quantity: minimumQuantity,
    }));
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedProduct?._id || !Number.isInteger(quantity) || quantity < minimumQuantity) {
      setPricing(null);
      setPricingStatus('idle');
      setPricingError('');
      return undefined;
    }
    let active = true;
    setPricingStatus('loading');
    setPricingError('');
    const timer = setTimeout(async () => {
      try {
        const result = await calculatePrice({ productId: selectedProduct._id, quantity });
        if (!result?.data) throw new Error('Invalid pricing response');
        if (active) {
          setPricing(result.data);
          setPricingStatus('ready');
        }
      } catch (error) {
        if (active) {
          setPricing(null);
          setPricingStatus('error');
          setPricingError(error.response?.data?.message || text('product.pricingUnavailable'));
        }
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [selectedProduct?._id, quantity, minimumQuantity]);

  const handlePlaceOrder = async () => {
    if (user?.role !== 'customer') {
      showToast('Please sign in with a customer account to place an order.', 'warning');
      navigateToLogin?.();
      return;
    }
    if (!selectedProduct || !pricing || pricingStatus !== 'ready') return;
    setOrderStatus('loading');
    setOrderError('');
    const selectedSize = sizes.find(size => (size?.id || size?._id || size?.name || String(size)) === productConfig.sizeId);
    const size = typeof selectedSize === 'object' && selectedSize ? {
      ...(Number.isFinite(Number(selectedSize.width)) ? { width: Number(selectedSize.width) } : {}),
      ...(Number.isFinite(Number(selectedSize.height)) ? { height: Number(selectedSize.height) } : {}),
      ...(selectedSize.unit ? { unit: selectedSize.unit } : {}),
    } : {};
    const orderNumber = `DH-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    try {
      const result = await createOrder({
        orderNumber,
        product: selectedProduct._id,
        configuration: {
          size,
          material: productConfig.materialId,
          quantity,
          additionalOptions: { finishId: productConfig.finishId, jobReference: productConfig.jobReference },
        },
        pricing: {
          unitPrice: Number(selectedProduct.pricing?.pricePerUnit || 0),
          subtotal: Number(pricing.subtotal),
          discount: Number(pricing.discountAmount || 0),
          tax: Number(pricing.taxAmount || 0),
          total: Number(pricing.totalAmount),
          currency: 'INR',
        },
        notes: productConfig.jobReference,
      });
      const createdOrder = result?.data;
      if (!createdOrder?._id || !createdOrder?.orderNumber) {
        throw new Error('The created order was not returned by the backend.');
      }
      setOrderStatus('ready');
      showToast(`Order ${createdOrder.orderNumber} submitted.`, 'success');
      navigate('orders');
    } catch (error) {
      setOrderStatus('error');
      setOrderError(error.response?.data?.message || error.message || 'Unable to submit your order.');
    }
  };

  const presetQuantities = productView.quantityOptions;
  const volumeDiscounts = Array.isArray(selectedProduct?.pricing?.volumeDiscounts) ? selectedProduct.pricing.volumeDiscounts : [];
  const activeDiscount = volumeDiscounts.filter(tier => quantity >= tier.minQuantity).sort((a, b) => b.minQuantity - a.minQuantity)[0];

  if (productsStatus === 'loading' || productStatus === 'loading') {
    return (
      <div className="bg-stone-100 min-h-screen py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="bg-white rounded-2xl border border-zinc-200 p-8">
            <h1 className="text-2xl font-black text-zinc-900">{text('product.emptyTitle')}</h1>
            <p className="text-sm text-zinc-600 mt-2">Loading product details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedProduct || productStatus !== 'ready') {
    return (
      <div className="bg-stone-100 min-h-screen py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="bg-white rounded-2xl border border-zinc-200 p-8">
            <h1 className="text-2xl font-black text-zinc-900">{text('product.emptyTitle')}</h1>
            <p role={productStatus === 'unavailable' || dataStatus === 'unavailable' ? 'alert' : undefined} className="text-sm text-zinc-600 mt-2">{productStatus === 'unavailable' ? productError || 'Product data is unavailable.' : productsStatus === 'unavailable' ? productsError || 'Product data is unavailable.' : dataStatus === 'unavailable' ? 'Website content is unavailable.' : text('product.noProduct')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-stone-100 min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Division Switcher Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6">
          {products.map(product => (
            <button
              key={product._id}
              onClick={() => navigateToDivision(product._id, 'product')}
              className={`px-3.5 py-2 rounded-lg text-xs font-mono whitespace-nowrap border transition-all ${
                product._id === selectedProduct._id
                  ? 'bg-zinc-950 text-amber-400 border-zinc-950 font-bold shadow'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400'
              }`}
            >
              {product.division} · {product.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Visual Preview & Technical Specs */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm">
              <DivisionArtPreview content={content} division={productView} />
              <div className="p-6">
                <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-amber-700 font-bold">{division.code || selectedProduct.division} {text('product.specificationSuffix')}</span>
                  <span className="text-xs font-mono text-zinc-500">{text('product.leadTimeLabel')}: {division.leadTime || '—'}</span>
                </div>
                <h1 className="text-2xl font-black text-zinc-900 mb-2">{productView.name}</h1>
                <p className="text-sm text-zinc-600 leading-relaxed mb-6">{productView.description}</p>

                {/* Info Tabs */}
                <div className="flex border-b border-zinc-200 mb-4">
                  {[
                    { id: 'specs', key: 'product.tabs.specs' },
                    { id: 'prepress', key: 'product.tabs.prepress' },
                    { id: 'volume', key: 'product.tabs.volume' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-2 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors ${
                        activeTab === tab.id
                          ? 'border-amber-600 text-zinc-900 font-bold'
                          : 'border-transparent text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      {text(tab.key)}
                    </button>
                  ))}
                </div>

                {activeTab === 'specs' && (
                  <ul className="space-y-2.5">
                    {productView.specs.map((s, idx) => (
                      <li key={idx} className="text-xs text-zinc-700 flex items-center gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {activeTab === 'prepress' && (
                  <div className="text-xs text-zinc-600 space-y-2 font-mono bg-stone-50 p-3.5 rounded-lg border border-zinc-200">
                    {division.prepressRules?.length ? division.prepressRules.map((rule, index) => (
                      <p key={index}>{typeof rule === 'string' ? rule : rule.label}</p>
                    )) : <p>{text('product.prepressUnavailable')}</p>}
                  </div>
                )}

                {activeTab === 'volume' && (
                  <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                    {volumeDiscounts.length ? volumeDiscounts.map((tier, index) => (
                      <div key={index} className="p-2.5 bg-stone-50 rounded border border-zinc-200">
                        <div className="font-bold text-zinc-900">{tier.minQuantity}</div>
                        <div className="text-emerald-700">{tier.discountPercentage}%</div>
                      </div>
                    )) : <p className="col-span-3 text-zinc-500">{text('product.volumeUnavailable')}</p>}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Spec Configurator & Live Price Calculator */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 shadow-sm space-y-7">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div>
                  <span className="text-xs font-mono text-zinc-500 uppercase">{text('product.stepLabel')}</span>
                  <h2 className="text-xl font-black text-zinc-900">{text('product.configureTitle')}</h2>
                </div>
                <span className="text-xs font-mono px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                  {division.availability || 'Available'}
                </span>
              </div>

              {/* Job Reference Name */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-zinc-600 font-bold mb-2">
                  {text('product.referenceLabel')}
                </label>
                <input
                  type="text"
                  value={productConfig.jobReference}
                  onChange={e => setProductConfig({ ...productConfig, jobReference: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm font-medium focus:outline-none focus:border-amber-600"
                  placeholder={text('product.referencePlaceholder')}
                />
              </div>

              {/* Dimensions / Format */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-zinc-600 font-bold mb-2.5">
                  {text('product.sizeLabel')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {productView.sizes.map((sz, index) => {
                    const sizeId = sz?.id || sz?._id || sz?.name || String(sz);
                    const sizeName = sz?.name || (typeof sz === 'string' ? sz : `Size ${index + 1}`);
                    return (
                    <button
                      key={sizeId}
                      onClick={() => setProductConfig({ ...productConfig, sizeId })}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        productConfig.sizeId === sizeId
                          ? 'bg-zinc-950 text-white border-zinc-950 shadow-md'
                          : 'bg-stone-50 text-zinc-800 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      <div className="text-xs font-bold">{sizeName}</div>
                      <div className={`text-[11px] font-mono mt-1 ${productConfig.sizeId === sizeId ? 'text-amber-400' : 'text-zinc-500'}`}>
                      </div>
                    </button>
                    ); })}
                </div>
              </div>

              {/* Substrate / Material */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-zinc-600 font-bold mb-2.5">
                  {text('product.materialLabel')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {productView.materials.map((mat, index) => {
                    const materialId = typeof mat === 'string' ? mat : mat?.id || mat?._id || mat?.name || String(index);
                    const materialName = typeof mat === 'string' ? mat : mat?.name || 'Material';
                    const materialDescription = typeof mat === 'string' ? '' : mat?.description || '';
                    return (
                    <button
                      key={materialId}
                      onClick={() => setProductConfig({ ...productConfig, materialId })}
                      className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                        productConfig.materialId === materialId
                          ? 'bg-amber-50/70 border-amber-600 ring-1 ring-amber-600'
                          : 'bg-white border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-zinc-900">{materialName}</div>
                        <div className="text-xs font-mono text-zinc-500 mt-0.5">
                          {materialDescription}
                        </div>
                      </div>
                    </button>
                    ); })}
                </div>
              </div>

              {/* Protective Finish / Hardware */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-zinc-600 font-bold mb-2.5">
                  {text('product.finishLabel')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {productView.finishes.map(fin => (
                    <button
                      key={fin.id}
                      onClick={() => setProductConfig({ ...productConfig, finishId: fin.id })}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        productConfig.finishId === fin.id
                          ? 'bg-amber-50/70 border-amber-600 ring-1 ring-amber-600'
                          : 'bg-white border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      <div className="text-xs font-bold text-zinc-900">{fin.name}</div>
                      <div className="text-xs font-mono text-amber-700 mt-1">
                        {fin.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity & Volume Discount Selector */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <label className="text-xs font-mono uppercase tracking-wider text-zinc-600 font-bold">
                    {text('product.quantityLabel')} ({text('product.minimumQuantity')}: {productView.minQty})
                  </label>
                  {activeDiscount && (
                    <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                      {activeDiscount.discountPercentage}% {text('product.discountApplied')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 mb-3">
                  {presetQuantities.map(q => (
                    <button
                      key={q}
                      onClick={() => setProductConfig({ ...productConfig, quantity: q })}
                      className={`px-3.5 py-2 rounded-lg font-mono text-xs font-bold border transition-all ${
                        productConfig.quantity === q
                          ? 'bg-zinc-900 text-amber-400 border-zinc-900'
                          : 'bg-stone-50 text-zinc-700 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {q.toLocaleString()} {text('product.pieces')}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-500">{text('product.customQuantity')}</span>
                  <input
                    type="number"
                    min={productView.minQty}
                    value={productConfig.quantity}
                    onChange={e => setProductConfig({
                      ...productConfig,
                      quantity: Math.max(productView.minQty, parseInt(e.target.value, 10) || productView.minQty)
                    })}
                    className="w-32 px-3 py-2 rounded-lg border border-zinc-300 font-mono text-sm font-bold"
                  />
                </div>
              </div>

              {/* Live Price Calculator Summary Box */}
              <div className="bg-zinc-950 text-white rounded-xl p-6 border border-zinc-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800">
                  <div>
                    <span className="text-[11px] font-mono text-amber-400 uppercase tracking-widest">
                      {text('product.backendQuote')}
                    </span>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="text-3xl sm:text-4xl font-black font-mono text-white">
                        {pricingStatus === 'loading' ? 'Calculating...' : pricingStatus === 'ready' ? pricing.totalAmount : text('product.priceUnavailable')}
                      </span>
                      <span className="text-xs font-mono text-zinc-400">
                        {pricingStatus === 'ready' ? `Total incl. tax (${pricing.quantity} pcs)` : pricingError || text('product.pricingUnavailable')}
                      </span>
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono text-xs text-zinc-400 space-y-1">
                    <div>{text('product.dispatchLabel')}: <span className="text-white">{division.leadTime || '—'}</span></div>
                    <div>{text('product.proofLabel')}: <span className="text-emerald-400">{division.proofAvailability || '—'}</span></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-5">
                  <button
                    onClick={() => navigate('designer')}
                    className="py-3.5 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg"
                  >
                    <Sparkles className="w-4 h-4" />
                    {text('product.customizeCta')}
                  </button>
                  <button
                    onClick={handlePlaceOrder}
                    disabled={pricingStatus !== 'ready' || orderStatus === 'loading'}
                    className="py-3.5 px-5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs uppercase tracking-wider border border-zinc-700 flex items-center justify-center gap-2 transition-all"
                  >
                    <Upload className="w-4 h-4 text-amber-400" />
                    {orderStatus === 'loading' ? 'Submitting…' : text('product.submitOrderCta')}
                  </button>
                </div>
                {orderError && <p role="alert" className="pt-3 text-sm text-red-300">{orderError}</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



export default Product;
