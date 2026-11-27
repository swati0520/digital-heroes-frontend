import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, Download, Eye, Move, Save, Square, Trash2, Type, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getContentText } from '../../services/siteContentApi.js';
import { createDesign, exportDesignPdf, exportDesignPng, getDesignById, updateDesign } from '../../services/designService.js';
import { getProductById } from '../../services/productApi.js';
const Designer = ({content, products = [], productsStatus, productsError, divisionsState = [], selectedDivisionId, setSelectedDivisionId, selectedDesignId, showToast }) => {
  const labels = {
    'states.backendUnavailable': 'This action is unavailable right now.',
    'states.unavailable': 'Unavailable',
    'designer.initialTitle': 'Untitled design',
    'designer.newText': 'CUSTOM TEXT',
    'designer.uploadSuccess': 'Artwork "{filename}" placed onto print canvas.',
    'designer.studioBadge': 'W2P STUDIO CAD',
    'designer.customLayoutSuffix': '— Custom Layout',
    'designer.saveDesign': 'Save Design',
    'designer.localProofPreview': 'Local Proof Preview',
    'designer.toolsHeading': 'ADD ARTWORK ELEMENTS',
    'designer.addText': 'Add Text',
    'designer.uploadLogo': 'Upload Logo',
    'designer.addPlateBox': 'Add Plate Box',
    'designer.addSealRing': 'Add Seal Ring',
    'designer.backgroundHeading': 'SUBSTRATE BASE FILL',
    'designer.boundariesHeading': 'PRE-PRESS BOUNDARIES',
    'designer.safeAreaGuides': 'Safe-Area Guides',
    'designer.trimGuide': 'Red: Trim / Die-Cut Line',
    'designer.safeGuide': 'Cyan: Safe Text Margin',
    'designer.layersHeading': 'CANVAS LAYERS',
    'designer.elementTypes.rect': 'RECT', 'designer.elementTypes.circle': 'CIRCLE',
    'designer.elementTypes.badge': 'BADGE', 'designer.elementTypes.image': 'IMAGE',
    'designer.formatLabel': 'FORMAT', 'designer.uploadedArtworkAlt': 'Uploaded artwork',
    'designer.canvasInstructions': 'DRAG ELEMENTS TO REPOSITION • USE RIGHT INSPECTOR TO SCALE, ROTATE & COLOR',
    'designer.inspectorHeading': 'ELEMENT INSPECTOR', 'designer.deleteLayer': 'Delete Layer',
    'designer.noSelectionHelp': 'Select a canvas element to edit it.',
    'designer.textContent': 'TEXT CONTENT', 'designer.fontFamily': 'TYPOGRAPHY FAMILY',
    'designer.fontSize': 'FONT SIZE', 'designer.elementWidth': 'ELEMENT WIDTH',
    'designer.rotationAngle': 'ROTATION ANGLE', 'designer.spotInkColor': 'SPOT INK COLOR',
    'designer.positionX': 'X', 'designer.positionY': 'Y',
    'designer.proofSheetHeading': 'PRE-PRESS DIGITAL PROOF SHEET',
    'designer.divisionLabel': 'DIVISION', 'designer.colorLabel': 'COLOR',
    'designer.canvasPreview': 'Canvas preview', 'designer.bleedCheck': 'BLEED CHECK',
    'designer.notVerified': 'NOT VERIFIED', 'designer.approveProof': 'Approve Proof & Send to Press',
    'designer.returnToEditor': 'Return to Editor',
  };
  const text = key => getContentText(content, key) || labels[key] || '';
  const designerContent = content.designer || {};
  const [savedDesign, setSavedDesign] = useState(null);
  const [saveState, setSaveState] = useState('idle');
  const [loadError, setLoadError] = useState('');
  const [exportState, setExportState] = useState('');
  const [exportError, setExportError] = useState('');

  const [designTitle, setDesignTitle] = useState(text('designer.initialTitle'));
  const [canvasBg, setCanvasBg] = useState(designerContent.canvasBackground || '#18181B');
  const [showBleedGuides, setShowBleedGuides] = useState(true);
  const [proofModalOpen, setProofModalOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [elements, setElements] = useState([]);
  const [selectedElId, setSelectedElId] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!selectedDesignId) {
      setSavedDesign(null);
      setDesignTitle(text('designer.initialTitle'));
      setElements([]);
      setSelectedElId(null);
      setSaveState('idle');
      return undefined;
    }
    let active = true;
    const loadDesign = async () => {
      setSaveState('loading');
      setLoadError('');
      try {
        const result = await getDesignById(selectedDesignId);
        const design = result?.data;
        if (!design || typeof design !== 'object') throw new Error('Design response was invalid.');
        const productId = typeof design.product === 'object' ? design.product?._id : design.product;
        const productResult = await getProductById(productId);
        if (!productResult?.data) throw new Error('The design product could not be loaded.');
        if (!active) return;
        setSavedDesign(design);
        setDesignTitle(design.name || text('designer.initialTitle'));
        setElements(Array.isArray(design.elements) ? design.elements.map((element, index) => ({ ...element, id: element.id || `saved-${index}` })) : []);
        setSelectedDivisionId(productResult.data.division);
        setSaveState('ready');
      } catch (error) {
        if (active) {
          setLoadError(error.response?.data?.message || error.message || 'Unable to load this design.');
          setSaveState('error');
        }
      }
    };
    loadDesign();
    return () => { active = false; };
  }, [selectedDesignId]);

  const division = divisionsState.find(d => d.id === selectedDivisionId) || divisionsState[0] || null;
  const selectedProduct = products.find(product => product._id === selectedDivisionId || product.slug === selectedDivisionId || product.division === division?.id || product.division === selectedDivisionId);

  const selectedEl = elements.find(el => el.id === selectedElId);

  const updateSelectedEl = (patch) => {
    if (!selectedElId) return;
    setElements(prev => prev.map(el => (el.id === selectedElId ? { ...el, ...patch } : el)));
  };

  const handleAddText = () => {
    const newEl = {
      id: `el-${Date.now()}`,
      type: 'text',
      text: text('designer.newText'),
      x: 95,
      y: 110,
      fontSize: 18,
      fontFamily: 'font-sans',
      fontWeight: 'font-bold',
      color: '#F59E0B',
      rotation: 0
    };
    setElements([...elements, newEl]);
    setSelectedElId(newEl.id);
  };

  const handleAddShape = (shapeType) => {
    const newEl = {
      id: `el-${Date.now()}`,
      type: shapeType,
      x: 120,
      y: 85,
      width: 90,
      height: 90,
      color: '#F59E0B',
      borderColor: '#FFFFFF',
      rotation: 0
    };
    setElements([...elements, newEl]);
    setSelectedElId(newEl.id);
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const newEl = {
        id: `el-${Date.now()}`,
        type: 'image',
        src: ev.target.result,
        x: 110,
        y: 70,
        width: 110,
        height: 110,
        rotation: 0
      };
      setElements(prev => [...prev, newEl]);
      setSelectedElId(newEl.id);
      showToast(text('designer.uploadSuccess').replace('{filename}', file.name));
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteSelected = () => {
    if (!selectedElId) return;
    setElements(elements.filter(el => el.id !== selectedElId));
    setSelectedElId(null);
  };

  // Pointer Drag Handling (Mouse & Touch)
  const handlePointerDown = (e, el) => {
    e.stopPropagation();
    setSelectedElId(el.id);
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    setDraggingId(el.id);
    setDragOffset({ x: clientX - el.x * zoom, y: clientY - el.y * zoom });
  };

  const handlePointerMove = (e) => {
    if (!draggingId) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const nextX = Math.max(0, Math.min(310, Math.round((clientX - dragOffset.x) / zoom)));
    const nextY = Math.max(0, Math.min(220, Math.round((clientY - dragOffset.y) / zoom)));
    setElements(prev => prev.map(el => (el.id === draggingId ? { ...el, x: nextX, y: nextY } : el)));
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  const handleSaveDesign = async () => {
    if (!selectedProduct?._id) {
      showToast('Choose a product division before saving this design.', 'error');
      return;
    }
    setSaveState('saving');
    setLoadError('');
    const selectedSize = selectedProduct.configuration?.sizes?.[0];
    const width = Number(selectedSize?.width) || 360;
    const height = Number(selectedSize?.height) || 255;
    const payload = {
      name: designTitle.trim() || text('designer.initialTitle'),
      canvas: { width: 360, height: 255, unit: 'px' },
      printArea: { width, height },
      elements,
      isSaved: true,
    };
    try {
      const result = savedDesign?._id
        ? await updateDesign(savedDesign._id, payload)
        : await createDesign({ ...payload, product: selectedProduct._id });
      if (!result?.data) throw new Error('The saved design was not returned by the backend.');
      setSavedDesign(result.data);
      setSaveState('ready');
      showToast('Design saved.', 'success');
    } catch (error) {
      setSaveState('error');
      setLoadError(error.response?.data?.message || error.message || 'Unable to save this design.');
      showToast(error.response?.data?.message || error.message || 'Unable to save this design.', 'error');
    }
  };

  const handleExport = async format => {
    const designId = savedDesign?._id || savedDesign?.id;
    if (!designId || exportState) return;
    setExportState(format);
    setExportError('');
    try {
      const result = format === 'pdf'
        ? await exportDesignPdf(designId)
        : await exportDesignPng(designId);
      if (!(result?.blob instanceof Blob) || result.blob.size === 0) {
        throw new Error(`The ${format.toUpperCase()} export did not return a file.`);
      }

      const dispositionName = result.contentDisposition?.match(/filename\*?=(?:UTF-8''|\")?([^;\"]+)/i)?.[1];
      const filename = dispositionName
        ? decodeURIComponent(dispositionName.trim())
        : `${(designTitle.trim() || 'design').replace(/[\\/:*?\"<>|]+/g, '-')}.${format}`;
      const objectUrl = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast(`${format.toUpperCase()} file downloaded.`, 'success');
    } catch (error) {
      let message = error.response?.data?.message || error.message || `Unable to export ${format.toUpperCase()}.`;
      if (error.response?.data instanceof Blob) {
        try {
          const payload = JSON.parse(await error.response.data.text());
          message = payload.message || message;
        } catch {
          // Keep the request error when the server did not return JSON.
        }
      }
      setExportError(message);
      showToast(message, 'error');
    } finally {
      setExportState('');
    }
  };

  const handleApproveProofAndOrder = () => {
    showToast(text('states.backendUnavailable'), 'error');
  };

  const swatches = designerContent.swatches || ['#FFFFFF', '#09090B', '#F59E0B', '#EA580C', '#10B981', '#3B82F6', '#EF4444', '#A1A1AA'];
  const fontOptions = designerContent.fonts || [
    { value: 'font-sans', label: 'Industrial Grotesk (Sans)' },
    { value: 'font-mono', label: 'Technical Stencil (Mono)' },
    { value: 'font-serif', label: 'Editorial Heritage (Serif)' },
  ];
  const backgroundOptions = designerContent.backgroundOptions || ['#18181B', '#FFFFFF', '#F4F4F5', '#D97706', '#065F46', '#1E3A8A', '#7F1D1D'];

  return (
    <div
      className="bg-zinc-950 text-zinc-100 min-h-screen flex flex-col"
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
    >
      {/* Designer Top Studio Bar */}
      <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 font-mono text-xs font-bold">
              {text('designer.studioBadge')}
            </span>
            <input
              type="text"
              value={designTitle}
              onChange={e => setDesignTitle(e.target.value)}
              className="bg-zinc-950 border border-zinc-700 rounded px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-amber-500 w-56 sm:w-72"
            />
            <select
              value={selectedDivisionId || ''}
              onChange={e => {
                const d = divisionsState.find(item => item.id === e.target.value);
                setSelectedDivisionId(e.target.value);
                if (d) setDesignTitle(d.name + ' ' + text('designer.customLayoutSuffix'));
              }}
              className="hidden md:block bg-zinc-950 border border-zinc-700 rounded px-3 py-1.5 text-xs font-mono text-zinc-300"
            >
              {divisionsState.length === 0 ? (
                <option value="">{text('states.backendUnavailable')}</option>
              ) : divisionsState.map(d => (
                <option key={d.id} value={d.id}>{d.code}: {d.name}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSaveDesign}
              disabled={productsStatus !== 'ready' || saveState === 'saving' || saveState === 'loading'}
              className="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              {saveState === 'saving' ? 'Saving…' : text('designer.saveDesign')}
            </button>
            <button type="button" aria-label="Export design as PDF" onClick={() => handleExport('pdf')} disabled={!(savedDesign?._id || savedDesign?.id) || Boolean(exportState)} title={!(savedDesign?._id || savedDesign?.id) ? 'Save this design before exporting.' : undefined} className="px-2.5 sm:px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 flex items-center gap-1.5 disabled:opacity-50">
              <Download className="w-3.5 h-3.5 text-amber-400" /><span className="hidden sm:inline">{exportState === 'pdf' ? 'Exporting PDF…' : 'Export PDF'}</span><span className="sm:hidden">PDF</span>
            </button>
            <button type="button" aria-label="Export design as PNG" onClick={() => handleExport('png')} disabled={!(savedDesign?._id || savedDesign?.id) || Boolean(exportState)} title={!(savedDesign?._id || savedDesign?.id) ? 'Save this design before exporting.' : undefined} className="px-2.5 sm:px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 flex items-center gap-1.5 disabled:opacity-50">
              <Download className="w-3.5 h-3.5 text-amber-400" /><span className="hidden sm:inline">{exportState === 'png' ? 'Exporting PNG…' : 'Export PNG'}</span><span className="sm:hidden">PNG</span>
            </button>
            <button
              onClick={() => setProofModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg"
            >
              <Eye className="w-3.5 h-3.5" />
              {text('designer.localProofPreview')}
            </button>
          </div>
        </div>
      </div>
      {(loadError || exportError || (productsStatus === 'unavailable' && productsError)) && <p role="alert" className="mx-4 mt-3 text-sm text-red-300">{loadError || exportError || productsError}</p>}

      {/* Main Studio Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Tool Dock */}
        <div className="lg:col-span-3 bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-5">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 font-bold block mb-2.5">
              {text('designer.toolsHeading')}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleAddText}
                className="p-3 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors"
              >
                <Type className="w-4 h-4 text-amber-400" />
                {text('designer.addText')}
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-3 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors"
              >
                <Upload className="w-4 h-4 text-emerald-400" />
                {text('designer.uploadLogo')}
              </button>
              <button
                onClick={() => handleAddShape('rect')}
                className="p-3 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors"
              >
                <Square className="w-4 h-4 text-blue-400" />
                {text('designer.addPlateBox')}
              </button>
              <button
                onClick={() => handleAddShape('circle')}
                className="p-3 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors"
              >
                <Circle className="w-4 h-4 text-purple-400" />
                {text('designer.addSealRing')}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </div>

          {/* Substrate Base Color */}
          <div className="pt-4 border-t border-zinc-800">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 font-bold block mb-2.5">
              {text('designer.backgroundHeading')}
            </span>
            <div className="flex flex-wrap gap-2">
              {backgroundOptions.map(hex => (
                <button
                  key={hex}
                  onClick={() => setCanvasBg(hex)}
                  className={`w-7 h-7 rounded-md border-2 transition-transform ${
                    canvasBg === hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {/* Pre-Press Guides Toggle */}
          <div className="pt-4 border-t border-zinc-800 space-y-2.5">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 font-bold block">
              {text('designer.boundariesHeading')}
            </span>
            <button
              onClick={() => setShowBleedGuides(!showBleedGuides)}
              className="w-full py-2 px-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono flex items-center justify-between"
            >
              <span>{text('designer.safeAreaGuides')}</span>
              <span className={showBleedGuides ? 'text-emerald-400 font-bold' : 'text-zinc-500'}>
                {text(showBleedGuides ? 'designer.visible' : 'designer.hidden')}
              </span>
            </button>
            <div className="text-[11px] font-mono text-zinc-500 space-y-1 pt-1">
              <p className="flex items-center gap-2">
                <span className="w-2.5 h-0.5 bg-red-500 inline-block" /> {text('designer.trimGuide')}
              </p>
              <p className="flex items-center gap-2">
                <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> {text('designer.safeGuide')}
              </p>
            </div>
          </div>

          {/* Layer Stack */}
          <div className="pt-4 border-t border-zinc-800">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 font-bold block mb-2">
              {text('designer.layersHeading')} ({elements.length})
            </span>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {elements.map((el, idx) => (
                <button
                  key={el.id}
                  onClick={() => setSelectedElId(el.id)}
                  className={`w-full px-2.5 py-1.5 rounded text-left text-xs font-mono flex items-center justify-between ${
                    selectedElId === el.id
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="truncate">
                    {idx + 1}. {el.type === 'text' ? el.text : text('designer.elementTypes.' + el.type)}
                  </span>
                  <Move className="w-3 h-3 opacity-60 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center Interactive Print Canvas */}
        <div className="lg:col-span-6 bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-6 flex flex-col items-center justify-between relative overflow-hidden">
          {/* Canvas Top Status Bar */}
          <div className="w-full flex items-center justify-between text-[11px] font-mono text-zinc-400 mb-4">
            <span>{text('designer.formatLabel')}: {division?.sizes?.[0]?.name || text('states.unavailable')}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoom(z => Math.max(0.75, +(z - 0.1).toFixed(2)))}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                onClick={() => setZoom(z => Math.min(1.25, +(z + 0.1).toFixed(2)))}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive Artboard */}
          <div
            className="relative flex items-center justify-center my-auto py-8 w-full overflow-auto"
            onClick={() => setSelectedElId(null)}
          >
            <div
              ref={canvasRef}
              style={{
                width: '360px',
                height: '255px',
                backgroundColor: canvasBg,
                transform: `scale(${zoom})`,
                transformOrigin: 'center center'
              }}
              className="relative shadow-2xl transition-colors duration-200 select-none overflow-hidden rounded-sm"
            >
              {/* Bleed & Safe Area Overlay Guides */}
              {showBleedGuides && (
                <>
                  {/* Trim Line (Red Dashed) */}
                  <div className="absolute inset-2 border border-dashed border-red-500/80 pointer-events-none z-30" />
                  {/* Safe Zone (Cyan Dotted) */}
                  <div className="absolute inset-5 border border-dotted border-cyan-400/70 pointer-events-none z-30" />
                </>
              )}

              {/* Canvas Elements */}
              {elements.map(el => {
                const isSelected = el.id === selectedElId;
                return (
                  <div
                    key={el.id}
                    onMouseDown={e => handlePointerDown(e, el)}
                    onTouchStart={e => handlePointerDown(e, el)}
                    onClick={e => { e.stopPropagation(); setSelectedElId(el.id); }}
                    style={{
                      position: 'absolute',
                      left: `${el.x}px`,
                      top: `${el.y}px`,
                      transform: `rotate(${el.rotation || 0}deg)`,
                      cursor: 'grab',
                      zIndex: isSelected ? 20 : 10
                    }}
                    className={`${isSelected ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-transparent' : ''}`}
                  >
                    {el.type === 'text' && (
                      <div
                        style={{
                          fontSize: `${el.fontSize}px`,
                          color: el.color,
                          whiteSpace: 'nowrap'
                        }}
                        className={`${el.fontFamily} ${el.fontWeight} tracking-tight px-1`}
                      >
                        {el.text}
                      </div>
                    )}

                    {el.type === 'rect' && (
                      <div
                        style={{
                          width: `${el.width}px`,
                          height: `${el.height}px`,
                          backgroundColor: el.color,
                          border: `2px solid ${el.borderColor || '#fff'}`
                        }}
                        className="rounded-lg"
                      />
                    )}

                    {el.type === 'circle' && (
                      <div
                        style={{
                          width: `${el.width}px`,
                          height: `${el.height}px`,
                          backgroundColor: 'transparent',
                          border: `3px solid ${el.color}`
                        }}
                        className="rounded-full"
                      />
                    )}

                    {el.type === 'badge' && (
                      <div
                        style={{
                          width: `${el.width}px`,
                          height: `${el.height}px`,
                          backgroundColor: el.color,
                          color: el.textColor
                        }}
                        className="rounded font-mono text-[11px] font-black flex items-center justify-center tracking-wider"
                      >
                        {el.text}
                      </div>
                    )}

                    {el.type === 'image' && (
                      <img
                        src={el.src}
                        alt={text('designer.uploadedArtworkAlt')}
                        style={{ width: `${el.width}px`, height: `${el.height}px` }}
                        className="object-contain pointer-events-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="w-full text-center text-[11px] font-mono text-zinc-500 mt-4">
            {text('designer.canvasInstructions')}
          </div>
        </div>

        {/* Right Element Inspector */}
        <div className="lg:col-span-3 bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <span className="text-xs font-mono uppercase tracking-wider text-zinc-300 font-bold">
              {text('designer.inspectorHeading')}
            </span>
            {selectedEl && (
              <button
                onClick={handleDeleteSelected}
                className="p-1.5 rounded bg-red-950/60 hover:bg-red-900 text-red-400 border border-red-800/60"
                title={text('designer.deleteLayer')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!selectedEl ? (
            <div className="py-12 text-center text-xs text-zinc-500 font-mono">
              {text('designer.noSelectionHelp')}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Text Content Input */}
              {(selectedEl.type === 'text' || selectedEl.type === 'badge') && (
                <div>
                  <label className="block text-[11px] font-mono text-zinc-400 mb-1.5">
                    {text('designer.textContent')}
                  </label>
                  <input
                    type="text"
                    value={selectedEl.text}
                    onChange={e => updateSelectedEl({ text: e.target.value })}
                    className="w-full px-3 py-2 rounded bg-zinc-950 border border-zinc-700 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}

              {/* Font Family & Size */}
              {selectedEl.type === 'text' && (
                <>
                  <div>
                    <label className="block text-[11px] font-mono text-zinc-400 mb-1.5">
                      {text('designer.fontFamily')}
                    </label>
                    <select
                      value={selectedEl.fontFamily}
                      onChange={e => updateSelectedEl({ fontFamily: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-zinc-950 border border-zinc-700 text-xs text-white"
                    >
                      {fontOptions.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono text-zinc-400 mb-1">
                      <span>{text('designer.fontSize')}</span>
                      <span>{selectedEl.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="48"
                      value={selectedEl.fontSize}
                      onChange={e => updateSelectedEl({ fontSize: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </>
              )}

              {/* Width / Scale for Shapes & Images */}
              {(selectedEl.type === 'rect' || selectedEl.type === 'circle' || selectedEl.type === 'image') && (
                <div>
                  <div className="flex justify-between text-[11px] font-mono text-zinc-400 mb-1">
                    <span>{text('designer.elementWidth')}</span>
                    <span>{selectedEl.width}px</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="320"
                    value={selectedEl.width}
                    onChange={e => {
                      const val = parseInt(e.target.value, 10);
                      updateSelectedEl({
                        width: val,
                        height: selectedEl.type === 'rect' ? selectedEl.height : val
                      });
                    }}
                    className="w-full accent-amber-500"
                  />
                </div>
              )}

              {/* Rotation Control */}
              <div>
                <div className="flex justify-between text-[11px] font-mono text-zinc-400 mb-1">
                  <span>{text('designer.rotationAngle')}</span>
                  <span>{selectedEl.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  value={selectedEl.rotation || 0}
                  onChange={e => updateSelectedEl({ rotation: parseInt(e.target.value, 10) })}
                  className="w-full accent-amber-500"
                />
              </div>

              {/* Ink Color Swatches */}
              {selectedEl.type !== 'image' && (
                <div>
                  <label className="block text-[11px] font-mono text-zinc-400 mb-2">
                    {text('designer.spotInkColor')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {swatches.map(hex => (
                      <button
                        key={hex}
                        onClick={() => updateSelectedEl({ color: hex })}
                        className={`w-7 h-7 rounded border-2 ${
                          selectedEl.color === hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Position Readout */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-zinc-800 font-mono text-[11px] text-zinc-400">
                <div className="bg-zinc-950 px-2.5 py-1.5 rounded border border-zinc-800">
                  {text('designer.positionX')}: {selectedEl.x}
                </div>
                <div className="bg-zinc-950 px-2.5 py-1.5 rounded border border-zinc-800">
                  {text('designer.positionY')}: {selectedEl.y}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Local proof preview */}
      {proofModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl max-w-xl w-full p-6 sm:p-8 text-white shadow-2xl space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono text-amber-400 uppercase tracking-widest">
                  {text('designer.proofSheetHeading')}
                </span>
                <h3 className="text-xl font-black mt-1">{designTitle}</h3>
              </div>
              <button
                onClick={() => setProofModalOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-6 flex flex-col items-center">
              <div
                style={{ width: '320px', height: '220px', backgroundColor: canvasBg }}
                className="relative overflow-hidden rounded shadow-xl border border-zinc-700"
              >
                {elements.map(el => (
                  <div
                    key={el.id}
                    style={{
                      position: 'absolute',
                      left: `${el.x * 0.88}px`,
                      top: `${el.y * 0.86}px`,
                      transform: `rotate(${el.rotation || 0}deg)`
                    }}
                  >
                    {el.type === 'text' && (
                      <div style={{ fontSize: `${el.fontSize * 0.88}px`, color: el.color }} className={`${el.fontFamily} ${el.fontWeight} whitespace-nowrap`}>
                        {el.text}
                      </div>
                    )}
                    {el.type === 'rect' && (
                      <div style={{ width: `${el.width * 0.88}px`, height: `${el.height * 0.86}px`, backgroundColor: el.color, border: `2px solid ${el.borderColor || '#fff'}` }} className="rounded-lg" />
                    )}
                    {el.type === 'circle' && (
                      <div style={{ width: `${el.width * 0.88}px`, height: `${el.height * 0.86}px`, border: `3px solid ${el.color}` }} className="rounded-full" />
                    )}
                    {el.type === 'badge' && (
                      <div style={{ width: `${el.width * 0.88}px`, height: `${el.height * 0.86}px`, backgroundColor: el.color, color: el.textColor }} className="rounded font-mono text-[10px] font-black flex items-center justify-center">
                        {el.text}
                      </div>
                    )}
                    {el.type === 'image' && (
                      <img src={el.src} alt="" style={{ width: `${el.width * 0.88}px`, height: `${el.height * 0.86}px` }} className="object-contain" />
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-4 text-[11px] font-mono text-zinc-400">
                <span>{text('designer.divisionLabel')}: {division?.name || text('states.unavailable')}</span>
                <span>•</span>
                <span>{text('designer.colorLabel')}: {text('designer.canvasPreview')}</span>
                <span>•</span>
                <span className="text-emerald-400">{text('designer.bleedCheck')}: {text('designer.notVerified')}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleApproveProofAndOrder}
                className="flex-1 py-3.5 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {text('designer.approveProof')}
              </button>
              <button
                onClick={() => setProofModalOpen(false)}
                className="py-3.5 px-5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs uppercase tracking-wider"
              >
                {text('designer.returnToEditor')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Designer;
