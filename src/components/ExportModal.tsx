import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  X,
} from 'lucide-react';
import {
  ExportBackground,
  ExportFormat,
  ExportOptions,
  MindMapDocument,
  PdfPageMode,
  PngScaleMode,
} from '../types/mindmap';
import {
  buildStandaloneSvg,
  clampExportDpi,
  computeExportLayout,
  computePngOutputDimensions,
  exportAsPdf,
  exportAsPng,
  exportAsSvg,
} from '../utils/exporter';

interface ExportModalProps {
  isOpen: boolean;
  doc: MindMapDocument;
  isDarkUI: boolean;
  onClose: () => void;
  onExportComplete: (message: string) => void;
  onExportDiagramObject: () => void;
}

const PNG_PRESETS = [
  { label: '2K QHD', width: 2560 },
  { label: '4K UHD', width: 3840 },
  { label: '6K Studio', width: 5760 },
  { label: '8K Print', width: 7680 },
];

const DPI_PRESETS = [150, 300, 600, 1000];

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  doc,
  isDarkUI,
  onClose,
  onExportComplete,
  onExportDiagramObject,
}) => {
  const [format, setFormat] = useState<ExportFormat>('svg');
  const [expandAll, setExpandAll] = useState<boolean>(true);
  const [background, setBackground] = useState<ExportBackground>('white');
  const [padding, setPadding] = useState<number>(48);
  const [includeDescriptions, setIncludeDescriptions] = useState<boolean>(true);
  const [pngScaleMode, setPngScaleMode] = useState<PngScaleMode>('dpi');
  const [dpi, setDpi] = useState<number>(300);
  const [draftDpi, setDraftDpi] = useState<string>('300');
  const [pngTargetWidth, setPngTargetWidth] = useState<number>(3840);
  const [pdfPageMode, setPdfPageMode] = useState<PdfPageMode>('fit');
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyDpi = (value: number) => {
    const clamped = clampExportDpi(value);
    setDpi(clamped);
    setDraftDpi(String(clamped));
  };

  const options: ExportOptions = useMemo(
    () => ({
      format,
      expandAll,
      background,
      padding,
      includeDescriptions,
      pngScaleMode,
      dpi,
      pngTargetWidth,
      pdfPageMode,
    }),
    [
      format,
      expandAll,
      background,
      padding,
      includeDescriptions,
      pngScaleMode,
      dpi,
      pngTargetWidth,
      pdfPageMode,
    ]
  );

  const previewInfo = useMemo(() => {
    const layout = computeExportLayout(doc, options);
    const baseW = Math.ceil(layout.bounds.width + padding * 2);
    const baseH = Math.ceil(layout.bounds.height + padding * 2);
    const pngDims = computePngOutputDimensions(baseW, baseH, options);
    const { svgString } = buildStandaloneSvg(doc, options, isDarkUI);
    return {
      nodeCount: layout.nodes.length,
      baseW,
      baseH,
      pngW: pngDims.width,
      pngH: pngDims.height,
      clampedByCanvasLimit: pngDims.clampedByCanvasLimit,
      inchesW: (baseW / 96).toFixed(1),
      inchesH: (baseH / 96).toFixed(1),
      svgPreviewUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`,
    };
  }, [doc, options, padding, isDarkUI]);

  if (!isOpen) return null;

  const handleExport = async () => {
    setErrorMsg(null);
    setIsExporting(true);
    try {
      if (format === 'svg') {
        const res = exportAsSvg(doc, options, isDarkUI);
        onExportComplete(
          `Exported vector SVG (${res.width} × ${res.height} px)`
        );
      } else if (format === 'png') {
        const res = await exportAsPng(doc, options, isDarkUI);
        onExportComplete(
          `Exported PNG (${res.width} × ${res.height} px @ ${res.dpi} DPI)`
        );
      } else {
        const res = await exportAsPdf(doc, options, isDarkUI);
        onExportComplete(
          `Exported vector PDF (${res.widthPt} × ${res.heightPt} pt)`
        );
      }
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Export failed unexpectedly.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Export Mind Map
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Full diagram bounds · {previewInfo.nodeCount} nodes ·{' '}
              {previewInfo.baseW} × {previewInfo.baseH} base px
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Format & Options */}
          <div className="md:col-span-7 space-y-5">
            {/* Format Tabs */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Export Format
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('svg')}
                  className={`flex flex-col items-start p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    format === 'svg'
                      ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <FileCode2 className="w-4 h-4 mb-1.5 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-semibold">SVG Vector</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Editable & infinite
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('png')}
                  className={`flex flex-col items-start p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    format === 'png'
                      ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <FileImage className="w-4 h-4 mb-1.5 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-semibold">PNG Image</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    4K / 8K Ultra HD
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('pdf')}
                  className={`flex flex-col items-start p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    format === 'pdf'
                      ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <FileText className="w-4 h-4 mb-1.5 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-semibold">Vector PDF</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Print-ready text
                  </span>
                </button>
              </div>
            </div>

            {/* Scope */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Tree Coverage
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExpandAll(true)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    expandAll
                      ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-medium'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <span>Expand all branches</span>
                  {expandAll && <Check className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setExpandAll(false)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    !expandAll
                      ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-medium'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <span>Match collapsed state</span>
                  {!expandAll && <Check className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* DPI & Resolution Settings */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <label
                    htmlFor="export-dpi-input"
                    className="text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    Export DPI (100 – 1000)
                  </label>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {format === 'png'
                      ? pngScaleMode === 'dpi'
                        ? `Scales PNG pixels & embeds ${dpi} DPI print metadata`
                        : `Embeds ${dpi} DPI print metadata in PNG file`
                      : format === 'pdf'
                        ? `Target print density (${previewInfo.inchesW}″ × ${previewInfo.inchesH}″ base)`
                        : 'Vector SVG is infinite; DPI applies to PNG & print metadata'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id="export-dpi-input"
                    type="number"
                    min={100}
                    max={1000}
                    step={10}
                    value={draftDpi}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftDpi(val);
                      const num = Number(val);
                      if (Number.isFinite(num) && num >= 100 && num <= 1000) {
                        setDpi(Math.round(num));
                      }
                    }}
                    onBlur={() => applyDpi(Number(draftDpi) || 300)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyDpi(Number(draftDpi) || 300);
                    }}
                    className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-right focus:outline-none focus:border-indigo-500"
                  />
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    DPI
                  </span>
                </div>
              </div>

              <input
                type="range"
                min={100}
                max={1000}
                step={10}
                value={dpi}
                aria-label="Export DPI slider"
                onChange={(e) => applyDpi(Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />

              <div className="grid grid-cols-4 gap-1.5">
                {DPI_PRESETS.map((presetDpi) => (
                  <button
                    key={presetDpi}
                    type="button"
                    onClick={() => {
                      applyDpi(presetDpi);
                      if (format === 'png') setPngScaleMode('dpi');
                    }}
                    className={`py-1 px-2 rounded-lg border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                      dpi === presetDpi
                        ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {presetDpi} DPI
                  </button>
                ))}
              </div>
            </div>

            {/* Format-specific resolution / page settings */}
            {format === 'png' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setPngScaleMode('dpi')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        pngScaleMode === 'dpi'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Scale by DPI
                    </button>
                    <button
                      type="button"
                      onClick={() => setPngScaleMode('width')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        pngScaleMode === 'width'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Scale by Width
                    </button>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {previewInfo.pngW} × {previewInfo.pngH} px
                  </span>
                </div>

                {pngScaleMode === 'width' && (
                  <>
                    <div className="grid grid-cols-4 gap-1.5 mb-2">
                      {PNG_PRESETS.map((preset) => (
                        <button
                          key={preset.width}
                          type="button"
                          onClick={() => setPngTargetWidth(preset.width)}
                          className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            pngTargetWidth === preset.width
                              ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        Custom width (px):
                      </span>
                      <input
                        type="number"
                        min={800}
                        max={12000}
                        step={100}
                        value={pngTargetWidth}
                        onChange={(e) =>
                          setPngTargetWidth(
                            Math.max(
                              800,
                              Math.min(12000, Number(e.target.value) || 3840)
                            )
                          )
                        }
                        className="w-28 px-2.5 py-1 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </>
                )}

                {previewInfo.clampedByCanvasLimit && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5">
                    Capped to browser max canvas size ({previewInfo.pngW} ×{' '}
                    {previewInfo.pngH} px) while keeping {dpi} DPI metadata.
                  </p>
                )}
              </div>
            )}

            {format === 'pdf' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  PDF Page Sizing
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'fit', label: 'Exact Diagram' },
                      { id: 'a3', label: 'A3 Landscape' },
                      { id: 'a4', label: 'A4 Landscape' },
                      { id: 'letter', label: 'Letter Landscape' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPdfPageMode(opt.id)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        pdfPageMode === opt.id
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Background & Padding */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Background
                </label>
                <select
                  value={background}
                  onChange={(e) =>
                    setBackground(e.target.value as ExportBackground)
                  }
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="white">Pure White (#FFFFFF)</option>
                  <option value="canvas">Soft Canvas Tint</option>
                  <option value="dark">Deep Slate Dark</option>
                  {format !== 'pdf' && (
                    <option value="transparent">Transparent</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Margin Padding (px)
                </label>
                <input
                  type="number"
                  min={16}
                  max={200}
                  step={8}
                  value={padding}
                  onChange={(e) =>
                    setPadding(
                      Math.max(16, Math.min(200, Number(e.target.value) || 48))
                    )
                  }
                  className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDescriptions}
                onChange={(e) => setIncludeDescriptions(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Include node subtitles in exported diagram</span>
            </label>
          </div>

          {/* Right: Live Full-Diagram Vector Preview */}
          <div className="md:col-span-5 flex flex-col">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Full-Diagram Preview
            </span>
            <div className="flex-1 min-h-[220px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center p-3 overflow-hidden">
              <img
                src={previewInfo.svgPreviewUrl}
                alt="Full mind map export preview"
                className="max-w-full max-h-[280px] object-contain rounded shadow-xs"
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
              {format === 'svg'
                ? 'Produces clean standalone XML SVG with editable rounded nodes, Bezier paths, and crisp vector text.'
                : format === 'png'
                  ? 'Rasterized directly from vector geometry at your chosen pixel width with zero compression loss.'
                  : 'Generates true vector PDF curves and selectable fonts suitable for large-format printing.'}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-6 mb-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => {
              onExportDiagramObject();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-indigo-500" />
            <span>Export Diagram Object (.json)</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isExporting
                  ? 'Generating…'
                  : `Download ${format.toUpperCase()}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
