import { useMemo, useState } from 'react';

const Gallery = ({ products = [], productsStatus = 'loading', productsError = '', navigateToDivision }) => {
  const [selectedDiv, setSelectedDiv] = useState('ALL');
  const [failedImages, setFailedImages] = useState(() => new Set());
  const divisions = useMemo(() => [...new Set(products.map(product => product.division).filter(Boolean))], [products]);
  const items = useMemo(() => products
    .filter(product => selectedDiv === 'ALL' || product.division === selectedDiv)
    .flatMap(product => (Array.isArray(product.images) ? product.images : [])
      .filter(Boolean)
      .map((image, index) => ({ ...product, image, imageIndex: index, imageKey: `${product._id || product.slug}-${index}` }))), [products, selectedDiv]);
  const title = value => value.replaceAll('-', ' ').replace(/\b\w/g, letter => letter.toUpperCase());

  return (
    <div className="bg-stone-100 min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <span className="text-xs font-mono text-amber-700 uppercase tracking-widest font-bold">PRODUCT IMAGE GALLERY</span>
          <h1 className="text-3xl sm:text-4xl font-black text-zinc-900 mt-1">Print &amp; Fabrication Work</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">Images shown here come from published product records.</p>

          <div className="flex flex-wrap gap-2 mt-6" aria-label="Filter gallery by division">
            <button type="button" onClick={() => setSelectedDiv('ALL')} aria-pressed={selectedDiv === 'ALL'} className={`px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase ${selectedDiv === 'ALL' ? 'bg-zinc-950 text-amber-400 font-bold' : 'bg-white border border-zinc-200 text-zinc-700'}`}>
              All Products
            </button>
            {divisions.map(division => (
              <button type="button" key={division} onClick={() => setSelectedDiv(division)} aria-pressed={selectedDiv === division} className={`px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase ${selectedDiv === division ? 'bg-zinc-950 text-amber-400 font-bold' : 'bg-white border border-zinc-200 text-zinc-700'}`}>
                {title(division)}
              </button>
            ))}
          </div>
        </div>

        {productsStatus === 'loading' ? (
          <div role="status" className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">Loading product images…</div>
        ) : productsStatus === 'unavailable' ? (
          <div role="alert" className="bg-white rounded-2xl border border-red-200 p-8 text-center text-sm text-red-700">{productsError || 'Product images are currently unavailable.'}</div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center">
            <h2 className="text-lg font-bold text-zinc-900">No product images available</h2>
            <p className="text-sm text-zinc-500 mt-2">Published products with images will appear here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(product => {
              const imageFailed = failedImages.has(product.imageKey);
              return (
                <article key={product.imageKey} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                  <div className="aspect-[4/3] bg-zinc-100">
                    {!imageFailed ? (
                      <img
                        src={product.image}
                        alt={`${product.name || 'Product'} image ${product.imageIndex + 1}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                        onError={() => setFailedImages(current => new Set(current).add(product.imageKey))}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center px-5 text-center text-sm text-zinc-500">This product image could not be loaded.</div>
                    )}
                  </div>
                  <div className="p-5">
                    <p className="text-[10px] font-mono uppercase tracking-widest text-amber-700">{title(product.division || '')}</p>
                    <h2 className="mt-1 text-lg font-bold text-zinc-900">{product.name}</h2>
                    {product.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-600">{product.description}</p>}
                    <button type="button" onClick={() => navigateToDivision(product._id || product.division, 'product')} className="mt-4 rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-bold text-amber-400 transition-colors hover:bg-zinc-800">
                      View Product
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Gallery;
