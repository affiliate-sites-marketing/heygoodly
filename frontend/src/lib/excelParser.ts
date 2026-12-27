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
  expireAt?: string;
}

export interface BatchBrandRow {
  storeName: string;
  affiliateUrl: string;
  brandWebsiteUrl?: string;
  targetKeyword: string;
  secondaryKeywords?: string;
  searchIntent?: string;
  categoryName?: string;
  commission?: string;
  couponCount: number;
  reviewCount?: number;
  manualOffers: ManualOfferInput[];
  warnings?: string[];
  splitCodeCount?: number;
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

interface ColumnIndexMap {
  store: number;
  url: number;
  brandWebsite: number;
  codes: number;
  discount: number;
  offerTitle: number;
  expire: number;
  category: number;
  primaryKw: number;
  secondaryKw: number;
  intent: number;
  commission: number;
}

function detectColumnMap(headerRow: string[] | null): ColumnIndexMap {
  // Default to ultra-lean 6-col format: A=Store, B=URL, C=Coupon Codes, D=Discount/Offer, E=Expire Date, F=Category
  const map: ColumnIndexMap = {
    store: 0,
    url: 1,
    brandWebsite: -1,
    codes: 2,
    discount: 3,
    offerTitle: -1,
    expire: 4,
    category: 5,
    primaryKw: -1,
    secondaryKw: -1,
    intent: -1,
    commission: -1,
  };
  if (!headerRow || headerRow.length === 0) return map;

  const norm = headerRow.map((h) => (h || '').toLowerCase().trim());
  // Detect legacy 6-col format: A=Store, B=URL, C=Target Keyword, D=Offer Title, E=Discount, F=Coupon Code
  const isLegacy =
    (norm[2]?.includes('keyword') || norm[2]?.includes('từ khóa')) &&
    (norm[5]?.includes('code') || norm[5]?.includes('mã'));
  if (isLegacy) {
    map.primaryKw = 2;
    map.offerTitle = 3;
    map.discount = 4;
    map.codes = 5;
    map.expire = -1;
    map.category = -1;
  }

  // Header-aware overrides (works for any column order!)
  norm.forEach((h, idx) => {
    if (!h) return;
    if (h.includes('brand website') || h.includes('website brand') || h.includes('trang chủ') || h.includes('homepage') || h === 'domain') map.brandWebsite = idx;
    else if (h.includes('store') || h.includes('brand') || h.includes('tên')) map.store = idx;
    else if (h.includes('url') || h.includes('link') || h.includes('website') || h.includes('ref')) map.url = idx;
    else if (h.includes('secondary') || h.includes('lsi') || h.includes('từ khóa phụ')) map.secondaryKw = idx;
    else if (h.includes('keyword') || h.includes('từ khóa')) map.primaryKw = idx;
    else if (h.includes('coupon') || h.includes('code') || h.includes('mã')) map.codes = idx;
    else if (h.includes('offer title') || h.includes('tiêu đề offer')) map.offerTitle = idx;
    else if (h.includes('discount') || h.includes('offer') || h.includes('giảm') || h.includes('ưu đãi')) map.discount = idx;
    else if (h.includes('expire') || h.includes('hết hạn') || h.includes('date') || h.includes('ngày')) map.expire = idx;
    else if (h.includes('category') || h.includes('danh mục') || h.includes('chuyên mục')) map.category = idx;
    else if (h.includes('intent') || h.includes('mục đích')) map.intent = idx;
    else if (h.includes('commission') || h.includes('hoa hồng')) map.commission = idx;
  });

  return map;
}

function splitCouponCodes(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  const parts = raw
    .split(/[,;|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const key = p.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(p);
    }
  }
  return unique;
}

function normalizeExpireDate(raw: string): { iso?: string; expired?: boolean; invalid?: boolean } {
  const s = (raw || '').trim();
  if (!s) return {};

  let yyyy = 0;
  let mm = 0;
  let dd = 0;

  // Excel serial date (e.g. 46387 -> 2026-12-31)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial > 25569 && serial < 73050) {
      const utcMs = (serial - 25569) * 86400 * 1000;
      const d = new Date(utcMs);
      yyyy = d.getUTCFullYear();
      mm = d.getUTCMonth() + 1;
      dd = d.getUTCDate();
    }
  } else if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s)) {
    const p = s.split(/[-/]/).map(Number);
    yyyy = p[0];
    mm = p[1];
    dd = p[2];
  } else if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(s)) {
    const p = s.split(/[-/]/).map(Number);
    // Support DD/MM/YYYY or MM/DD/YYYY gracefully
    if (p[0] > 12) {
      dd = p[0];
      mm = p[1];
    } else {
      mm = p[0];
      dd = p[1];
    }
    yyyy = p[2];
  }

  if (yyyy >= 2020 && yyyy <= 2040 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
    const iso = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    const todayIso = new Date().toISOString().slice(0, 10);
    return { iso, expired: iso < todayIso };
  }
  return { invalid: true };
}

function extractDiscountBadge(text: string): string {
  const m = text.match(/(\d+%\s*OFF|\$\d+(?:\.\d+)?\s*OFF|FREE\s*SHIP(?:PING)?|BOGO|BUY\s*1\s*GET\s*1)/i);
  return m ? m[0].toUpperCase().replace(/\s+/g, ' ') : 'DEAL';
}

/**
 * Header-aware spreadsheet converter supporting:
 * - Ultra-lean 6-column format (Store Name, Affiliate URL, Coupon Codes, Discount/Offer, Expire Date, Category)
 * - Legacy 6-column format & extended 11-column SEO format
 * - Blank Store Name inheritance (multi-offer rows under same brand without repeating Store Name)
 * - Multi-code splitting (e.g. "SAVE20, VIP20, NEW20, PRO20" -> 4 separate offers!)
 * - In-sheet deduplication + row validation warnings
 */
export function gridToBatchRows(grid: string[][]): BatchBrandRow[] {
  if (!grid.length) return [];
  const hasHeader = isHeaderRow(grid[0]);
  const colMap = detectColumnMap(hasHeader ? grid[0] : null);
  const startIdx = hasHeader ? 1 : 0;

  const byBrand = new Map<string, BatchBrandRow>();
  const seenOfferKeysByBrand = new Map<string, Set<string>>();
  let lastBrandKey = '';

  const cell = (cols: string[], idx: number): string => (idx >= 0 && idx < cols.length ? (cols[idx] ?? '').trim() : '');

  for (let i = startIdx; i < grid.length; i++) {
    const cols = grid[i];
    if (!cols || cols.every((c) => !c || !c.trim())) continue;

    let storeName = cell(cols, colMap.store);
    const affiliateUrl = cell(cols, colMap.url);
    const brandWebsiteUrl = cell(cols, colMap.brandWebsite);
    const rawCodes = cell(cols, colMap.codes);
    const rawDiscountOrOffer = cell(cols, colMap.discount);
    const rawOfferTitle = cell(cols, colMap.offerTitle);
    const rawExpire = cell(cols, colMap.expire);
    const rawCategory = cell(cols, colMap.category);
    const rawPrimaryKw = cell(cols, colMap.primaryKw);
    const rawSecondaryKw = cell(cols, colMap.secondaryKw);
    const rawIntent = cell(cols, colMap.intent);
    const rawCommission = cell(cols, colMap.commission);

    // Blank Store Name inheritance: if row has offer/code data, attach to previous Store!
    if (!storeName) {
      if (lastBrandKey && (rawCodes || rawDiscountOrOffer || rawOfferTitle || affiliateUrl)) {
        storeName = byBrand.get(lastBrandKey)?.storeName || '';
      } else {
        continue;
      }
    }
    if (!storeName) continue;

    const key = storeName.toLowerCase();
    lastBrandKey = key;

    let group = byBrand.get(key);
    if (!group) {
      group = {
        storeName,
        affiliateUrl,
        brandWebsiteUrl: brandWebsiteUrl || undefined,
        targetKeyword: rawPrimaryKw,
        secondaryKeywords: rawSecondaryKw,
        searchIntent: rawIntent,
        categoryName: rawCategory,
        commission: rawCommission,
        couponCount: 2,
        reviewCount: 1,
        manualOffers: [],
        warnings: [],
        splitCodeCount: 0,
      };
      byBrand.set(key, group);
      seenOfferKeysByBrand.set(key, new Set<string>());
    } else {
      if (!group.affiliateUrl && affiliateUrl) group.affiliateUrl = affiliateUrl;
      if (!group.brandWebsiteUrl && brandWebsiteUrl) group.brandWebsiteUrl = brandWebsiteUrl;
      if (!group.targetKeyword && rawPrimaryKw) group.targetKeyword = rawPrimaryKw;
      if (!group.secondaryKeywords && rawSecondaryKw) group.secondaryKeywords = rawSecondaryKw;
      if (!group.searchIntent && rawIntent) group.searchIntent = rawIntent;
      if (!group.categoryName && rawCategory) group.categoryName = rawCategory;
      if (!group.commission && rawCommission) group.commission = rawCommission;
    }

    // Validate URL format
    if (affiliateUrl && !/^https?:\/\/.+\..+/i.test(affiliateUrl)) {
      const w = `URL không hợp lệ: "${affiliateUrl}"`;
      if (!group.warnings!.includes(w)) group.warnings!.push(w);
    }

    // Legacy 4-column count support (only when no codes/expire/category)
    const isLegacyCount =
      colMap.offerTitle >= 0 &&
      rawOfferTitle !== '' &&
      /^\d+$/.test(rawOfferTitle) &&
      !rawDiscountOrOffer &&
      !rawCodes;
    if (isLegacyCount) {
      const n = Number(rawOfferTitle);
      if (n >= 0 && n <= 10) group.couponCount = n;
      continue;
    }

    // Parse & validate Expire Date
    const expParsed = normalizeExpireDate(rawExpire);
    if (expParsed.invalid) {
      group.warnings!.push(`Ngày hết hạn sai định dạng: "${rawExpire}" (cần YYYY-MM-DD)`);
    } else if (expParsed.expired) {
      group.warnings!.push(`Mã có ngày hết hạn trong quá khứ (${expParsed.iso})`);
    }

    // Split multiple coupon codes (e.g. "SAVE20, VIP20, NEW20, PRO20" -> 4 separate offers!)
    const codes = splitCouponCodes(rawCodes);
    const hasOfferData = codes.length > 0 || Boolean(rawOfferTitle) || Boolean(rawDiscountOrOffer);
    if (!hasOfferData) continue;

    if (codes.length > 1) {
      group.splitCodeCount = (group.splitCodeCount || 0) + codes.length;
    }

    const baseDiscount = rawDiscountOrOffer
      ? extractDiscountBadge(rawDiscountOrOffer)
      : rawOfferTitle
      ? extractDiscountBadge(rawOfferTitle)
      : 'DEAL';
    const baseTitle =
      rawOfferTitle ||
      (rawDiscountOrOffer && rawDiscountOrOffer.length > baseDiscount.length + 2
        ? rawDiscountOrOffer
        : '');

    const seenSet = seenOfferKeysByBrand.get(key)!;
    const codeEntries = codes.length > 0 ? codes : [''];
    const codeTitleSuffixes = ['Promo Code', 'Discount Code', 'Coupon Code'] as const;

    for (let cIdx = 0; cIdx < codeEntries.length; cIdx++) {
      const singleCode = codeEntries[cIdx];
      let rowDiscount = baseDiscount;
      if ((rowDiscount === 'DEAL' || !rowDiscount) && singleCode) {
        const mPct = singleCode.match(/(\d{1,2})/);
        const parsedPct = mPct ? Number(mPct[1]) : 10;
        const pct = parsedPct >= 5 && parsedPct <= 80 ? parsedPct : 10;
        rowDiscount = `${pct}% OFF`;
      }
      const prettyPct = rowDiscount.replace(/\s*OFF$/i, '').trim();
      const suffix = codeTitleSuffixes[(group.manualOffers.length + cIdx) % codeTitleSuffixes.length];
      const offerName = baseTitle
        ? codes.length > 1
          ? `${baseTitle} (${singleCode})`
          : baseTitle
        : singleCode
        ? `${prettyPct} Off ${storeName} ${suffix}`
        : `${prettyPct} Off ${storeName} Deal`;

      const dedupKey = singleCode ? `code:${singleCode.toLowerCase()}` : `name:${offerName.toLowerCase()}`;
      if (seenSet.has(dedupKey)) {
        const w = `Đã tự gộp mã/offer trùng: ${singleCode || offerName}`;
        if (!group.warnings!.includes(w)) group.warnings!.push(w);
        continue;
      }
      seenSet.add(dedupKey);

      group.manualOffers.push({
        name: offerName,
        discountValue: rowDiscount,
        code: singleCode,
        urlRef: affiliateUrl || group.affiliateUrl,
        description: singleCode
          ? `Apply verified ${storeName} promo code ${singleCode} at checkout to save ${rowDiscount}.`
          : `Activate this verified ${storeName} deal to save ${rowDiscount}.`,
        expireAt: expParsed.iso,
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

export function downloadBatchTemplateCsv(categories?: string[]): void {
  const firstCat = categories?.[0] || 'Automotive';
  const secondCat = categories?.[1] || categories?.[0] || 'Tech & Gadgets';
  const csv = [
    'Store Name *,Affiliate URL *,Coupon Codes (1 or many),Discount / Offer (Optional),Expire Date (YYYY-MM-DD),Category (Optional)',
    `Nilight,https://www.nilight.com/?ref=aff,"SAVE20, VIP20, NEW20, PRO20",20% Off Sitewide LED Light Bars,2026-12-31,${firstCat}`,
    ',,ROCK30,30% Off Off-Road Rock Light Kits,2026-10-15,',
    `Anker,https://www.anker.com/?ref=aff,"ANKER20; PRIME20",$20 Off Prime 140W GaN Charger,2026-11-30,${secondCat}`,
    `Ugreen,https://www.ugreen.com/?ref=aff,,,,${secondCat}`,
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

export function downloadBatchTemplateXlsx(categories?: string[]): void {
  const cleanCats = Array.from(
    new Set((categories || []).map((c) => c.trim()).filter(Boolean))
  );
  const categoryList =
    cleanCats.length > 0
      ? cleanCats
      : ['Automotive', 'Tech & Gadgets', 'Home & Garden', 'Health & Wellness', 'Fashion & Beauty', 'Software & SaaS'];

  const headers = [
    'Store Name *',
    'Affiliate URL *',
    'Coupon Codes (1 or many)',
    'Discount / Offer (Optional)',
    'Expire Date (YYYY-MM-DD)',
    'Category (Dropdown)',
  ];
  const sampleRows = [
    ['Nilight', 'https://www.nilight.com/?ref=aff', 'SAVE20, VIP20, NEW20, PRO20', '20% Off Sitewide LED Light Bars', '2026-12-31', categoryList[0]],
    ['', '', 'ROCK30', '30% Off Off-Road Rock Light Kits', '2026-10-15', ''],
    ['Anker', 'https://www.anker.com/?ref=aff', 'ANKER20; PRIME20', '$20 Off Prime 140W GaN Charger', '2026-11-30', categoryList[1] || categoryList[0]],
    ['Ugreen', 'https://www.ugreen.com/?ref=aff', '', '', '', categoryList[1] || categoryList[0]],
  ];

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const buildRowXml = (cells: string[], rowNum: number, isHeader: boolean, highlightCols: number[] = []): string => {
    const ht = isHeader ? '28' : '22';
    const cellXml = cells
      .map((val, cIdx) => {
        const ref = `${colLetters[cIdx]}${rowNum}`;
        let styleIdx = isHeader ? 1 : rowNum % 2 === 0 ? 2 : 3;
        if (!isHeader && highlightCols.includes(cIdx) && val) styleIdx = 4;
        return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${xmlEscape(val)}</t></is></c>`;
      })
      .join('');
    return `<row r="${rowNum}" ht="${ht}" customHeight="1">${cellXml}</row>`;
  };

  // Sheet 1: Brands & Offers + Native Excel Data Validations (URL, Date, Live DB Category Dropdown)
  const sheet1RowsXml = [
    buildRowXml(headers, 1, true),
    ...sampleRows.map((r, i) => buildRowXml(r, i + 2, false, [2, 3])),
  ].join('');

  const catEndRow = categoryList.length + 1;
  const dataValidationsXml =
    `<dataValidations count="3">` +
    `<dataValidation type="custom" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
    `promptTitle="Affiliate URL" prompt="Link bắt đầu bằng https:// hoặc http:// (để trống ở dòng Offer con để dùng chung link Store)" ` +
    `errorTitle="Link chưa đúng định dạng" error="Affiliate URL nên bắt đầu bằng https:// hoặc http://" sqref="B2:B500">` +
    `<formula1>OR(B2=&quot;&quot;,LEFT(B2,7)=&quot;http://&quot;,LEFT(B2,8)=&quot;https://&quot;)</formula1>` +
    `</dataValidation>` +
    `<dataValidation type="date" operator="between" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
    `promptTitle="Expire Date (YYYY-MM-DD)" prompt="Nhập ngày hết hạn dạng YYYY-MM-DD (vd: 2026-12-31). Trên Google Sheets nhấp đúp để mở lịch chọn ngày!" ` +
    `errorTitle="Sai định dạng ngày" error="Vui lòng nhập ngày hợp lệ trong khoảng 2025-01-01 đến 2035-12-31" sqref="E2:E500">` +
    `<formula1>45658</formula1><formula2>49674</formula2>` +
    `</dataValidation>` +
    `<dataValidation type="list" errorStyle="information" allowBlank="1" showInputMessage="1" showErrorMessage="1" ` +
    `promptTitle="Category (Danh mục)" prompt="Bấm mũi tên để chọn đúng Category đang có trên website (hoặc để trống để AI tự phân loại)" ` +
    `sqref="F2:F500">` +
    `<formula1>'Categories_List'!$A$2:$A$${catEndRow}</formula1>` +
    `</dataValidation>` +
    `</dataValidations>`;

  const sheet1Xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>` +
    `<col min="1" max="1" width="20" customWidth="1"/>` +
    `<col min="2" max="2" width="32" customWidth="1"/>` +
    `<col min="3" max="3" width="30" customWidth="1"/>` +
    `<col min="4" max="4" width="34" customWidth="1"/>` +
    `<col min="5" max="5" width="22" customWidth="1"/>` +
    `<col min="6" max="6" width="24" customWidth="1"/>` +
    `</cols>` +
    `<sheetData>${sheet1RowsXml}</sheetData>` +
    dataValidationsXml +
    `</worksheet>`;

  // Sheet 2: Huong_Dan (Step-by-step usage guide right inside Excel!)
  const guideRows = [
    ['Cột / Mục', 'Bắt buộc?', 'Cách nhập chuẩn & Mẹo dùng siêu nhanh (Điền ít nhất — AI lo 90% còn lại)'],
    ['A: Store Name *', 'Bắt buộc (dòng đầu)', 'Nhập tên Brand/Store (vd: Nilight). Nếu 1 Store có nhiều Offer ở dòng dưới, ĐỂ TRỐNG cột A ở các dòng sau để hệ thống tự gom chung vào 1 Store (không chạy trùng!).'],
    ['B: Affiliate URL *', 'Bắt buộc (dòng đầu)', 'Nhập link tiếp thị Affiliate của bạn (bắt đầu bằng https://). Dòng Offer con để trống sẽ tự kế thừa link Store, hoặc nhập link trang sản phẩm riêng nếu muốn.'],
    ['C: Coupon Codes', 'Tùy chọn', 'Nhập 1 mã hoặc NHIỀU MÃ cách nhau bằng dấu phẩy (,), chấm phẩy (;), gạch đứng (|) hoặc xuống dòng. Ví dụ: "SAVE20, VIP20, NEW20, PRO20" -> hệ thống TỰ TÁCH THÀNH 4 OFFER RIÊNG (đều bật Verified). Để trống nếu là Deal không mã hoặc muốn AI tự săn Offer.'],
    ['D: Discount / Offer', 'Tùy chọn', 'Ghi ngắn gọn mức giảm hoặc tên ưu đãi (vd: "20% Off Sitewide", "$20 Off Prime 140W", "FREE SHIP"). Để trống AI sẽ tự viết tiêu đề & mô tả chuẩn SEO.'],
    ['E: Expire Date', 'Tùy chọn', 'Nhập ngày hết hạn dạng YYYY-MM-DD (vd: 2026-12-31). Trên Google Sheets nhấp đúp vào ô sẽ bật lịch chọn ngày. Để trống = không hết hạn.'],
    ['F: Category', 'Tùy chọn (Dropdown)', 'Bấm mũi tên sổ xuống để chọn đúng Danh mục thật đang có trên website (lấy từ Sheet 3 Categories_List). Để trống -> AI tự phân loại vào danh mục phù hợp nhất!'],
    ['Chống trùng 2 lớp', 'Tự động 100%', 'Hệ thống tự gộp Store trùng tên/domain, tự bỏ qua mã giảm giá hoặc Deal đã tồn tại trong DB, và có nút 1-click "Chỉ chạy Brand chưa có bài Review" để tránh trùng từ khóa SEO.'],
    ['AI Tự động làm gì?', 'Tự động 100%', 'Từ 2 cột A + B, AI tự nghiên cứu 1 Từ khóa chính + 6-10 Từ khóa phụ LSI, tạo Store chuẩn SEO (Meta, About, FAQ, Logo), tạo Offer chuẩn SEO, viết Bài Review chuẩn Google SEO 2026 + CRO (Quick Verdict, Bảng thông số, FAQ Schema, Ảnh SEO), và tự tạo Bài Social cho các kênh bạn chọn!'],
  ];
  const sheet2RowsXml = guideRows
    .map((r, i) => {
      const cells = r.map((val, cIdx) => {
        const ref = `${colLetters[cIdx]}${i + 1}`;
        const styleIdx = i === 0 ? 1 : cIdx === 0 ? 4 : i % 2 === 0 ? 2 : 3;
        return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${xmlEscape(val)}</t></is></c>`;
      }).join('');
      return `<row r="${i + 1}" ht="${i === 0 ? 28 : 34}" customHeight="1">${cells}</row>`;
    })
    .join('');

  const sheet2Xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>` +
    `<col min="1" max="1" width="22" customWidth="1"/>` +
    `<col min="2" max="2" width="20" customWidth="1"/>` +
    `<col min="3" max="3" width="95" customWidth="1"/>` +
    `</cols>` +
    `<sheetData>${sheet2RowsXml}</sheetData>` +
    `</worksheet>`;

  // Sheet 3: Categories_List (Live DB Categories powering Sheet 1 Dropdown)
  const sheet3RowsXml = [
    `<row r="1" ht="26" customHeight="1"><c r="A1" t="inlineStr" s="1"><is><t>Available Website Categories</t></is></c></row>`,
    ...categoryList.map(
      (cat, idx) =>
        `<row r="${idx + 2}" ht="20" customHeight="1"><c r="A${idx + 2}" t="inlineStr" s="${idx % 2 === 0 ? 2 : 3}"><is><t>${xmlEscape(cat)}</t></is></c></row>`
    ),
  ].join('');

  const sheet3Xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<cols><col min="1" max="1" width="32" customWidth="1"/></cols>` +
    `<sheetData>${sheet3RowsXml}</sheetData>` +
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
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
    `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
    `<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>` +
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
        `<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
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
        `<sheets>` +
        `<sheet name="Brands &amp; Offers" sheetId="1" r:id="rId1"/>` +
        `<sheet name="Huong_Dan" sheetId="2" r:id="rId2"/>` +
        `<sheet name="Categories_List" sheetId="3" r:id="rId3"/>` +
        `</sheets>` +
        `</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>` +
        `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>` +
        `<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
    { name: 'xl/worksheets/sheet2.xml', content: sheet2Xml },
    { name: 'xl/worksheets/sheet3.xml', content: sheet3Xml },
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
