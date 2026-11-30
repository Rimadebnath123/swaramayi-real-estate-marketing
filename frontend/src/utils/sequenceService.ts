export type SequenceType =
  | 'customer'
  | 'matching'
  | 'visit'
  | 'invoice'
  | 'dev_invoice'
  | 'agr'
  | 'dev_agr'
  | 'property'
  | 'dev'
  | 'project'
  | 'booking'
  | 'pva'
  | 'costsheet';

const SEQUENCE_PREFIXES: Record<SequenceType, string> = {
  customer: 'SRM-CUS',
  matching: 'SRM-MAT',
  visit: 'SRM-VS',
  invoice: 'SRM-INV',
  dev_invoice: 'SRM-DEV-INV',
  agr: 'SRM-AGR',
  dev_agr: 'SRM-AGR-DEV',
  property: 'SRM-PROP',
  dev: 'SRM-DEV',
  project: 'SRM-PROJ',
  booking: 'SRM-BKG',
  pva: 'SRM-PVA',
  costsheet: 'SRM-CS',
};

// In-memory counter snapshot hydrated from MongoDB (/api/v1/crm/sync) and /api/v1/crm/next-id.
// No localStorage is used.
const counterCache: Partial<Record<SequenceType, number>> = {};

function getApiUrl(endpoint: string): string {
  if (typeof window !== 'undefined') {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `http://${window.location.hostname}:5000${endpoint}`;
    }
  }
  return endpoint;
}

export function setCounterSnapshot(counters?: Record<string, number> | null): void {
  if (!counters || typeof counters !== 'object') return;
  for (const [k, v] of Object.entries(counters)) {
    const num = Number(v);
    if (!isNaN(num) && num >= 0) {
      const key = k as SequenceType;
      if (num > (counterCache[key] || 0)) {
        counterCache[key] = num;
      }
    }
  }
}

export function getCachedCounter(type: SequenceType): number {
  return counterCache[type] || 0;
}

export function formatSequenceCode(type: SequenceType, seq: number, year: number = new Date().getFullYear()): string {
  return `${SEQUENCE_PREFIXES[type]}-${year}-${String(seq).padStart(6, '0')}`;
}

/**
 * Synchronous read-only preview for modal placeholders and UI labels.
 * Does NOT increment the MongoDB counter and does NOT write to localStorage.
 */
export function previewNextCode(type: SequenceType, localMax: number = 0, offset: number = 0): string {
  const bestMax = Math.max(counterCache[type] || 0, localMax || 0);
  const nextVal = bestMax + 1 + offset;
  return formatSequenceCode(type, nextVal);
}

/**
 * Atomically reserves `count` unique sequential ID(s) from the MongoDB `counters` collection.
 * Falls back to incrementing the in-memory cache if the backend is temporarily unreachable.
 */
export async function reserveNextCodesFromBackend(
  type: SequenceType,
  count: number = 1,
  localMax: number = 0
): Promise<string[]> {
  const safeCount = Math.max(1, Math.min(500, Math.floor(Number(count) || 1)));

  try {
    const res = await fetch(getApiUrl('/api/v1/crm/next-id'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, count: safeCount })
    });

    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json && json.status === 'SUCCESS' && Array.isArray(json.codes) && json.codes.length === safeCount) {
        const endSeq = Number(json.seq || 0);
        if (!isNaN(endSeq) && endSeq > (counterCache[type] || 0)) {
          counterCache[type] = endSeq;
        }
        return json.codes;
      }
    }
  } catch (err) {
    console.warn(`[sequenceService] Falling back to in-memory sequence for ${type}:`, err);
  }

  const base = Math.max(counterCache[type] || 0, localMax || 0);
  counterCache[type] = base + safeCount;
  return Array.from({ length: safeCount }, (_, idx) => formatSequenceCode(type, base + 1 + idx));
}

export async function reserveNextCodeFromBackend(type: SequenceType, localMax: number = 0): Promise<string> {
  const codes = await reserveNextCodesFromBackend(type, 1, localMax);
  return codes[0];
}
