import { getContentText } from '../../services/siteContentApi.js';

export default function DivisionArtPreview({content,  division, compact = false }) {
  const previewLabel = getContentText(content, 'catalog.previewLabel');
  const accent = division?.accent || '#a1a1aa';

  return (
    <div className={`relative overflow-hidden bg-zinc-900 border-b border-zinc-800 flex items-center justify-center ${compact ? 'h-44' : 'h-56'}`}>
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'linear-gradient(to right, #52525b 1px, transparent 1px), linear-gradient(to bottom, #52525b 1px, transparent 1px)',
          backgroundSize: '20px 20px'
        }}
      />
      <div className="absolute top-2.5 left-2.5 w-3 h-3 border-t border-l border-zinc-500" />
      <div className="absolute top-2.5 right-2.5 w-3 h-3 border-t border-r border-zinc-500" />
      <div className="absolute bottom-2.5 left-2.5 w-3 h-3 border-b border-l border-zinc-500" />
      <div className="absolute bottom-2.5 right-2.5 w-3 h-3 border-b border-r border-zinc-500" />

      <div
        className="relative w-40 h-24 rounded-xl border-2 border-dashed flex items-center justify-center"
        style={{ borderColor: accent, backgroundColor: `${accent}18` }}
      >
        <span className="text-xs font-mono uppercase tracking-widest text-zinc-300">
          {division?.name || previewLabel}
        </span>
      </div>
    </div>
  );
}
