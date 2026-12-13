import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export type AnalyticsEventType = 'visit' | 'calc_success' | 'calc_error' | 'print' | 'download_html';
export type DeviceCategory = 'mobile' | 'tablet' | 'desktop';

export interface AnalyticsRecord {
  id: string;
  eventType: AnalyticsEventType;
  deviceType: DeviceCategory;
  universityId: string;
  governorate: string;
  mode: string;
  selectedItems: string[];
  errorReason?: string;
  createdAtMs: number;
}

export function detectDeviceCategory(): DeviceCategory {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function makeEventId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `evt_${Date.now()}_${rand}`;
}

export async function trackAnalyticsEvent(payload: {
  eventType: AnalyticsEventType;
  universityId: string;
  governorate: string;
  mode: string;
  selectedItems: string[];
  errorReason?: string;
}): Promise<void> {
  try {
    const id = makeEventId();
    const ref = doc(collection(db, 'analytics_events'), id);
    await setDoc(ref, {
      eventType: payload.eventType,
      deviceType: detectDeviceCategory(),
      universityId: (payload.universityId || 'just').slice(0, 64),
      governorate: (payload.governorate || 'غير محدد').slice(0, 64),
      mode: (payload.mode || 'cumulative_and_semester').slice(0, 64),
      selectedItems: payload.selectedItems.slice(0, 20).map((s) => String(s).slice(0, 60)),
      ...(payload.errorReason ? { errorReason: payload.errorReason.slice(0, 200) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Analytics telemetry never interrupts visitor UX
  }
}

export type AnalyticsPeriod = 'all' | 'week' | 'month' | 'custom';

export interface AnalyticsSummary {
  totalVisits: number;
  mobileCount: number;
  tabletCount: number;
  desktopCount: number;
  calcSuccessCount: number;
  calcErrorCount: number;
  printCount: number;
  downloadCount: number;
  topGovernorates: { label: string; count: number }[];
  topUniversities: { label: string; count: number }[];
  topSelectedItems: { label: string; count: number }[];
  recentEvents: AnalyticsRecord[];
}

export function filterEventsByPeriod(
  events: AnalyticsRecord[],
  period: AnalyticsPeriod,
  customFrom?: string,
  customTo?: string
): AnalyticsRecord[] {
  const now = Date.now();
  let startMs = 0;
  let endMs = now + 86400000;

  if (period === 'week') {
    startMs = now - 7 * 24 * 60 * 60 * 1000;
  } else if (period === 'month') {
    startMs = now - 30 * 24 * 60 * 60 * 1000;
  } else if (period === 'custom') {
    if (customFrom) {
      const parsedFrom = new Date(customFrom).getTime();
      if (!Number.isNaN(parsedFrom)) startMs = parsedFrom;
    }
    if (customTo) {
      const parsedTo = new Date(customTo).getTime();
      if (!Number.isNaN(parsedTo)) endMs = parsedTo + 24 * 60 * 60 * 1000 - 1;
    }
  }

  return events.filter((e) => e.createdAtMs >= startMs && e.createdAtMs <= endMs);
}

function topCounts(map: Record<string, number>, max = 6): { label: string; count: number }[] {
  return Object.entries(map)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, max);
}

export function summarizeAnalytics(events: AnalyticsRecord[]): AnalyticsSummary {
  let totalVisits = 0;
  let mobileCount = 0;
  let tabletCount = 0;
  let desktopCount = 0;
  let calcSuccessCount = 0;
  let calcErrorCount = 0;
  let printCount = 0;
  let downloadCount = 0;

  const govMap: Record<string, number> = {};
  const uniMap: Record<string, number> = {};
  const itemsMap: Record<string, number> = {};

  for (const ev of events) {
    if (ev.deviceType === 'mobile') mobileCount += 1;
    else if (ev.deviceType === 'tablet') tabletCount += 1;
    else desktopCount += 1;

    if (ev.eventType === 'visit') totalVisits += 1;
    else if (ev.eventType === 'calc_success') calcSuccessCount += 1;
    else if (ev.eventType === 'calc_error') calcErrorCount += 1;
    else if (ev.eventType === 'print') printCount += 1;
    else if (ev.eventType === 'download_html') downloadCount += 1;

    if (ev.governorate && ev.governorate !== 'غير محدد') {
      govMap[ev.governorate] = (govMap[ev.governorate] || 0) + 1;
    }
    if (ev.universityId) {
      uniMap[ev.universityId] = (uniMap[ev.universityId] || 0) + 1;
    }
    for (const item of ev.selectedItems || []) {
      if (item) {
        itemsMap[item] = (itemsMap[item] || 0) + 1;
      }
    }
  }

  return {
    totalVisits,
    mobileCount,
    tabletCount,
    desktopCount,
    calcSuccessCount,
    calcErrorCount,
    printCount,
    downloadCount,
    topGovernorates: topCounts(govMap),
    topUniversities: topCounts(uniMap),
    topSelectedItems: topCounts(itemsMap),
    recentEvents: [...events].sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 40),
  };
}
