(function () {
  'use strict';

  function isEditableTarget(target) {
    if (!target || typeof target.tagName !== 'string') return false;
    var tag = target.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return true;
    }
    return Boolean(target.isContentEditable);
  }

  // منع قائمة الزر الأيمن بالكامل
  document.addEventListener(
    'contextmenu',
    function (e) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    },
    true
  );

  // منع النسخ والقص والتحديد خارج حقول الإدخال لحماية محتوى الصفحة
  document.addEventListener(
    'selectstart',
    function (e) {
      if (isEditableTarget(e.target)) return true;
      e.preventDefault();
      return false;
    },
    true
  );

  document.addEventListener(
    'copy',
    function (e) {
      if (isEditableTarget(e.target)) return true;
      e.preventDefault();
      e.stopPropagation();
      return false;
    },
    true
  );

  document.addEventListener(
    'cut',
    function (e) {
      if (isEditableTarget(e.target)) return true;
      e.preventDefault();
      e.stopPropagation();
      return false;
    },
    true
  );

  // منع اختصارات أدوات المطور وعرض المصدر وحفظ الصفحة
  document.addEventListener(
    'keydown',
    function (e) {
      var key = (e.key || '').toUpperCase();
      var ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      if (
        ctrlOrMeta &&
        e.shiftKey &&
        (key === 'I' ||
          key === 'J' ||
          key === 'C' ||
          key === 'K' ||
          key === 'E' ||
          key === 'M' ||
          key === 'P' ||
          key === 'S')
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      if (e.metaKey && e.altKey && (key === 'I' || key === 'J' || key === 'C' || key === 'U' || key === 'K')) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      if (ctrlOrMeta && (key === 'U' || key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    },
    true
  );

  // منع السحب على العناصر غير الإدخالية
  document.addEventListener(
    'dragstart',
    function (e) {
      if (isEditableTarget(e.target)) return true;
      e.preventDefault();
      return false;
    },
    true
  );

  // ردع فتح أدوات الفحص (سواء مدمجة أو في نافذة مستقلة) على سطح المكتب فقط دون التأثير على الموبايل أو الإطارات المضمنة
  var overlayEl = null;

  function ensureShieldOverlay() {
    if (overlayEl) {
      return overlayEl;
    }
    overlayEl = document.createElement('div');
    overlayEl.id = 'inspect-shield-overlay';
    overlayEl.style.cssText =
      'position:fixed;inset:0;z-index:999999;background:#5E000B;color:#FFF9EF;display:none;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:inherit;';
    var box = document.createElement('div');
    box.style.cssText = 'max-width:440px;';
    var title = document.createElement('h2');
    title.style.cssText = 'margin:0 0 10px;color:#FFA800;font-size:1.35rem;';
    title.textContent = 'تم تقييد أدوات الفحص';
    var desc = document.createElement('p');
    desc.style.cssText = 'margin:0;font-size:0.98rem;line-height:1.7;';
    desc.textContent = 'يرجى إغلاق أدوات المطور للمتابعة في استخدام الصفحة.';
    box.appendChild(title);
    box.appendChild(desc);
    overlayEl.appendChild(box);
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function clearConsoleQuietly() {
    try {
      if (window.console && typeof window.console.clear === 'function') {
        window.console.clear();
      }
    } catch (e) {}
  }

  function detectDebuggerTiming() {
    try {
      var t0 = performance.now();
      (function () {}.constructor('debugger'))();
      return performance.now() - t0 > 95;
    } catch (e) {
      return false;
    }
  }

  function checkDevToolsShield() {
    if (window !== window.top) {
      return;
    }
    if (window.innerWidth < 768) {
      return;
    }
    var widthGap = window.outerWidth - window.innerWidth;
    var heightGap = window.outerHeight - window.innerHeight;
    var isDocked = widthGap > 200 || heightGap > 200;
    var isDebugged = !isDocked && import.meta.env && import.meta.env.PROD ? detectDebuggerTiming() : false;
    var active = isDocked || isDebugged;
    if (active) {
      clearConsoleQuietly();
    }
    var shield = ensureShieldOverlay();
    shield.style.display = active ? 'flex' : 'none';
  }

  if (import.meta.env && import.meta.env.PROD && window.console) {
    ['log', 'info', 'debug', 'warn', 'table', 'dir', 'trace'].forEach(function (fnName) {
      try {
        window.console[fnName] = function () {};
      } catch (e) {}
    });
  }

  // تجميد الواجهات البرمجية الداخلية على window لمنع العبث بها عبر الكونسول
  function lockGlobalProp(name, freezeContents) {
    try {
      if (!(name in window)) return;
      var val = window[name];
      if (freezeContents && val && typeof val === 'object') {
        Object.freeze(val);
      }
      Object.defineProperty(window, name, {
        value: val,
        writable: false,
        configurable: false,
        enumerable: false,
      });
    } catch (e) {}
  }

  window.__LOCK_APP_GLOBALS__ = function () {
    lockGlobalProp('GRANTS_FIREBASE', true);
    lockGlobalProp('GRANTS_ANALYTICS', true);
    lockGlobalProp('GRANTS_CONFIG_STORE', true);
    lockGlobalProp('REBUILD_CALCULATOR_UI', false);
    lockGlobalProp('APPLY_MAINTENANCE_STATE', false);
    try {
      delete window.__LOCK_APP_GLOBALS__;
    } catch (e) {
      window.__LOCK_APP_GLOBALS__ = undefined;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setInterval(checkDevToolsShield, 1200);
    });
  } else {
    setInterval(checkDevToolsShield, 1200);
  }
})();
