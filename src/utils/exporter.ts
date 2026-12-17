import { jsPDF } from 'jspdf';
import {
  ComputedLayout,
  ExportOptions,
  MindMapDocument,
  MindNode,
} from '../types/mindmap';
import { getNodeVisualStyle } from './colors';
import { toEmbeddableBitmapDataUrl } from './imageUtils';
import { computeMindMapLayout } from './layout';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mind-map'
  );
}

export function computeExportLayout(
  doc: MindMapDocument,
  options: Pick<ExportOptions, 'expandAll' | 'includeDescriptions'>
): ComputedLayout {
  return computeMindMapLayout(doc.root, doc.layout, {
    forceExpandAll: options.expandAll,
    includeDescriptions: options.includeDescriptions,
  });
}

export function resolveExportTheme(
  background: ExportOptions['background'],
  isDarkUI: boolean
): { isDarkNodes: boolean; bgHex: string | null } {
  if (background === 'white') {
    return { isDarkNodes: false, bgHex: '#ffffff' };
  }
  if (background === 'dark') {
    return { isDarkNodes: true, bgHex: '#0b1120' };
  }
  if (background === 'transparent') {
    return { isDarkNodes: isDarkUI, bgHex: null };
  }
  // 'canvas'
  return {
    isDarkNodes: isDarkUI,
    bgHex: isDarkUI ? '#0b1120' : '#f8fafc',
  };
}

export function buildStandaloneSvg(
  doc: MindMapDocument,
  options: ExportOptions,
  isDarkUI: boolean
): { svgString: string; width: number; height: number } {
  const layout = computeExportLayout(doc, options);
  const { isDarkNodes, bgHex } = resolveExportTheme(
    options.background,
    isDarkUI
  );
  const pad = Math.max(16, options.padding);
  const totalWidth = Math.ceil(layout.bounds.width + pad * 2);
  const totalHeight = Math.ceil(layout.bounds.height + pad * 2);
  const offsetX = -layout.bounds.minX + pad;
  const offsetY = -layout.bounds.minY + pad;

  const lines: string[] = [];
  lines.push(
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">`,
    `  <title>${escapeXml(doc.title)}</title>`,
    `  <defs>`,
    `    <style>`,
    `      .node-title-root { font-family: 'Plus Jakarta Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 600; font-size: 15px; }`,
    `      .node-title-d1 { font-family: 'Plus Jakarta Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 600; font-size: 13.5px; }`,
    `      .node-title-leaf { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 500; font-size: 13px; }`,
    `      .node-desc { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 400; font-size: 11.5px; }`,
    `      .node-badge { font-family: 'JetBrains Mono', ui-monospace, monospace; font-weight: 600; font-size: 10.5px; }`,
    `      .edge-label { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 500; font-size: 11px; }`,
    `    </style>`,
    `  </defs>`
  );

  if (bgHex) {
    lines.push(
      `  <rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="${bgHex}" />`
    );
  }

  lines.push(`  <g transform="translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)})">`);

  // Vector edges
  lines.push(`    <g id="connections">`);
  const labelBg = isDarkNodes ? '#0f172a' : '#ffffff';
  for (const edge of layout.edges) {
    const style = getNodeVisualStyle(edge.branchColor, edge.depth, isDarkNodes);
    const strokeWidth = edge.depth === 1 ? 2.2 : 1.75;
    lines.push(
      `      <path id="edge-${escapeXml(edge.id)}" d="M ${edge.x1.toFixed(2)} ${edge.y1.toFixed(2)} C ${edge.cx1.toFixed(2)} ${edge.cy1.toFixed(2)}, ${edge.cx2.toFixed(2)} ${edge.cy2.toFixed(2)}, ${edge.x2.toFixed(2)} ${edge.y2.toFixed(2)}" fill="none" stroke="${style.edge}" stroke-width="${strokeWidth}" stroke-linecap="round" />`
    );
    if (edge.label) {
      const lw = edge.labelWidth;
      const lh = 20;
      lines.push(
        `      <g id="edge-label-${escapeXml(edge.id)}">`,
        `        <rect x="${(edge.midX - lw / 2).toFixed(2)}" y="${(edge.midY - lh / 2).toFixed(2)}" width="${lw.toFixed(2)}" height="${lh}" rx="10" fill="${labelBg}" stroke="${style.edge}" stroke-width="1.15" />`,
        `        <text x="${edge.midX.toFixed(2)}" y="${(edge.midY + 3.6).toFixed(2)}" text-anchor="middle" class="edge-label" fill="${style.text}">${escapeXml(edge.label)}</text>`,
        `      </g>`
      );
    }
  }
  lines.push(`    </g>`);

  // Vector nodes
  lines.push(`    <g id="nodes">`);
  for (const pNode of layout.nodes) {
    const style = getNodeVisualStyle(
      pNode.branchColor,
      pNode.depth,
      isDarkNodes
    );
    const isRoot = pNode.depth === 0;
    const isDiamond = pNode.shape === 'diamond';
    const isMedia = pNode.shape === 'media';
    const padX = isMedia ? (isRoot ? 16 : 14) : isRoot ? 20 : 16;
    const padY = isMedia ? (isRoot ? 12 : 10) : isRoot ? 14 : 10;
    const rx = isRoot ? 14 : pNode.depth === 1 ? 11 : 9;
    const strokeW = isRoot ? 2 : 1.25;
    const titleClass = isRoot
      ? 'node-title-root'
      : pNode.depth === 1
        ? 'node-title-d1'
        : 'node-title-leaf';
    const titleLineH = isRoot ? 21 : 18;
    const descLineH = 15;
    const cx = pNode.x + pNode.width / 2;
    const cy = pNode.y + pNode.height / 2;

    lines.push(`      <g id="node-${escapeXml(pNode.id)}">`);
    if (isDiamond) {
      const pts = `${cx.toFixed(2)},${pNode.y.toFixed(2)} ${(pNode.x + pNode.width).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(pNode.y + pNode.height).toFixed(2)} ${pNode.x.toFixed(2)},${cy.toFixed(2)}`;
      lines.push(
        `        <polygon points="${pts}" fill="${style.bg}" stroke="${style.border}" stroke-width="${strokeW}" stroke-linejoin="round" />`
      );
    } else {
      lines.push(
        `        <rect x="${pNode.x.toFixed(2)}" y="${pNode.y.toFixed(2)}" width="${pNode.width.toFixed(2)}" height="${pNode.height.toFixed(2)}" rx="${rx}" ry="${rx}" fill="${style.bg}" stroke="${style.border}" stroke-width="${strokeW}" />`
      );
    }

    // Embedded media image frame
    if (isMedia && pNode.imageBox) {
      const box = pNode.imageBox;
      const clipId = `clip-media-${escapeXml(pNode.id)}`;
      const frameFill = isDarkNodes ? '#1e293b' : '#f1f5f9';
      if (pNode.node.imageUrl) {
        lines.push(
          `        <clipPath id="${clipId}"><rect x="${box.x.toFixed(2)}" y="${box.y.toFixed(2)}" width="${box.width.toFixed(2)}" height="${box.height.toFixed(2)}" rx="${box.radius}" ry="${box.radius}" /></clipPath>`,
          `        <rect x="${box.x.toFixed(2)}" y="${box.y.toFixed(2)}" width="${box.width.toFixed(2)}" height="${box.height.toFixed(2)}" rx="${box.radius}" ry="${box.radius}" fill="${frameFill}" />`,
          `        <image href="${escapeXml(pNode.node.imageUrl)}" x="${box.x.toFixed(2)}" y="${box.y.toFixed(2)}" width="${box.width.toFixed(2)}" height="${box.height.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`,
          `        <rect x="${box.x.toFixed(2)}" y="${box.y.toFixed(2)}" width="${box.width.toFixed(2)}" height="${box.height.toFixed(2)}" rx="${box.radius}" ry="${box.radius}" fill="none" stroke="${style.border}" stroke-width="0.85" stroke-opacity="0.55" />`
        );
      } else {
        lines.push(
          `        <rect x="${box.x.toFixed(2)}" y="${box.y.toFixed(2)}" width="${box.width.toFixed(2)}" height="${box.height.toFixed(2)}" rx="${box.radius}" ry="${box.radius}" fill="${frameFill}" stroke="${style.border}" stroke-width="1" stroke-dasharray="4 3" />`,
          `        <text x="${(box.x + box.width / 2).toFixed(2)}" y="${(box.y + box.height / 2 + 4).toFixed(2)}" text-anchor="middle" class="node-desc" fill="${style.descText}">Image Frame</text>`
        );
      }
    }

    const mediaTextTop =
      isMedia && pNode.imageBox
        ? pNode.imageBox.y - pNode.y + pNode.imageBox.height + 10
        : padY;

    // Note indicator icon if node has detailed notes
    if (pNode.hasNotes) {
      const iconX = isDiamond ? cx - 4.5 : pNode.x + pNode.width - 18;
      const iconY = isDiamond
        ? pNode.y + 11
        : isMedia
          ? pNode.y + mediaTextTop + 1
          : pNode.y + 10;
      lines.push(
        `        <g transform="translate(${iconX.toFixed(2)}, ${iconY.toFixed(2)})" opacity="0.65">` +
          `<rect x="0" y="0" width="9" height="11" rx="1.5" fill="none" stroke="${style.text}" stroke-width="1.1" />` +
          `<line x1="2.2" y1="3.5" x2="6.8" y2="3.5" stroke="${style.text}" stroke-width="1.1" stroke-linecap="round" />` +
          `<line x1="2.2" y1="6" x2="6.8" y2="6" stroke="${style.text}" stroke-width="1.1" stroke-linecap="round" />` +
          `<line x1="2.2" y1="8.5" x2="5" y2="8.5" stroke="${style.text}" stroke-width="1.1" stroke-linecap="round" />` +
          `</g>`
      );
    }

    const totalTextH =
      pNode.titleLines.length * titleLineH +
      (pNode.descLines.length > 0 ? 5 + pNode.descLines.length * descLineH : 0);
    const baseTextOffsetY = isDiamond
      ? (pNode.height - totalTextH) / 2
      : mediaTextTop;

    // Title text
    const textX = isDiamond ? cx : pNode.x + padX;
    const anchorAttr = isDiamond ? ` text-anchor="middle"` : '';
    let cursorY = pNode.y + baseTextOffsetY + (isRoot ? 15 : 13);
    if (pNode.titleLines.length > 0) {
      lines.push(
        `        <text x="${textX.toFixed(2)}" y="${cursorY.toFixed(2)}"${anchorAttr} class="${titleClass}" fill="${style.text}">`
      );
      pNode.titleLines.forEach((tLine, i) => {
        if (i === 0) {
          lines.push(`          <tspan x="${textX.toFixed(2)}">${escapeXml(tLine)}</tspan>`);
        } else {
          lines.push(
            `          <tspan x="${textX.toFixed(2)}" dy="${titleLineH}">${escapeXml(tLine)}</tspan>`
          );
        }
      });
      lines.push(`        </text>`);
      cursorY += (pNode.titleLines.length - 1) * titleLineH;
    }

    // Description text
    if (pNode.descLines.length > 0) {
      const descStartY = cursorY + 19;
      lines.push(
        `        <text x="${textX.toFixed(2)}" y="${descStartY.toFixed(2)}"${anchorAttr} class="node-desc" fill="${style.descText}">`
      );
      pNode.descLines.forEach((dLine, i) => {
        if (i === 0) {
          lines.push(`          <tspan x="${textX.toFixed(2)}">${escapeXml(dLine)}</tspan>`);
        } else {
          lines.push(
            `          <tspan x="${textX.toFixed(2)}" dy="${descLineH}">${escapeXml(dLine)}</tspan>`
          );
        }
      });
      lines.push(`        </text>`);
    }

    // Collapsed count pill on node edge if collapsed in export
    if (pNode.hasChildren && pNode.isCollapsed) {
      const badgeCenterX =
        pNode.side === 'left' ? pNode.x - 13 : pNode.x + pNode.width + 13;
      const badgeCenterY = pNode.y + pNode.height / 2;
      const label = `+${pNode.totalDescendants}`;
      const badgeW = Math.max(22, label.length * 7 + 10);
      lines.push(
        `        <rect x="${(badgeCenterX - badgeW / 2).toFixed(2)}" y="${(badgeCenterY - 10).toFixed(2)}" width="${badgeW}" height="20" rx="10" fill="${style.toggleBg}" stroke="${style.toggleBorder}" stroke-width="1.25" />`,
        `        <text x="${badgeCenterX.toFixed(2)}" y="${(badgeCenterY + 3.5).toFixed(2)}" text-anchor="middle" class="node-badge" fill="${style.toggleText}">${escapeXml(label)}</text>`
      );
    }

    lines.push(`      </g>`);
  }
  lines.push(`    </g>`);
  lines.push(`  </g>`);
  lines.push(`</svg>`);

  return {
    svgString: lines.join('\n'),
    width: totalWidth,
    height: totalHeight,
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAsSvg(
  doc: MindMapDocument,
  options: ExportOptions,
  isDarkUI: boolean
): { width: number; height: number } {
  const { svgString, width, height } = buildStandaloneSvg(
    doc,
    options,
    isDarkUI
  );
  const blob = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  triggerDownload(blob, `${sanitizeFilename(doc.title)}.svg`);
  return { width, height };
}

async function cloneDocWithInlinedImages(
  doc: MindMapDocument
): Promise<MindMapDocument> {
  const mapNode = async (n: MindNode): Promise<MindNode> => {
    let nextUrl = n.imageUrl;
    if (nextUrl && !nextUrl.startsWith('data:')) {
      const embedded = await toEmbeddableBitmapDataUrl(nextUrl);
      if (embedded) nextUrl = embedded.dataUrl;
    }
    const nextChildren = await Promise.all(n.children.map(mapNode));
    return {
      ...n,
      imageUrl: nextUrl,
      children: nextChildren,
    };
  };
  return {
    ...doc,
    root: await mapNode(doc.root),
  };
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function clampExportDpi(dpi?: number): number {
  if (typeof dpi !== 'number' || !Number.isFinite(dpi)) return 300;
  return Math.max(100, Math.min(1000, Math.round(dpi)));
}

export function computePngOutputDimensions(
  baseWidth: number,
  baseHeight: number,
  options: Pick<ExportOptions, 'pngScaleMode' | 'dpi' | 'pngTargetWidth'>
): { width: number; height: number; dpi: number; clampedByCanvasLimit: boolean } {
  const dpi = clampExportDpi(options.dpi);
  const scale =
    options.pngScaleMode === 'dpi'
      ? dpi / 96
      : Math.max(800, options.pngTargetWidth) / Math.max(1, baseWidth);

  let outW = Math.max(1, Math.round(baseWidth * scale));
  let outH = Math.max(1, Math.round(baseHeight * scale));
  let clampedByCanvasLimit = false;

  const MAX_SIDE = 14000;
  const MAX_AREA = 85_000_000;
  if (outW > MAX_SIDE || outH > MAX_SIDE) {
    const ratio = Math.min(MAX_SIDE / outW, MAX_SIDE / outH);
    outW = Math.floor(outW * ratio);
    outH = Math.floor(outH * ratio);
    clampedByCanvasLimit = true;
  }
  if (outW * outH > MAX_AREA) {
    const areaRatio = Math.sqrt(MAX_AREA / (outW * outH));
    outW = Math.floor(outW * areaRatio);
    outH = Math.floor(outH * areaRatio);
    clampedByCanvasLimit = true;
  }

  return { width: outW, height: outH, dpi, clampedByCanvasLimit };
}

/**
 * Injects a valid PNG pHYs chunk right after IHDR so image editors and print tools
 * read the exact exported DPI (converted to pixels-per-meter).
 */
export async function injectPngDpiChunk(blob: Blob, dpi: number): Promise<Blob> {
  const buffer = await blob.arrayBuffer();
  const src = new Uint8Array(buffer);
  // PNG signature (8 bytes) + IHDR (25 bytes) = 33 bytes
  if (src.length < 33 || src[0] !== 0x89 || src[1] !== 0x50) {
    return blob;
  }

  const pixelsPerMeter = Math.round(clampExportDpi(dpi) / 0.0254);
  const physChunk = new Uint8Array(21);
  const view = new DataView(physChunk.buffer);
  view.setUint32(0, 9, false); // chunk data length
  // 'pHYs'
  physChunk[4] = 0x70;
  physChunk[5] = 0x48;
  physChunk[6] = 0x59;
  physChunk[7] = 0x73;
  view.setUint32(8, pixelsPerMeter, false);
  view.setUint32(12, pixelsPerMeter, false);
  physChunk[16] = 1; // unit: meters
  const crc = crc32(physChunk.subarray(4, 17));
  view.setUint32(17, crc, false);

  const out = new Uint8Array(src.length + physChunk.length);
  out.set(src.subarray(0, 33), 0);
  out.set(physChunk, 33);
  out.set(src.subarray(33), 33 + physChunk.length);

  return new Blob([out], { type: 'image/png' });
}

export async function exportAsPng(
  doc: MindMapDocument,
  options: ExportOptions,
  isDarkUI: boolean
): Promise<{ width: number; height: number; dpi: number }> {
  const preparedDoc = await cloneDocWithInlinedImages(doc);
  const { svgString, width: svgW, height: svgH } = buildStandaloneSvg(
    preparedDoc,
    options,
    isDarkUI
  );

  const { width: outW, height: outH, dpi } = computePngOutputDimensions(
    svgW,
    svgH,
    options
  );

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not initialize 2D canvas context.'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, outW, outH);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('PNG encoding failed.'));
              return;
            }
            resolve(blob);
          },
          'image/png',
          1.0
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to render SVG for PNG export.'));
    img.src = svgDataUrl;
  });

  const withDpi = await injectPngDpiChunk(pngBlob, dpi);
  triggerDownload(withDpi, `${sanitizeFilename(doc.title)}.png`);

  return { width: outW, height: outH, dpi };
}

function pdfSafeText(text: string): string {
  return text
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-');
}

export async function exportAsPdf(
  doc: MindMapDocument,
  options: ExportOptions,
  isDarkUI: boolean
): Promise<{ widthPt: number; heightPt: number }> {
  const layout = computeExportLayout(doc, options);
  const { isDarkNodes, bgHex } = resolveExportTheme(
    options.background === 'transparent' ? 'white' : options.background,
    isDarkUI
  );
  const pad = Math.max(20, options.padding);
  const diagramW = layout.bounds.width + pad * 2;
  const diagramH = layout.bounds.height + pad * 2;

  let pageW: number;
  let pageH: number;
  let scale = 1;
  let marginX = 0;
  let marginY = 0;

  if (options.pdfPageMode === 'fit') {
    pageW = Math.max(300, diagramW * 0.75);
    pageH = Math.max(220, diagramH * 0.75);
    scale = 0.75; // 1 SVG px = 0.75 PDF pt (96dpi -> 72dpi exact)
  } else {
    // Standard landscape dimensions in pt
    const sizes: Record<'a4' | 'a3' | 'letter', [number, number]> = {
      a4: [841.89, 595.28],
      a3: [1190.55, 841.89],
      letter: [792, 612],
    };
    const [pw, ph] = sizes[options.pdfPageMode];
    pageW = pw;
    pageH = ph;
    const printMargin = 24;
    const availW = pageW - printMargin * 2;
    const availH = pageH - printMargin * 2;
    scale = Math.min(availW / diagramW, availH / diagramH);
    marginX = (pageW - diagramW * scale) / 2;
    marginY = (pageH - diagramH * scale) / 2;
  }

  const dpi = clampExportDpi(options.dpi);
  const pdf = new jsPDF({
    orientation: pageW >= pageH ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [pageW, pageH],
    compress: true,
  });
  pdf.setProperties({
    title: doc.title,
    subject: `Mind Map Export (${dpi} DPI target)`,
  });

  if (bgHex) {
    pdf.setFillColor(bgHex);
    pdf.rect(0, 0, pageW, pageH, 'F');
  }

  const tx = (wx: number) => marginX + (wx - layout.bounds.minX + pad) * scale;
  const ty = (wy: number) => marginY + (wy - layout.bounds.minY + pad) * scale;

  // Draw cubic Bezier edges in pure vector PDF
  for (const edge of layout.edges) {
    const style = getNodeVisualStyle(edge.branchColor, edge.depth, isDarkNodes);
    const sx = tx(edge.x1);
    const sy = ty(edge.y1);
    const c1x = tx(edge.cx1);
    const c1y = ty(edge.cy1);
    const c2x = tx(edge.cx2);
    const c2y = ty(edge.cy2);
    const ex = tx(edge.x2);
    const ey = ty(edge.y2);

    pdf.setDrawColor(style.edge);
    pdf.setLineWidth(Math.max(0.5, (edge.depth === 1 ? 2.2 : 1.75) * scale));
    pdf.lines(
      [[c1x - sx, c1y - sy, c2x - sx, c2y - sy, ex - sx, ey - sy]],
      sx,
      sy,
      [1, 1],
      'S',
      false
    );

    if (edge.label) {
      const lx = tx(edge.midX);
      const ly = ty(edge.midY);
      const lw = edge.labelWidth * scale;
      const lh = 20 * scale;
      pdf.setFillColor(isDarkNodes ? '#0f172a' : '#ffffff');
      pdf.setDrawColor(style.edge);
      pdf.setLineWidth(Math.max(0.4, 1.15 * scale));
      pdf.roundedRect(lx - lw / 2, ly - lh / 2, lw, lh, lh / 2, lh / 2, 'FD');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5 * scale);
      pdf.setTextColor(style.text);
      pdf.text(pdfSafeText(edge.label), lx, ly + 3.4 * scale, {
        align: 'center',
      });
    }
  }

  // Draw vector nodes & crisp text
  for (const pNode of layout.nodes) {
    const style = getNodeVisualStyle(
      pNode.branchColor,
      pNode.depth,
      isDarkNodes
    );
    const isRoot = pNode.depth === 0;
    const isDiamond = pNode.shape === 'diamond';
    const isMedia = pNode.shape === 'media';
    const nx = tx(pNode.x);
    const ny = ty(pNode.y);
    const nw = pNode.width * scale;
    const nh = pNode.height * scale;
    const radius = (isRoot ? 14 : pNode.depth === 1 ? 11 : 9) * scale;

    pdf.setFillColor(style.bg);
    pdf.setDrawColor(style.border);
    pdf.setLineWidth(Math.max(0.4, (isRoot ? 2 : 1.25) * scale));
    if (isDiamond) {
      pdf.lines(
        [
          [nw / 2, nh / 2],
          [-nw / 2, nh / 2],
          [-nw / 2, -nh / 2],
        ],
        nx + nw / 2,
        ny,
        [1, 1],
        'FD',
        true
      );
    } else {
      pdf.roundedRect(nx, ny, nw, nh, radius, radius, 'FD');
    }

    if (isMedia && pNode.imageBox) {
      const box = pNode.imageBox;
      const bx = tx(box.x);
      const by = ty(box.y);
      const bw = box.width * scale;
      const bh = box.height * scale;
      const br = box.radius * scale;
      pdf.setFillColor(isDarkNodes ? '#1e293b' : '#f1f5f9');
      pdf.roundedRect(bx, by, bw, bh, br, br, 'F');
      if (pNode.node.imageUrl) {
        const embedded = await toEmbeddableBitmapDataUrl(pNode.node.imageUrl);
        if (embedded) {
          pdf.addImage(embedded.dataUrl, embedded.format, bx, by, bw, bh);
        }
      }
      pdf.setDrawColor(style.border);
      pdf.setLineWidth(Math.max(0.3, 0.85 * scale));
      pdf.roundedRect(bx, by, bw, bh, br, br, 'S');
    }

    const padX = (isMedia ? (isRoot ? 16 : 14) : isRoot ? 20 : 16) * scale;
    const padY = (isMedia ? (isRoot ? 12 : 10) : isRoot ? 14 : 10) * scale;
    const mediaTextTop =
      isMedia && pNode.imageBox
        ? (pNode.imageBox.y - pNode.y + pNode.imageBox.height + 10) * scale
        : padY;
    const titleFontPt = (isRoot ? 15 : pNode.depth === 1 ? 13.5 : 13) * scale;
    const titleLineH = (isRoot ? 21 : 18) * scale;
    const descFontPt = 11.5 * scale;
    const descLineH = 15 * scale;

    const totalTextH =
      pNode.titleLines.length * titleLineH +
      (pNode.descLines.length > 0 ? 5 * scale + pNode.descLines.length * descLineH : 0);
    const baseOffsetY = isDiamond ? (nh - totalTextH) / 2 : mediaTextTop;
    const textAnchorX = isDiamond ? nx + nw / 2 : nx + padX;
    const textOpts = isDiamond ? ({ align: 'center' } as const) : undefined;

    pdf.setFont('helvetica', isRoot || pNode.depth === 1 ? 'bold' : 'normal');
    pdf.setFontSize(titleFontPt);
    pdf.setTextColor(style.text);

    let cursorY = ny + baseOffsetY + titleFontPt * 0.92;
    for (let i = 0; i < pNode.titleLines.length; i++) {
      pdf.text(pdfSafeText(pNode.titleLines[i]), textAnchorX, cursorY, textOpts);
      if (i < pNode.titleLines.length - 1) {
        cursorY += titleLineH;
      }
    }

    if (pNode.descLines.length > 0) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(descFontPt);
      pdf.setTextColor(style.descText);
      let dCursorY = cursorY + 17 * scale;
      for (const dLine of pNode.descLines) {
        pdf.text(pdfSafeText(dLine), textAnchorX, dCursorY, textOpts);
        dCursorY += descLineH;
      }
    }

    if (pNode.hasChildren && pNode.isCollapsed) {
      const badgeCenterX =
        pNode.side === 'left'
          ? nx - 13 * scale
          : nx + nw + 13 * scale;
      const badgeCenterY = ny + nh / 2;
      const label = `+${pNode.totalDescendants}`;
      const badgeW = Math.max(22, label.length * 7 + 10) * scale;
      const badgeH = 20 * scale;
      pdf.setFillColor(style.toggleBg);
      pdf.setDrawColor(style.toggleBorder);
      pdf.setLineWidth(Math.max(0.4, 1.25 * scale));
      pdf.roundedRect(
        badgeCenterX - badgeW / 2,
        badgeCenterY - badgeH / 2,
        badgeW,
        badgeH,
        badgeH / 2,
        badgeH / 2,
        'FD'
      );
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(10 * scale);
      pdf.setTextColor(style.toggleText);
      pdf.text(label, badgeCenterX, badgeCenterY + 3.2 * scale, {
        align: 'center',
      });
    }
  }

  pdf.save(`${sanitizeFilename(doc.title)}.pdf`);
  return { widthPt: Math.round(pageW), heightPt: Math.round(pageH) };
}
