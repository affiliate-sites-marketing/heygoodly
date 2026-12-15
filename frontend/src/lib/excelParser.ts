/**
 * Zero-dependency browser Excel (.xlsx) & CSV/TSV parser.
 * Supports grouping multiple offer rows (e.g. 20% OFF code XXX + 30% OFF code YYY)
 * under the same Brand / Store Name so AI only runs 1 job per brand while creating all real offers.
 */

export interface ManualOfferInput {
  name: string;
  discountValue: string;
  code: string;
  urlRef: string;
  description: string;
}

export interface BatchBrandRow {
  storeName: string;
  affiliateUrl: string;
  targetKeyword: string;
  couponCount: number;
  manualOffers: ManualOfferInput[];
}

function readUint16LE(buf: Uint8Array, offset: number): number {
  return buf[offset] | (buf[offset + 1] << 8);
}

function readUint32LE(buf: Uint8Array, offset: number): number {
  return (
    buf[offset] |
    (buf[offset + 1] << 8) |
    (buf[offset + 2] << 16) |
    (buf[offset + 3] << 24)
  ) >>> 0;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  writer.write(copy);
  writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

async function unzipXlsxEntries(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8');

  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (readUint32LE(bytes, i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid .xlsx file (ZIP structure not found).');
  }

  const cdCount = readUint16LE(bytes, eocdOffset + 10);
  let cdOffset = readUint32LE(bytes, eocdOffset + 16);

  const entries = new Map<string, string>();
  for (let i = 0; i < cdCount; i++) {
    if (readUint32LE(bytes, cdOffset) !== 0x02014b50) break;
    const method = readUint16LE(bytes, cdOffset + 10);
    const compSize = readUint32LE(bytes, cdOffset + 20);
    const nameLen = readUint16LE(bytes, cdOffset + 28);
    const extraLen = readUint16LE(bytes, cdOffset + 30);
    const commentLen = readUint16LE(bytes, cdOffset + 32);
    const localHeaderOffset = readUint32LE(bytes, cdOffset + 42);

    const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (
      name === 'xl/sharedStrings.xml' ||
      name === 'xl/worksheets/sheet1.xml' ||
      /^xl\/worksheets\/sheet\d+\.xml$/.test(name)
    ) {
      const localNameLen = readUint16LE(bytes, localHeaderOffset + 26);
      const localExtraLen = readUint16LE(bytes, localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);
      const raw = method === 0 ? slice : method === 8 ? await inflateRaw(slice) : new Uint8Array();
      entries.set(name, decoder.decode(raw));
    }
  }
  return entries;
}

function colRefToIndex(cellRef: string): number {
  const match = cellRef.match(/^([A-Z]+)/i);
  if (!match) return 0;
  let idx = 0;
  const letters = match[1].toUpperCase();
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseXlsxGrid(entries: Map<string, string>): string[][] {
  const parser = new DOMParser();

  const sharedStrings: string[] = [];
  const ssXml = entries.get('xl/sharedStrings.xml');
  if (ssXml) {
    const ssDoc = parser.parseFromString(ssXml, 'application/xml');
    const siNodes = ssDoc.getElementsByTagName('si');
    for (let i = 0; i < siNodes.length; i++) {
      const tNodes = siNodes[i].getElementsByTagName('t');
      let text = '';
      for (let j = 0; j < tNodes.length; j++) {
        text += tNodes[j].textContent ?? '';
      }
      sharedStrings.push(text);
    }
  }

  const sheetXml =
    entries.get('xl/worksheets/sheet1.xml') ??
    Array.from(entries.entries()).find(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))?.[1];
  if (!sheetXml) {
    throw new Error('No worksheet found inside Excel file.');
  }

  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const rowNodes = sheetDoc.getElementsByTagName('row');
  const grid: string[][] = [];

  for (let r = 0; r < rowNodes.length; r++) {
    const cells = rowNodes[r].getElementsByTagName('c');
    const rowArr: string[] = [];
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c];
      const ref = cell.getAttribute('r') || '';
      const colIdx = ref ? colRefToIndex(ref) : c;
      const cellType = cell.getAttribute('t') || '';

      let value = '';
      if (cellType === 's') {
        const v = cell.getElementsByTagName('v')[0]?.textContent ?? '';
        const ssIdx = Number(v);
        value = Number.isFinite(ssIdx) ? (sharedStrings[ssIdx] ?? '') : '';
      } else if (cellType === 'inlineStr') {
        const tNodes = cell.getElementsByTagName('t');
        for (let k = 0; k < tNodes.length; k++) value += tNodes[k].textContent ?? '';
      } else {
        value = cell.getElementsByTagName('v')[0]?.textContent ?? '';
      }
      rowArr[colIdx] = value.trim();
    }
    if (rowArr.some((v) => v && v.trim() !== '')) {
      grid.push(rowArr.map((v) => (v ?? '').trim()));
    }
  }
  return grid;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvGrid(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const first = lines[0];
  const delimiter = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
  return lines.map((line) => parseCsvLine(line, delimiter));
}

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.join(' ').toLowerCase();
  return (
    joined.includes('store') ||
    joined.includes('brand') ||
    joined.includes('tên') ||
    joined.includes('affiliate') ||
    joined.includes('discount') ||
    joined.includes('coupon')
  );
}

/**
 * Converts spreadsheet grid into grouped Brand rows.
 * Columns:
 *   A: Brand / Store Name (required)
 *   B: Affiliate URL (shared or per-offer)
 *   C: Target Keyword (optional)
 *   D: Offer Title (optional — or legacy numeric Coupon Count if cols E & F are empty)
 *   E: Discount Value (optional, e.g. "20% OFF", "$15 OFF")
 *   F: Coupon Code (optional, e.g. "XXX", "YYY")
 */
export function gridToBatchRows(grid: string[][]): BatchBrandRow[] {
  if (!grid.length) return [];
  const startIdx = isHeaderRow(grid[0]) ? 1 : 0;
  const byBrand = new Map<string, BatchBrandRow>();

  for (let i = startIdx; i < grid.length; i++) {
    const cols = grid[i];
    const storeName = (cols[0] ?? '').trim();
    if (!storeName) continue;
    const affiliateUrl = (cols[1] ?? '').trim();
    const targetKeyword = (cols[2] ?? '').trim();
    const colD = (cols[3] ?? '').trim();
    const colE = (cols[4] ?? '').trim();
    const colF = (cols[5] ?? '').trim();

    const key = storeName.toLowerCase();
    let group = byBrand.get(key);
    if (!group) {
      group = {
        storeName,
        affiliateUrl,
        targetKeyword,
        couponCount: 4,
        manualOffers: [],
      };
      byBrand.set(key, group);
    } else {
      if (!group.affiliateUrl && affiliateUrl) group.affiliateUrl = affiliateUrl;
      if (!group.targetKeyword && targetKeyword) group.targetKeyword = targetKeyword;
    }

    // Legacy 4-column format: col D is just a number (0..10) and E/F are empty
    const isLegacyCount = colD !== '' && /^\d+$/.test(colD) && !colE && !colF;
    if (isLegacyCount) {
      const n = Number(colD);
      if (n >= 0 && n <= 10) group.couponCount = n;
      continue;
    }

    // Real offer row (has Offer Title, Discount, or Coupon Code)
    if (colD || colE || colF) {
      const discountValue = colE || (colD.match(/(\d+%\s*OFF|\$\d+\s*OFF|FREE\s*SHIP)/i)?.[0] ?? 'DEAL');
      const offerName =
        colD ||
        (colF ? `${discountValue} ${storeName} (Code: ${colF})` : `${discountValue} ${storeName} Deal`);
      group.manualOffers.push({
        name: offerName,
        discountValue: discountValue.toUpperCase(),
        code: colF,
        urlRef: affiliateUrl || group.affiliateUrl,
        description: colF
          ? `Use promo code ${colF} to save ${discountValue} at ${storeName}.`
          : `Save ${discountValue} at ${storeName}.`,
      });
    }
  }

  return Array.from(byBrand.values()).map((g) => ({
    ...g,
    couponCount: g.manualOffers.length > 0 ? g.manualOffers.length : g.couponCount,
  }));
}

export function parsePastedBatchText(text: string): BatchBrandRow[] {
  const grid = parseCsvGrid(text);
  return gridToBatchRows(grid);
}

export async function parseSpreadsheetFile(file: File): Promise<BatchBrandRow[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    const buffer = await file.arrayBuffer();
    const entries = await unzipXlsxEntries(buffer);
    const grid = parseXlsxGrid(entries);
    return gridToBatchRows(grid);
  }
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const grid = parseCsvGrid(text);
    return gridToBatchRows(grid);
  }
  throw new Error('Only .xlsx and .csv files are supported.');
}

export function downloadBatchTemplateCsv(): void {
  const csv = [
    'Brand / Store Name,Affiliate URL,Target Keyword (Optional),Offer Title (Optional),Discount (Optional),Coupon Code (Optional)',
    'Nilight,https://www.nilight.com,nilight led light bar review,20% Off Sitewide LED Light Bars,20% OFF,XXX',
    'Nilight,https://www.nilight.com,,30% Off Off-Road Rock Light Kits,30% OFF,YYY',
    'Anker,https://www.anker.com,anker 140w gan charger review,$20 Off Prime 140W Charger,$20 OFF,ANKER20',
  ].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ai-batch-brands-offers-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- Pure-TS Styled Real .xlsx Builder (Zero Dependencies, Valid OOXML) ---

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoredZip(files: Array<{ name: string; content: string }>): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const dataBytes = enc.encode(f.content);
    const crc = crc32(dataBytes);

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // method = stored
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + dataBytes.length;
  }

  const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of localParts) { out.set(p, pos); pos += p.length; }
  for (const p of centralParts) { out.set(p, pos); pos += p.length; }
  out.set(eocd, pos);
  return out;
}

export function downloadBatchTemplateXlsx(): void {
  const headers = [
    'Brand / Store Name *',
    'Affiliate URL',
    'Target Keyword (Optional)',
    'Offer Title (Optional)',
    'Discount',
    'Coupon Code',
  ];
  const sampleRows = [
    ['Nilight', 'https://www.nilight.com', 'nilight led light bar review', '20% Off Sitewide LED Light Bars', '20% OFF', 'XXX'],
    ['Nilight', 'https://www.nilight.com', '', '30% Off Off-Road Rock Light Kits', '30% OFF', 'YYY'],
    ['Anker', 'https://www.anker.com', 'anker 140w gan charger review', '$20 Off Prime 140W GaN Charger', '$20 OFF', 'ANKER20'],
    ['Ugreen', 'https://www.ugreen.com', '', '15% Off Nexode Charging Series', '15% OFF', 'UGREEN15'],
  ];

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const buildRowXml = (cells: string[], rowNum: number, isHeader: boolean): string => {
    const ht = isHeader ? '28' : '22';
    const cellXml = cells
      .map((val, cIdx) => {
        const ref = `${colLetters[cIdx]}${rowNum}`;
        // Style: 1=Indigo Header, 2=White Row, 3=Zebra Row, 4=Emerald Badge (Discount/Code)
        let styleIdx = isHeader ? 1 : rowNum % 2 === 0 ? 2 : 3;
        if (!isHeader && (cIdx === 4 || cIdx === 5) && val) styleIdx = 4;
        return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${xmlEscape(val)}</t></is></c>`;
      })
      .join('');
    return `<row r="${rowNum}" ht="${ht}" customHeight="1">${cellXml}</row>`;
  };

  const rowsXml = [
    buildRowXml(headers, 1, true),
    ...sampleRows.map((r, i) => buildRowXml(r, i + 2, false)),
  ].join('');

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>` +
    `<col min="1" max="1" width="22" customWidth="1"/>` +
    `<col min="2" max="2" width="32" customWidth="1"/>` +
    `<col min="3" max="3" width="30" customWidth="1"/>` +
    `<col min="4" max="4" width="36" customWidth="1"/>` +
    `<col min="5" max="5" width="15" customWidth="1"/>` +
    `<col min="6" max="6" width="18" customWidth="1"/>` +
    `</cols>` +
    `<sheetData>${rowsXml}</sheetData>` +
    `</worksheet>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="3">` +
    `<font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF047857"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="5">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="2">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="5">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
    `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
    `<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>` +
    `</cellXfs>` +
    `</styleSheet>`;

  const zipBytes = buildStoredZip([
    {
      name: '[Content_Types].xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `</Types>`,
    },
    {
      name: '_rels/.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets><sheet name="Brands &amp; Offers" sheetId="1" r:id="rId1"/></sheets>` +
        `</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);

  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);
  const blob = new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ai-batch-brands-offers-template.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
