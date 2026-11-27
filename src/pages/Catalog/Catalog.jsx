import { useMemo, useState } from 'react';
import { Search, Sliders, Sparkles } from 'lucide-react';
import DivisionArtPreview from '../../components/common/DivisionArtPreview';

const Catalog = ({content, products = [], productsStatus, productsError, divisionsState = [], dataStatus, navigateToDivision }) => {
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const productDivisions = useMemo(() => [...new Set(products.map(product => product.division).filter(Boolean))], [products]);

  const filteredProducts = products.filter(product => {
    const matchesFilter = activeFilter === 'ALL' || product.division === activeFilter;
    const searchable = [product.name, product.division, product.description, ...(product.configuration?.materials || [])]
      .filter(value => typeof value === 'string').join(' ').toLowerCase();
    const matchesSearch = searchable.includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="bg-stone-100 min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="bg-zinc-950 text-white rounded-2xl p-8 sm:p-10 mb-8 border border-zinc-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <span className="text-xs font-mono text-amber-400 uppercase tracking-widest">
                DIGITAL HEROES PRODUCT CATALOGUE
              </span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight mt-1">
                Product Divisions
              </h1>
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2 mt-6 pt-6 border-t border-zinc-800">
            <button
              onClick={() => setActiveFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-mono uppercase transition-all ${
                activeFilter === 'ALL'
                  ? 'bg-amber-500 text-zinc-950 font-bold'
                  : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-zinc-800'
              }`}
            >
              All Divisions
            </button>
            {productDivisions.map(division => (
              <button
                key={division}
                onClick={() => setActiveFilter(division)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-mono uppercase transition-all ${
                  activeFilter === division
                    ? 'bg-amber-500 text-zinc-950 font-bold'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-zinc-800'
                }`}
              >
                {division.replaceAll('-', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Catalogue Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {productsStatus === 'loading' ? (
            <div className="md:col-span-2 bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">Loading products...</div>
          ) : productsStatus === 'unavailable' ? (
            <div role="alert" className="md:col-span-2 bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">{productsError || 'Product data is unavailable. Please try again later.'}</div>
          ) : filteredProducts.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">
              {products.length === 0 ? 'No products available.' : 'No products match your search.'}
            </div>
          ) : filteredProducts.map(product => {
            const division = divisionsState.find(item => item.id === product.division);
            const materials = Array.isArray(product.configuration?.materials) ? product.configuration.materials : [];
            return (
            <div
              key={product._id}
              className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col"
            >
              <DivisionArtPreview content={content} division={{ ...division, name: product.name }} />
              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div>
                      <span className="text-xs font-mono text-zinc-400">{product.division.replaceAll('-', ' ')} • Min Qty: {product.configuration?.minQuantity ?? 1}</span>
                      <h2 className="text-2xl font-black text-zinc-900">{product.name}</h2>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-zinc-500 block">Starting at</span>
                      <span className="text-xl font-black font-mono text-amber-700">
                        {product.pricing?.basePrice ?? '—'}
                      </span>
                      <span className="text-[11px] text-zinc-500 block">Base price</span>
                    </div>
                  </div>

                  <p className="text-sm text-zinc-600 leading-relaxed mb-5">
                    {product.description || 'No description available.'}
                  </p>

                  {/* Available Substrates Preview */}
                  <div className="mb-6">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 font-bold block mb-2">
                      Available Stock Substrates:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {materials.map((material, index) => (
                        <span
                          key={`${material}-${index}`}
                          className="text-xs px-2.5 py-1 rounded bg-stone-100 border border-zinc-200 text-zinc-800 font-medium"
                        >
                          {material}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-zinc-100">
                  <button
                    onClick={() => navigateToDivision(product._id, 'product')}
                    className="flex-1 py-3 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                  >
                    <Sliders className="w-4 h-4 text-amber-400" />
                    Configure Specs &amp; Live Quote
                  </button>
                  <button
                    onClick={() => navigateToDivision(product.division, 'designer')}
                    className="py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    Open Designer
                  </button>
                </div>
              </div>
            </div>
          ); })}
        </div>
      </div>
    </div>
  );
}



export default Catalog;
