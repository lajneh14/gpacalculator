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

export function installRuntimeProtection(onDevToolsDetected: (detected: boolean) => void): () => void {
  const handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  const handleDragStart = (e: DragEvent) => {
    e.preventDefault();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    if (
      key === 'F12' ||
      (ctrlOrMeta && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) ||
      (ctrlOrMeta && (key === 'U' || key === 'S'))
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Detect side-docked DevTools on desktop screens only
  const checkDevTools = () => {
    const isDesktop = window.screen.width >= 1024 && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    if (!isDesktop) {
      onDevToolsDetected(false);
      return;
    }
    const widthDiff = window.outerWidth - window.innerWidth;
    const heightDiff = window.outerHeight - window.innerHeight;
    // Only trigger when window is not severely zoomed/iframe-nested with false positives:
    // In AI Studio iframe, window.outerWidth belongs to top browser while innerWidth is iframe width!
    // Check window.self === window.top so embedded preview iframes never false-trigger!
    if (window.self === window.top && (widthDiff > 200 || heightDiff > 220)) {
      onDevToolsDetected(true);
    } else {
      onDevToolsDetected(false);
    }
  };

  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('dragstart', handleDragStart);
  document.addEventListener('keydown', handleKeyDown, true);
  const intervalId = window.setInterval(checkDevTools, 1200);
  checkDevTools();

  return () => {
    document.removeEventListener('contextmenu', handleContextMenu);
    document.removeEventListener('dragstart', handleDragStart);
    document.removeEventListener('keydown', handleKeyDown, true);
    window.clearInterval(intervalId);
  };
}
