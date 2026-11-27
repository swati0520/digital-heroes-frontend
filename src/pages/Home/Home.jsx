import { ArrowRight, Check, ChevronRight, Layers, Printer, Sparkles } from 'lucide-react';
import DivisionArtPreview from '../../components/common/DivisionArtPreview';



const Home = ({content, products = [], productsStatus, divisionsState = [], dataStatus, navigate, navigateToDivision }) => {
  const metrics = Array.isArray(content?.home?.metrics) ? content.home.metrics : [];
  const steps = Array.isArray(content?.home?.workflow?.steps) ? content.home.workflow.steps : [];
  const siteDivisions = Array.isArray(divisionsState) ? divisionsState : [];
  const divisionsFromContent = siteDivisions.map(division => {
    const product = products.find(item => item.division === division.id);
    return product ? { ...division, productId: product._id, startingPrice: product.pricing?.basePrice, currency: product.pricing?.currency || 'INR' } : null;
  }).filter(Boolean).slice(0, 6);
  const representedDivisions = new Set(siteDivisions.map(division => division.id));
  const divisionsFromProducts = products
    .filter(product => !representedDivisions.has(product.division))
    .map(product => ({
      id: product._id,
      productId: product._id,
      name: product.name,
      description: product.description || '',
      code: product.division || '',
      startingPrice: product.pricing?.basePrice,
      currency: product.pricing?.currency || 'INR',
      sizes: product.configuration?.sizes || [],
      materials: product.configuration?.materials || [],
      specs: product.configuration?.materials || [],
    }));
  const divisions = [...divisionsFromContent, ...divisionsFromProducts].slice(0, 6);
  const emptyMessage = productsStatus === 'loading' || dataStatus === 'loading' ? 'Loading product data...' : productsStatus === 'unavailable' || dataStatus === 'unavailable' ? 'Product data is unavailable.' : 'No products available.';

  return (
    <div className="bg-stone-100 text-zinc-900">
      {/* Boutique-Industrial Hero Section */}
      <section className="relative bg-zinc-950 text-white overflow-hidden border-b border-zinc-800">
        <div
          className="absolute inset-0 opacity-15"
          style={{
            backgroundImage: 'radial-gradient(#f59e0b 1px, transparent 1px)',
            backgroundSize: '28px 28px'
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 relative">
          <div className="grid min-w-0 grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="min-w-0 lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-xs font-mono text-amber-400">
                <Printer className="w-3.5 h-3.5" />
                <span>PRECISION WEB-TO-PRINT &amp; CNC FABRICATION</span>
              </div>

              <h1 className="min-w-0 break-words text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08]">
                Industrial-Grade Print.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
                  Engineered Online.
                </span>
              </h1>

              <div className="flex flex-wrap gap-4 pt-2">
                <button
                  onClick={() => navigate('designer')}
                  className="px-6 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm tracking-wide flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  Launch Web-to-Print Studio
                </button>
                <button
                  onClick={() => navigate('catalog')}
                  className="px-6 py-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-sm border border-zinc-700 flex items-center gap-2 transition-all"
                >
                  Explore Products
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Key Press Metrics */}
              <div className="grid grid-cols-3 gap-6 pt-8 border-t border-zinc-800/80 max-w-xl">
                {metrics.length ? metrics.map((metric, index) => (
                  <div key={metric.id || index}>
                    <div className={'text-2xl font-black font-mono ' + (index === 1 ? 'text-amber-400' : 'text-white')}>
                      {metric.value ?? '—'}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">{metric.label}</div>
                  </div>
                )) : <p className="col-span-3 text-xs text-zinc-400">{dataStatus === 'loading' ? 'Loading metrics...' : dataStatus === 'unavailable' ? 'Metrics are unavailable.' : 'No metrics available.'}</p>}
              </div>
            </div>

            {/* Right Interactive Quick-Spec Card */}
            <div className="min-w-0 lg:col-span-5">
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4 mb-5">
                  <div>
                    <span className="text-[11px] font-mono text-amber-400 uppercase tracking-widest">
                      DIRECT PRODUCTION ROUTING
                    </span>
                    <h3 className="text-lg font-bold text-white mt-0.5">Select a Print Division</h3>
                  </div>
                  <Layers className="w-5 h-5 text-zinc-500" />
                </div>

                <div className="space-y-2.5">
                  {divisions.length === 0 ? (
                    <p className="rounded-xl border border-zinc-700 p-4 text-sm text-zinc-400">
                      {emptyMessage}
                    </p>
                  ) : divisions.map(div => (
                    <button
                      key={div.id}
                      onClick={() => navigateToDivision(div.id, 'product')}
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 hover:bg-zinc-800 border border-zinc-800/90 hover:border-amber-500/50 transition-all group text-left"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="text-[10px] font-mono font-bold px-2 py-1 rounded"
                          style={{ backgroundColor: `${div.accent}20`, color: div.accent }}
                        >
                          {div.code || '—'}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors">
                            {div.name || 'Unnamed division'}
                          </div>
                          <div className="text-xs text-zinc-500">From {div.startingPrice ?? '—'} {div.currency || ''} {div.unit || ''}</div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Six Divisions Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-amber-700 font-bold">
              SPECIALIZED FABRICATION DIVISIONS
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-zinc-900 tracking-tight mt-1">
              Product Divisions
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {divisions.length === 0 ? (
            <p className="md:col-span-2 lg:col-span-3 rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
              {emptyMessage}
            </p>
          ) : divisions.map(div => (
            <div
              key={div.id}
              className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:border-zinc-300 transition-all flex flex-col justify-between group"
            >
              <div>
                <DivisionArtPreview content={content} division={div} />
                <div className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xl font-bold text-zinc-900 group-hover:text-amber-700 transition-colors">
                      {div.name || 'Unnamed division'}
                    </h3>
                    <span className="text-xs font-mono font-bold text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded">
                      From {div.startingPrice ?? '—'} {div.currency || ''}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
                    {div.tagline}
                  </p>
                  <p className="text-sm text-zinc-600 leading-relaxed mb-5">
                    {div.description}
                  </p>
                  <ul className="space-y-1.5 border-t border-zinc-100 pt-4">
                    {(Array.isArray(div.specs) ? div.specs : []).slice(0, 3).map((spec, idx) => (
                      <li key={idx} className="text-xs text-zinc-700 flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="px-6 pb-6 pt-2 flex gap-2.5">
                <button
                  onClick={() => navigateToDivision(div.id, 'product')}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Configure &amp; Price
                </button>
                <button
                  onClick={() => navigateToDivision(div.id, 'designer')}
                  className="py-2.5 px-3.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-900 hover:text-zinc-950 border border-amber-500/30 text-xs font-bold transition-colors"
                  title="Open in Web-to-Print Designer"
                >
                  Design CAD
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Boutique-Industrial Workflow Strip */}
      <section className="bg-zinc-900 text-white py-16 border-y border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-mono text-amber-400 uppercase tracking-widest">
              ZERO-SURPRISE PRE-PRESS PIPELINE
            </span>
            <h2 className="text-3xl font-black mt-1">From Browser Canvas to Press Floor</h2>
          </div>

          {steps.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {steps.map((item, index) => (
              <div key={item.step || index} className="bg-zinc-950 border border-zinc-800 rounded-xl p-6">
                <span className="text-xs font-mono font-bold text-amber-400 px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/20">
                  STEP {item.step || String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="text-lg font-bold mt-4 mb-2">{item.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div> : <p className="text-center text-sm text-zinc-400">{dataStatus === 'loading' ? 'Loading workflow...' : dataStatus === 'unavailable' ? 'Workflow details are unavailable.' : 'No workflow steps available.'}</p>}
        </div>
      </section>
    </div>
  );
}



export default Home;
