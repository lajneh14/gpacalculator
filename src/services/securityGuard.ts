export interface DeviceTelemetry {
  deviceType: 'mobile' | 'tablet' | 'desktop';
  os: string;
  browser: string;
  screenResolution: string;
  timezone: string;
}

export function collectDeviceTelemetry(): DeviceTelemetry {
  const ua = navigator.userAgent || '';
  const width = window.innerWidth;
  const deviceType: 'mobile' | 'tablet' | 'desktop' =
    width < 640 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';

  let os = 'غير معروف';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'غير معروف';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Apple Safari';

  const screenResolution = `${window.screen.width}x${window.screen.height}`;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  return { deviceType, os, browser, screenResolution, timezone };
}

export async function hashVaultPasscode(passcode: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`eng_tasharak_vault_v2:${passcode}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Memory-only progressive brute-force limiter per portal
const authFailures = new Map<string, { count: number; lockedUntilMs: number }>();

export function getAuthLockoutRemainingSeconds(scope: string): number {
  const entry = authFailures.get(scope);
  if (!entry) return 0;
  const remaining = entry.lockedUntilMs - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export function recordFailedAuthAttempt(scope: string): number {
  const prev = authFailures.get(scope) ?? { count: 0, lockedUntilMs: 0 };
  const nextCount = prev.count + 1;
  let lockMs = 0;
  if (nextCount >= 8) lockMs = 120_000;
  else if (nextCount >= 5) lockMs = 30_000;
  authFailures.set(scope, {
    count: nextCount,
    lockedUntilMs: lockMs > 0 ? Date.now() + lockMs : 0,
  });
  return lockMs > 0 ? Math.ceil(lockMs / 1000) : 0;
}

export function resetAuthAttempts(scope: string): void {
  authFailures.delete(scope);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function installRuntimeProtection(onDevToolsDetected: (detected: boolean) => void): () => void {
  const handleContextMenu = (e: MouseEvent) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  };

  const handleDragStart = (e: DragEvent) => {
    e.preventDefault();
  };

  const handleSelectStart = (e: Event) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  };

  const handleCopyCut = (e: ClipboardEvent) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    if (
      key === 'F12' ||
      (ctrlOrMeta &&
        e.shiftKey &&
        (key === 'I' || key === 'J' || key === 'C' || key === 'K' || key === 'E')) ||
      (ctrlOrMeta && e.altKey && (key === 'I' || key === 'J' || key === 'C' || key === 'U')) ||
      (ctrlOrMeta && (key === 'U' || key === 'S'))
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Detect side/bottom-docked DevTools on standalone desktop windows
  const checkDevTools = () => {
    const isDesktop =
      window.screen.width >= 1024 && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    if (!isDesktop) {
      onDevToolsDetected(false);
      return;
    }
    const widthDiff = window.outerWidth - window.innerWidth;
    const heightDiff = window.outerHeight - window.innerHeight;
    if (window.self === window.top && (widthDiff > 180 || heightDiff > 200)) {
      onDevToolsDetected(true);
    } else {
      onDevToolsDetected(false);
    }
  };

  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('dragstart', handleDragStart);
  document.addEventListener('selectstart', handleSelectStart);
  document.addEventListener('copy', handleCopyCut);
  document.addEventListener('cut', handleCopyCut);
  document.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('resize', checkDevTools);
  const intervalId = window.setInterval(checkDevTools, 1000);
  checkDevTools();

  return () => {
    document.removeEventListener('contextmenu', handleContextMenu);
    document.removeEventListener('dragstart', handleDragStart);
    document.removeEventListener('selectstart', handleSelectStart);
    document.removeEventListener('copy', handleCopyCut);
    document.removeEventListener('cut', handleCopyCut);
    document.removeEventListener('keydown', handleKeyDown, true);
    window.removeEventListener('resize', checkDevTools);
    window.clearInterval(intervalId);
  };
}
