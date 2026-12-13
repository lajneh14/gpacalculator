(function () {
  'use strict';

  // مسار بوابة الإدارة الصعب وغير الظاهر في الصفحة العامة
  var PORTAL_HASH = '#' + ['/sys', 'ctrl', '9x4k7m2q', 'j0rd4n'].join('-');
  // مسار بوابة الطوارئ والمالك المخفية تماماً
  var ROOT_HASH = '#' + ['/root', 'vault', '8z3p6w9n', 'master'].join('-');

  var publicShell = document.getElementById('public-shell');
  var adminRoot = document.getElementById('admin-portal-root');

  var authReady = false;
  var bootstrapChecked = false;
  var isBootstrapped = false;
  var rootBootstrapChecked = false;
  var isRootBootstrapped = false;
  var isBootstrappingNow = false;
  var isFrozenStaffNotice = false;
  var staffNoticeReason = '';
  var currentMustChangePassword = false;
  var stopSessionWatch = null;
  var currentUser = null;
  var currentRole = null; // 'admin' | 'super_admin' | 'root_admin' | null
  var currentUsername = '';
  var activeTab = 'analytics';
  var selectedInstIndex = 0;
  var analyticsRange = { preset: 'all', fromDate: '', toDate: '' };

  var AUTH_LOGGED_KEY = 'gc_admin_auth_logged_v1';
  var previewBar = document.getElementById('draft-preview-bar');
  var previewBackupLiveConfig = null;
  var previewDeviceMode = 'desktop';

  function clearStaffTelemetrySession() {
    try {
      sessionStorage.removeItem(AUTH_LOGGED_KEY);
    } catch (e) {}
  }

  function detachSessionWatch() {
    if (typeof stopSessionWatch === 'function') {
      try {
        stopSessionWatch();
      } catch (e) {}
      stopSessionWatch = null;
    }
  }

  function getStaffReasonMessage(reason) {
    if (reason === 'password_wiped') {
      return 'تم إيقاف الجلسة وشطب صلاحية كلمة المرور لهذا الحساب من قِبل المالك. لا يمكن الدخول بكلمة المرور القديمة إلا بعد إعادة التفعيل.';
    }
    if (reason === 'session_revoked') {
      return 'تم إيقاف جميع الجلسات النشطة من قِبل المالك. يرجى إعادة التحقق من الموقع وتسجيل الدخول من جديد.';
    }
    if (reason === 'frozen') {
      return 'تم تجميد صلاحيات لوحة الإدارة مؤقتاً من قِبل المالك.';
    }
    if (reason === 'revoked') {
      return 'تم إيقاف صلاحية هذا الحساب من لوحة الإدارة.';
    }
    return '';
  }

  function attachSessionWatch(uid) {
    detachSessionWatch();
    if (!uid || !window.GRANTS_FIREBASE || typeof window.GRANTS_FIREBASE.subscribeStaffSessionWatch !== 'function') {
      return;
    }
    stopSessionWatch = window.GRANTS_FIREBASE.subscribeStaffSessionWatch(uid, function (reason) {
      detachSessionWatch();
      clearStaffTelemetrySession();
      staffNoticeReason = reason || 'session_revoked';
      isFrozenStaffNotice = reason === 'frozen';
      currentRole = null;
      currentMustChangePassword = false;
      window.GRANTS_FIREBASE.logOut().catch(function () {});
      if (isPortalRoute()) {
        renderPortalView();
      }
    });
  }

  window.APPLY_MAINTENANCE_STATE = function (emergencyState) {
    var banner = document.getElementById('maintenance-banner');
    var bannerText = document.getElementById('maintenance-banner-text');
    var calcWrap = document.getElementById('calculator-layout-wrap');
    var eligWrap = document.getElementById('eligibility-section-wrap');
    var contactWrap = document.getElementById('contact-section');
    var socialWrap = document.getElementById('social-links-section');
    if (!banner || !calcWrap || !eligWrap) return;

    if (emergencyState && emergencyState.siteMaintenanceMode) {
      if (bannerText) {
        bannerText.textContent =
          emergencyState.maintenanceMessage ||
          'الموقع قيد الصيانة الطارئة حالياً، يرجى العودة لاحقاً.';
      }
      banner.classList.remove('is-hidden');
      calcWrap.classList.add('is-hidden');
      eligWrap.classList.add('is-hidden');
      if (contactWrap) contactWrap.classList.add('is-hidden');
      if (socialWrap) socialWrap.classList.add('is-hidden');
    } else {
      banner.classList.add('is-hidden');
      if (typeof window.REBUILD_CALCULATOR_UI === 'function') {
        window.REBUILD_CALCULATOR_UI();
      } else {
        calcWrap.classList.remove('is-hidden');
        eligWrap.classList.remove('is-hidden');
      }
    }
  };

  function collectDeviceDetails() {
    var ua = navigator.userAgent || '';
    var w = window.innerWidth || 0;
    var deviceCategory = 'desktop';
    if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (w >= 600 && w <= 1024 && /Android/i.test(ua))) {
      deviceCategory = 'tablet';
    } else if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || w < 640) {
      deviceCategory = 'mobile';
    }

    var osLabel = 'كمبيوتر';
    if (/iPhone/i.test(ua)) osLabel = 'هاتف آيفون (iOS)';
    else if (/iPad/i.test(ua)) osLabel = 'جهاز آيباد (iPadOS)';
    else if (/Android/i.test(ua)) osLabel = deviceCategory === 'tablet' ? 'جهاز لوحي أندرويد' : 'هاتف أندرويد';
    else if (/Windows/i.test(ua)) osLabel = 'كمبيوتر ويندوز';
    else if (/Macintosh|Mac OS/i.test(ua)) osLabel = 'كمبيوتر ماك';
    else if (/Linux/i.test(ua)) osLabel = 'جهاز لينكس';

    var browserName = 'متصفح غير محدد';
    if (/Edg\//i.test(ua)) browserName = 'Microsoft Edge';
    else if (/SamsungBrowser/i.test(ua)) browserName = 'Samsung Internet';
    else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browserName = 'Opera';
    else if (/Firefox/i.test(ua)) browserName = 'Firefox';
    else if (/Chrome/i.test(ua) && !/Edg/i.test(ua)) browserName = 'Chrome';
    else if (/Safari/i.test(ua)) browserName = 'Safari';

    var sw = window.screen && window.screen.width ? window.screen.width : 0;
    var sh = window.screen && window.screen.height ? window.screen.height : 0;
    var tz = '';
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (e) {}

    return {
      deviceCategory: deviceCategory,
      deviceLabel: osLabel,
      browserName: browserName,
      screenResolution: (sw && sh ? sw + '×' + sh : '') + ' (' + w + 'px)',
      timezone: tz || 'غير محدد',
    };
  }

  function maybeLogAuthenticatedEntry(user, profile) {
    if (!user || !profile || profile.role === 'root_admin') return;
    if (!window.GRANTS_FIREBASE || typeof window.GRANTS_FIREBASE.recordAdminAccessLog !== 'function') return;
    try {
      var loggedKey = sessionStorage.getItem(AUTH_LOGGED_KEY);
      if (loggedKey === user.uid) return;
      sessionStorage.setItem(AUTH_LOGGED_KEY, user.uid);
    } catch (e) {}

    var devInfo = collectDeviceDetails();
    window.GRANTS_FIREBASE.recordAdminAccessLog(
      Object.assign({}, devInfo, {
        actorUsername: profile.username,
        actorRole: profile.role,
      })
    ).catch(function () {});
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (typeof text === 'string') {
      node.textContent = text;
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function isRootPortalRoute() {
    return window.location.hash === ROOT_HASH;
  }

  function isPortalRoute() {
    return window.location.hash === PORTAL_HASH || window.location.hash === ROOT_HASH;
  }

  function exitToPublicCalculator() {
    exitDraftPreviewMode(false);
    window.location.hash = '';
    if (typeof window.REBUILD_CALCULATOR_UI === 'function') {
      window.REBUILD_CALCULATOR_UI();
    }
    syncPortalVisibility();
  }

  function formatNumber(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '0';
    return String(Math.round((n + Number.EPSILON) * 100) / 100);
  }

  function formatTimestamp(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleString('ar-JO', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return iso;
    }
  }

  function sortedEntries(mapObj, limit) {
    var arr = Object.keys(mapObj || {}).map(function (k) {
      return { label: k, count: mapObj[k] };
    });
    arr.sort(function (a, b) {
      return b.count - a.count;
    });
    return typeof limit === 'number' ? arr.slice(0, limit) : arr;
  }

  function showInlineStatus(boxEl, message, isError) {
    boxEl.textContent = message;
    boxEl.className = isError ? 'admin-status is-error' : 'admin-status is-success';
  }

  function makeFieldGroup(labelText, inputEl, hintText) {
    var wrap = el('div', 'editor-field');
    var lbl = el('label', 'editor-label', labelText);
    wrap.appendChild(lbl);
    wrap.appendChild(inputEl);
    if (hintText) {
      wrap.appendChild(el('p', 'field-hint', hintText));
    }
    return wrap;
  }

  function createEyeIcon(isVisible) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    var p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z');
    svg.appendChild(p1);

    var c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', '12');
    c.setAttribute('cy', '12');
    c.setAttribute('r', '3');
    svg.appendChild(c);

    if (isVisible) {
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', '2');
      line.setAttribute('y1', '2');
      line.setAttribute('x2', '22');
      line.setAttribute('y2', '22');
      svg.appendChild(line);
    }
    return svg;
  }

  function makePasswordField(placeholder, autocompleteAttr) {
    var wrap = el('div', 'password-input-wrap');
    var input = el('input', 'field-control');
    input.type = 'text';
    input.dir = 'ltr';
    input.autocomplete = autocompleteAttr || 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'none');
    input.placeholder = placeholder || 'أدخل كلمة المرور';

    var isShown = true;
    var toggleBtn = el('button', 'password-toggle-btn');
    toggleBtn.type = 'button';

    function refreshToggleVisual() {
      clearNode(toggleBtn);
      toggleBtn.appendChild(createEyeIcon(isShown));
      toggleBtn.appendChild(document.createTextNode(isShown ? 'إخفاء' : 'إظهار'));
      toggleBtn.setAttribute('aria-label', isShown ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
    }

    refreshToggleVisual();
    toggleBtn.addEventListener('click', function () {
      isShown = !isShown;
      input.type = isShown ? 'text' : 'password';
      refreshToggleVisual();
    });

    wrap.appendChild(input);
    wrap.appendChild(toggleBtn);
    return { wrap: wrap, input: input };
  }

  function cloneCurrentData() {
    return JSON.parse(JSON.stringify(window.GRANTS_CALCULATOR_DATA));
  }

  function countAllDistricts(regions) {
    var total = 0;
    (regions || []).forEach(function (r) {
      (r.governorates || []).forEach(function (g) {
        total += (g.districts || []).length;
      });
    });
    return total;
  }

  function describeConfigChanges(prev, next, sectionLabel) {
    var changes = [];
    if (!prev || !next) {
      return 'تعديل في ' + sectionLabel;
    }

    var metaLabels = {
      siteTitle: 'عنوان الموقع',
      siteSubtitle: 'العنوان الفرعي',
      disclaimerTitle: 'عنوان التنويه العلوي',
      disclaimerText: 'نص التنويه العلوي',
      schoolDistrictNote: 'ملاحظة لواء المدرسة',
      foreignDistrictNote: 'ملاحظة اللواء للشهادة غير الأردنية',
      foreignGpaEquivalencyNote: 'ملاحظة معادلة الشهادة الأجنبية',
      multiBranchGeneralNote: 'تنويه تعدد الفروع العام',
      multiBranchSelectedNote: 'تنويه تعدد الفروع عند الاختيار',
      footerLine: 'سطر الحقوق',
    };

    Object.keys(metaLabels).forEach(function (k) {
      var a = prev.meta && prev.meta[k] ? prev.meta[k] : '';
      var b = next.meta && next.meta[k] ? next.meta[k] : '';
      if (a !== b) {
        changes.push('تعديل ' + metaLabels[k]);
      }
    });

    if ((prev.foreignIncompleteMessage || '') !== (next.foreignIncompleteMessage || '')) {
      changes.push('تعديل رسالة الشهادة غير الأردنية');
    }
    if (prev.foreignGeoPoints !== next.foreignGeoPoints) {
      changes.push('تعديل نقاط الموقع للشهادة غير الأردنية');
    }

    if (prev.scoring && next.scoring) {
      if (prev.scoring.baseMaxTotal !== next.scoring.baseMaxTotal) {
        changes.push(
          'السقف الأساسي (' + prev.scoring.baseMaxTotal + ' ← ' + next.scoring.baseMaxTotal + ')'
        );
      }
      if (prev.scoring.withHumanitarianMaxTotal !== next.scoring.withHumanitarianMaxTotal) {
        changes.push(
          'السقف مع الحالة الإنسانية (' +
            prev.scoring.withHumanitarianMaxTotal +
            ' ← ' +
            next.scoring.withHumanitarianMaxTotal +
            ')'
        );
      }
      if (prev.scoring.aid.pointsIfBeneficiary !== next.scoring.aid.pointsIfBeneficiary) {
        changes.push('نقاط المعونة الوطنية (' + next.scoring.aid.pointsIfBeneficiary + ')');
      }
      if (
        prev.scoring.siblings.pointsPerSibling !== next.scoring.siblings.pointsPerSibling ||
        prev.scoring.siblings.maxCounted !== next.scoring.siblings.maxCounted
      ) {
        changes.push('قواعد نقاط الإخوة');
      }
      if ((prev.scoring.siblings.noteText || '') !== (next.scoring.siblings.noteText || '')) {
        changes.push('ملاحظة الإخوة');
      }
      if ((prev.scoring.humanitarian.noteText || '') !== (next.scoring.humanitarian.noteText || '')) {
        changes.push('ملاحظة الحالات الإنسانية');
      }

      var geoChanged = Object.keys(prev.scoring.geographic.rules || {}).some(function (gk) {
        return (
          prev.scoring.geographic.rules[gk].points !== next.scoring.geographic.rules[gk].points
        );
      });
      if (geoChanged) {
        changes.push('نقاط الموقع الجغرافي');
      }

      var formulasChanged = Object.keys(prev.scoring.academic.formulas || {}).some(function (fk) {
        return (
          JSON.stringify(prev.scoring.academic.formulas[fk]) !==
          JSON.stringify(next.scoring.academic.formulas[fk])
        );
      });
      if (formulasChanged) {
        changes.push('معادلات التحصيل الأكاديمي');
      }

      if (
        JSON.stringify(prev.scoring.humanitarian.cases) !==
        JSON.stringify(next.scoring.humanitarian.cases)
      ) {
        changes.push('قائمة الحالات الإنسانية');
      }
    }

    if (JSON.stringify(prev.institutions) !== JSON.stringify(next.institutions)) {
      var prevInstMap = {};
      (prev.institutions || []).forEach(function (inst) {
        prevInstMap[inst.id] = inst;
      });
      var nextInstMap = {};
      (next.institutions || []).forEach(function (inst) {
        nextInstMap[inst.id] = inst;
      });
      var addedInst = (next.institutions || [])
        .filter(function (i) {
          return !prevInstMap[i.id];
        })
        .map(function (i) {
          return i.name;
        });
      var removedInst = (prev.institutions || [])
        .filter(function (i) {
          return !nextInstMap[i.id];
        })
        .map(function (i) {
          return i.name;
        });
      var modifiedInst = (next.institutions || [])
        .filter(function (i) {
          return prevInstMap[i.id] && JSON.stringify(prevInstMap[i.id]) !== JSON.stringify(i);
        })
        .map(function (i) {
          return i.name;
        });
      if (addedInst.length) changes.push('إضافة مؤسسة: ' + addedInst.join('، '));
      if (removedInst.length) changes.push('حذف مؤسسة: ' + removedInst.join('، '));
      if (modifiedInst.length) changes.push('تعديل مؤسسة/فروع: ' + modifiedInst.join('، '));
    }

    if (JSON.stringify(prev.eligibilityConditions) !== JSON.stringify(next.eligibilityConditions)) {
      changes.push(
        'تعديل شروط الأهلية (العدد: ' +
          (prev.eligibilityConditions || []).length +
          ' ← ' +
          (next.eligibilityConditions || []).length +
          ')'
      );
    }

    if (JSON.stringify(prev.regions) !== JSON.stringify(next.regions)) {
      changes.push(
        'تعديل الألوية (الإجمالي: ' +
          countAllDistricts(prev.regions) +
          ' ← ' +
          countAllDistricts(next.regions) +
          ')'
      );
    }

    if (!changes.length) {
      return 'حفظ بيانات في قسم: ' + sectionLabel;
    }
    return changes.join(' · ').slice(0, 580);
  }

  function logAdminAction(actionType, section, summary) {
    if (!window.GRANTS_FIREBASE) return;
    if (currentRole === 'root_admin') {
      if (typeof window.GRANTS_FIREBASE.recordRootAuditLog === 'function') {
        window.GRANTS_FIREBASE.recordRootAuditLog({
          section: section,
          summary: summary,
        }).catch(function () {});
      }
      return;
    }
    if (typeof window.GRANTS_FIREBASE.recordAdminAuditLog === 'function') {
      window.GRANTS_FIREBASE.recordAdminAuditLog({
        actionType: actionType,
        section: section,
        summary: summary,
      }).catch(function () {});
    }
  }

  function renderBarListCard(title, rows, totalBase) {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', title));

    if (!rows.length) {
      card.appendChild(el('p', 'field-hint', 'لا توجد بيانات مسجلة بعد.'));
      return card;
    }

    var list = el('div', 'bar-list');
    var maxVal = Math.max.apply(
      null,
      rows
        .map(function (r) {
          return r.count;
        })
        .concat([1])
    );

    rows.forEach(function (row) {
      var item = el('div', 'bar-row');
      var top = el('div', 'bar-row-top');
      top.appendChild(el('span', 'bar-label', row.label));
      var pct = totalBase > 0 ? Math.round((row.count / totalBase) * 100) : 0;
      top.appendChild(
        el('span', 'bar-value tabular-nums', row.count + (totalBase > 0 ? ' (' + pct + '%)' : ''))
      );
      item.appendChild(top);

      var track = el('div', 'bar-track');
      var fill = el('div', 'bar-fill');
      fill.style.width = Math.round((row.count / maxVal) * 100) + '%';
      track.appendChild(fill);
      item.appendChild(track);
      list.appendChild(item);
    });

    card.appendChild(list);
    return card;
  }

  function renderAnalyticsContent(targetContainer, stats, isSuperAdmin) {
    clearNode(targetContainer);

    var statusNotice = el('div', 'admin-status is-hidden');

    var toolbar = el('div', 'admin-toolbar');
    var refreshBtn = el('button', 'btn btn-secondary', 'تحديث التحليلات');
    refreshBtn.type = 'button';
    refreshBtn.addEventListener('click', renderPortalView);
    toolbar.appendChild(refreshBtn);

    if (isSuperAdmin) {
      var exportStatsBtn = el('button', 'btn btn-secondary', 'تصدير التحليلات (JSON)');
      exportStatsBtn.type = 'button';
      exportStatsBtn.addEventListener('click', function () {
        var blob = new Blob([JSON.stringify(stats, null, 2)], {
          type: 'application/json;charset=utf-8',
        });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'grants-analytics.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 500);
      });
      toolbar.appendChild(exportStatsBtn);

      if (
        currentRole === 'root_admin' &&
        window.GRANTS_FIREBASE &&
        typeof window.GRANTS_FIREBASE.saveManualAnalyticsSnapshot === 'function'
      ) {
        var saveSnapNowBtn = el('button', 'btn btn-gold', 'حفظ نسخة احتياطية للتحليلات الآن');
        saveSnapNowBtn.type = 'button';
        saveSnapNowBtn.addEventListener('click', function () {
          saveSnapNowBtn.disabled = true;
          window.GRANTS_FIREBASE.saveManualAnalyticsSnapshot(
            'نسخة احتياطية يدوية للتحليلات (' + (stats.periodLabel || 'منذ الإطلاق') + ')',
            true
          )
            .then(function () {
              saveSnapNowBtn.disabled = false;
              showInlineStatus(
                statusNotice,
                'تم حفظ نسخة احتياطية للتحليلات بتفاصيلها وفترتها في تبويب السجلات والنسخ.',
                false
              );
            })
            .catch(function (err) {
              saveSnapNowBtn.disabled = false;
              showInlineStatus(
                statusNotice,
                'تعذر حفظ النسخة: ' + formatFriendlySaveError(err),
                true
              );
            });
        });
        toolbar.appendChild(saveSnapNowBtn);
      }

      var resetConfirmPending = false;
      var resetStatsBtn = el('button', 'btn btn-danger', 'مسح دفعة من سجل التحليلات');
      resetStatsBtn.type = 'button';
      resetStatsBtn.addEventListener('click', function () {
        if (!resetConfirmPending) {
          resetConfirmPending = true;
          resetStatsBtn.textContent = 'اضغط مرة أخرى لتأكيد الحذف (مع حفظ نسخة للمالك)';
          return;
        }
        resetStatsBtn.disabled = true;
        window.GRANTS_FIREBASE.clearRemoteAnalyticsBatch(currentRole === 'root_admin')
          .then(function (res) {
            var deletedCount =
              typeof res === 'number' ? res : res && typeof res.deletedCount === 'number' ? res.deletedCount : 0;
            logAdminAction(
              'analytics_clear',
              'التحليلات العامة',
              'مسح دفعة من سجل التحليلات (' + deletedCount + ' سجل) مع أرشفة نسخة احتياطية تلقائية'
            );
            renderPortalView();
          })
          .catch(function (err) {
            resetStatsBtn.disabled = false;
            resetConfirmPending = false;
            resetStatsBtn.textContent = 'مسح دفعة من سجل التحليلات';
            showInlineStatus(
              statusNotice,
              'تعذر المسح: ' + formatFriendlySaveError(err),
              true
            );
          });
      });
      toolbar.appendChild(resetStatsBtn);
    }
    targetContainer.appendChild(toolbar);
    targetContainer.appendChild(statusNotice);

    // شريط تصفية فترة التحليلات
    var filterCard = el('div', 'admin-card analytics-filter-card');
    var filterRow = el('div', 'analytics-filter-bar');
    var presets = [
      { id: 'all', label: 'منذ الإطلاق' },
      { id: 'week', label: 'آخر أسبوع' },
      { id: 'month', label: 'آخر شهر' },
      { id: 'custom', label: 'من تاريخ إلى تاريخ' },
    ];
    presets.forEach(function (p) {
      var btn = el(
        'button',
        analyticsRange.preset === p.id ? 'admin-tab is-active' : 'admin-tab',
        p.label
      );
      btn.type = 'button';
      btn.addEventListener('click', function () {
        analyticsRange.preset = p.id;
        if (p.id !== 'custom') {
          renderPortalView();
        } else {
          renderAnalyticsContent(targetContainer, stats, isSuperAdmin);
        }
      });
      filterRow.appendChild(btn);
    });
    filterCard.appendChild(filterRow);

    if (analyticsRange.preset === 'custom') {
      var dateRow = el('div', 'analytics-date-inputs');
      var fromIn = el('input', 'field-control tabular-nums');
      fromIn.type = 'date';
      fromIn.value = analyticsRange.fromDate || '';
      var toIn = el('input', 'field-control tabular-nums');
      toIn.type = 'date';
      toIn.value = analyticsRange.toDate || '';

      var applyRangeBtn = el('button', 'btn btn-primary btn-compact', 'عرض إحصائيات الفترة');
      applyRangeBtn.type = 'button';
      applyRangeBtn.addEventListener('click', function () {
        analyticsRange.fromDate = fromIn.value;
        analyticsRange.toDate = toIn.value;
        if (analyticsRange.fromDate && analyticsRange.toDate && analyticsRange.fromDate > analyticsRange.toDate) {
          showInlineStatus(statusNotice, 'تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية.', true);
          return;
        }
        renderPortalView();
      });

      dateRow.appendChild(makeFieldGroup('من تاريخ', fromIn));
      dateRow.appendChild(makeFieldGroup('إلى تاريخ', toIn));
      dateRow.appendChild(applyRangeBtn);
      filterCard.appendChild(dateRow);
    }

    var periodText = 'الفترة المعروضة: ' + (stats.periodLabel || 'منذ الإطلاق');
    if (stats.periodStartIso && stats.periodEndIso && (stats.totalVisits > 0 || stats.successfulCalculations > 0)) {
      periodText +=
        ' (' + formatTimestamp(stats.periodStartIso) + ' ← ' + formatTimestamp(stats.periodEndIso) + ')';
    }
    filterCard.appendChild(el('p', 'field-hint tabular-nums', periodText));
    targetContainer.appendChild(filterCard);

    var kpiGrid = el('div', 'admin-kpi-grid');
    var avgScore =
      stats.scoreStats.count > 0
        ? formatNumber(stats.scoreStats.sum / stats.scoreStats.count)
        : '0';

    var kpis = [
      {
        label: 'إجمالي الزيارات',
        value: String(stats.totalVisits),
        sub: 'زوار فريدون (آخر العينة): ' + stats.uniqueVisitorsCount,
      },
      {
        label: 'الضغط على «احسب النقاط»',
        value: String(stats.totalCalculateClicks),
        sub:
          'ناجحة: ' +
          stats.successfulCalculations +
          ' · أخطاء إدخال: ' +
          stats.failedCalculations,
      },
      {
        label: 'متوسط النقاط التقديري',
        value: avgScore,
        sub:
          stats.scoreStats.count > 0
            ? 'أدنى: ' +
              formatNumber(stats.scoreStats.min) +
              ' · أعلى: ' +
              formatNumber(stats.scoreStats.max)
            : 'لا توجد عمليات مكتملة بعد',
      },
      {
        label: 'التفاعل مع الأدوات',
        value: String(stats.actions.print + stats.actions.download),
        sub:
          'طباعة: ' +
          stats.actions.print +
          ' · تنزيل: ' +
          stats.actions.download +
          ' · شروط الأهلية: ' +
          stats.actions.eligibility,
      },
    ];

    kpis.forEach(function (kpi) {
      var card = el('div', 'admin-kpi-card');
      card.appendChild(el('div', 'kpi-label', kpi.label));
      card.appendChild(el('div', 'kpi-value tabular-nums', kpi.value));
      card.appendChild(el('div', 'kpi-sub tabular-nums', kpi.sub));
      kpiGrid.appendChild(card);
    });
    targetContainer.appendChild(kpiGrid);

    var chartsGrid = el('div', 'admin-charts-grid');
    var totalCalc = stats.successfulCalculations;

    chartsGrid.appendChild(
      renderBarListCard(
        'الأجهزة المستخدمة (الزيارات الحديثة)',
        [
          { label: 'هاتف محمول', count: stats.devices.mobile },
          { label: 'كمبيوتر / تابلت', count: stats.devices.desktop },
        ],
        stats.devices.mobile + stats.devices.desktop
      )
    );

    chartsGrid.appendChild(
      renderBarListCard(
        'نوع شهادة الثانوية العامة',
        [
          { label: 'أردنية', count: stats.byCertificate.jordanian },
          { label: 'غير أردنية', count: stats.byCertificate.non_jordanian },
        ],
        totalCalc
      )
    );

    chartsGrid.appendChild(
      renderBarListCard(
        'نوع المؤسسة وحالة الطالب',
        [
          { label: 'جامعة حكومية', count: stats.byInstitutionType.university },
          { label: 'كلية حكومية', count: stats.byInstitutionType.college },
          { label: 'طالب مستجد', count: stats.byStudentStatus.freshman },
          { label: 'طالب غير مستجد', count: stats.byStudentStatus.continuing },
        ],
        totalCalc
      )
    );

    chartsGrid.appendChild(
      renderBarListCard(
        'المعونة الوطنية والإخوة',
        [
          { label: 'مستفيد من المعونة/الدعم التكميلي', count: stats.byAid.yes },
          { label: 'غير مستفيد', count: stats.byAid.no },
          { label: 'أخ واحد', count: stats.bySiblings['1'] || 0 },
          {
            label: 'أخوان فأكثر',
            count: (stats.bySiblings['2'] || 0) + (stats.bySiblings['3plus'] || 0),
          },
        ],
        totalCalc
      )
    );

    chartsGrid.appendChild(
      renderBarListCard(
        'توزيع فئات النقاط',
        [
          { label: 'أقل من 400', count: stats.scoreStats.buckets.under400 },
          { label: '400 إلى 599', count: stats.scoreStats.buckets.from400to599 },
          { label: '600 إلى 799', count: stats.scoreStats.buckets.from600to799 },
          { label: '800 إلى 1000', count: stats.scoreStats.buckets.from800to1000 },
          { label: 'فوق 1000 (حالة إنسانية)', count: stats.scoreStats.buckets.above1000 },
        ],
        stats.scoreStats.count
      )
    );

    chartsGrid.appendChild(
      renderBarListCard('أكثر المؤسسات اختياراً', sortedEntries(stats.byInstitution, 8), totalCalc)
    );

    chartsGrid.appendChild(
      renderBarListCard('توزيع المحافظات', sortedEntries(stats.byGovernorate, 8), totalCalc)
    );

    chartsGrid.appendChild(
      renderBarListCard('الحالات الإنسانية', sortedEntries(stats.byHumanitarian, 6), totalCalc)
    );

    targetContainer.appendChild(chartsGrid);

    var logCard = el('div', 'admin-card');
    logCard.appendChild(el('h3', 'admin-card-title', 'أحدث العمليات الحسابية'));

    if (!stats.recentLogs.length) {
      logCard.appendChild(el('p', 'field-hint', 'لم يتم تنفيذ أي عملية حسابية حتى الآن.'));
    } else {
      var tableWrap = el('div', 'admin-table-wrap');
      var table = el('table', 'admin-table');
      var thead = el('thead');
      var headRow = el('tr');
      ['الوقت', 'الشهادة / اللواء', 'المؤسسة', 'الحالة', 'المعدل', 'النقاط'].forEach(function (h) {
        headRow.appendChild(el('th', '', h));
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      var tbody = el('tbody');
      stats.recentLogs.slice(0, 20).forEach(function (entry) {
        var tr = el('tr');
        tr.appendChild(el('td', 'tabular-nums', formatTimestamp(entry.timestamp)));
        tr.appendChild(el('td', '', entry.district));
        tr.appendChild(el('td', '', entry.institutionName));
        tr.appendChild(el('td', '', entry.studentStatus === 'freshman' ? 'مستجد' : 'غير مستجد'));
        tr.appendChild(el('td', 'tabular-nums', formatNumber(entry.gpa)));
        tr.appendChild(
          el(
            'td',
            'tabular-nums',
            entry.isGeoMissing
              ? formatNumber(entry.total) + ' (غير مكتمل)'
              : formatNumber(entry.total)
          )
        );
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      logCard.appendChild(tableWrap);
    }

    targetContainer.appendChild(logCard);
  }

  function formatFriendlySaveError(err) {
    var msg = err && err.message ? String(err.message) : '';
    try {
      var parsed = JSON.parse(msg);
      if (parsed && parsed.error) {
        if (parsed.error.indexOf('PERMISSION_DENIED') !== -1) {
          return 'ليس لديك صلاحية لهذا الإجراء أو يرجى إعادة تسجيل الدخول من جديد.';
        }
        return 'تعذر إتمام العملية على قاعدة البيانات، يرجى التحقق من البيانات والصلاحيات.';
      }
    } catch (e) {}
    if (msg.indexOf('PERMISSION_DENIED') !== -1) {
      return 'تم رفض العملية من قاعدة البيانات؛ يرجى تحديث الصفحة أو إعادة تسجيل الدخول.';
    }
    return msg || 'حدث خطأ غير متوقع.';
  }

  function buildAnalyticsSection(isSuperAdmin) {
    var container = el('div', 'admin-section');
    var loadingCard = el('div', 'admin-card');
    loadingCard.appendChild(el('p', 'field-hint', 'جارٍ تحميل الإحصائيات من قاعدة البيانات...'));
    container.appendChild(loadingCard);

    window.GRANTS_FIREBASE.fetchAdminAnalytics(analyticsRange)
      .then(function (stats) {
        renderAnalyticsContent(container, stats, isSuperAdmin);
      })
      .catch(function (err) {
        clearNode(container);
        var errCard = el('div', 'admin-card');
        errCard.appendChild(
          el('p', 'field-error', 'تعذر تحميل التحليلات: ' + formatFriendlySaveError(err))
        );
        container.appendChild(errCard);
      });

    return container;
  }

  function exitDraftPreviewMode(shouldRebuild) {
    window.__IS_DRAFT_PREVIEW__ = false;
    previewDeviceMode = 'desktop';
    if (publicShell) {
      publicShell.classList.remove('is-phone-preview');
    }
    if (previewBar) {
      clearNode(previewBar);
      previewBar.classList.add('is-hidden');
    }
    if (
      previewBackupLiveConfig &&
      window.GRANTS_CONFIG_STORE &&
      typeof window.GRANTS_CONFIG_STORE.applyPreviewObject === 'function'
    ) {
      window.GRANTS_CONFIG_STORE.applyPreviewObject(previewBackupLiveConfig);
    }
    previewBackupLiveConfig = null;
    if (shouldRebuild && typeof window.REBUILD_CALCULATOR_UI === 'function') {
      window.REBUILD_CALCULATOR_UI();
    }
  }

  function enterDraftPreviewMode(draftConfig, opts) {
    opts = opts || {};
    if (!previewBackupLiveConfig) {
      previewBackupLiveConfig = cloneCurrentData();
    }
    window.__IS_DRAFT_PREVIEW__ = true;
    previewDeviceMode = opts.initialDevice === 'phone' ? 'phone' : 'desktop';

    if (
      window.GRANTS_CONFIG_STORE &&
      typeof window.GRANTS_CONFIG_STORE.applyPreviewObject === 'function'
    ) {
      window.GRANTS_CONFIG_STORE.applyPreviewObject(draftConfig || previewBackupLiveConfig);
    }

    if (adminRoot) adminRoot.classList.add('is-hidden');
    if (publicShell) {
      publicShell.classList.remove('is-hidden');
      publicShell.classList.toggle('is-phone-preview', previewDeviceMode === 'phone');
    }

    if (typeof window.REBUILD_CALCULATOR_UI === 'function') {
      window.REBUILD_CALCULATOR_UI();
    }

    if (previewBar) {
      clearNode(previewBar);
      previewBar.classList.remove('is-hidden');

      var inner = el('div', 'draft-preview-bar-inner');
      var info = el('div', 'draft-preview-status');
      info.appendChild(
        el(
          'span',
          'draft-preview-badge',
          opts.hasPendingEdits ? 'عرض تجريبي قبل النشر' : 'معاينة شكل الموقع'
        )
      );
      info.appendChild(
        el(
          'span',
          'draft-preview-text',
          opts.hasPendingEdits
            ? 'هذه معاينة خاصة لـ (' +
                (opts.sectionName || 'التعديلات') +
                ') ولم يتم تعميمها على الطلبة بعد.'
            : 'تجربة العرض العام بمقاس الحاسوب أو الهاتف دون تسجيل إحصائيات.'
        )
      );

      var actions = el('div', 'draft-preview-actions');
      var desktopBtn = el(
        'button',
        previewDeviceMode === 'desktop'
          ? 'btn btn-secondary btn-compact is-active'
          : 'btn btn-secondary btn-compact',
        'حاسوب'
      );
      desktopBtn.type = 'button';

      var phoneBtn = el(
        'button',
        previewDeviceMode === 'phone'
          ? 'btn btn-secondary btn-compact is-active'
          : 'btn btn-secondary btn-compact',
        'هاتف (390px)'
      );
      phoneBtn.type = 'button';

      function syncViewportModeButtons() {
        if (publicShell) {
          publicShell.classList.toggle('is-phone-preview', previewDeviceMode === 'phone');
        }
        desktopBtn.className =
          previewDeviceMode === 'desktop'
            ? 'btn btn-secondary btn-compact is-active'
            : 'btn btn-secondary btn-compact';
        phoneBtn.className =
          previewDeviceMode === 'phone'
            ? 'btn btn-secondary btn-compact is-active'
            : 'btn btn-secondary btn-compact';
      }

      desktopBtn.addEventListener('click', function () {
        previewDeviceMode = 'desktop';
        syncViewportModeButtons();
      });
      phoneBtn.addEventListener('click', function () {
        previewDeviceMode = 'phone';
        syncViewportModeButtons();
      });

      actions.appendChild(desktopBtn);
      actions.appendChild(phoneBtn);

      if (typeof opts.onPublish === 'function') {
        var publishNowBtn = el('button', 'btn btn-gold btn-compact', 'اعتماد ونشر التعديلات الآن');
        publishNowBtn.type = 'button';
        publishNowBtn.addEventListener('click', function () {
          publishNowBtn.disabled = true;
          publishNowBtn.textContent = 'جارٍ الحفظ والنشر...';
          Promise.resolve(opts.onPublish())
            .then(function () {
              previewBackupLiveConfig = null;
              exitDraftPreviewMode(false);
              if (publicShell) publicShell.classList.add('is-hidden');
              if (adminRoot) adminRoot.classList.remove('is-hidden');
              renderPortalView();
            })
            .catch(function (err) {
              publishNowBtn.disabled = false;
              publishNowBtn.textContent = 'تعذر النشر — أعد المحاولة';
              if (opts.statusBox) {
                showInlineStatus(opts.statusBox, 'تعذر النشر: ' + formatFriendlySaveError(err), true);
              }
            });
        });
        actions.appendChild(publishNowBtn);
      }

      var backPortalBtn = el('button', 'btn btn-secondary btn-compact', 'رجوع للوحة الإدارة');
      backPortalBtn.type = 'button';
      backPortalBtn.addEventListener('click', function () {
        exitDraftPreviewMode(true);
        if (publicShell) publicShell.classList.add('is-hidden');
        if (adminRoot) adminRoot.classList.remove('is-hidden');
        renderPortalView();
      });
      actions.appendChild(backPortalBtn);

      inner.appendChild(info);
      inner.appendChild(actions);
      previewBar.appendChild(inner);
    }

    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  function persistSuperAdminConfig(updatedData, statusBox, successMessage, sectionName, customSummary) {
    showInlineStatus(statusBox, 'جارٍ حفظ التعديلات والنسخة الاحتياطية (ما قبل التعديل)...', false);
    var summaryText =
      customSummary || describeConfigChanges(window.GRANTS_CALCULATOR_DATA, updatedData, sectionName || 'الإعدادات');
    return window.GRANTS_CONFIG_STORE.saveOverrides(updatedData, {
      actionType: 'config_update',
      section: sectionName || 'إعدادات الحاسبة',
      summary: summaryText,
      isRootActor: currentRole === 'root_admin',
    })
      .then(function () {
        if (typeof window.REBUILD_CALCULATOR_UI === 'function') {
          window.REBUILD_CALCULATOR_UI();
        }
        showInlineStatus(statusBox, successMessage, false);
      })
      .catch(function (err) {
        showInlineStatus(statusBox, 'تعذر الحفظ: ' + formatFriendlySaveError(err), true);
        throw err;
      });
  }

  function buildTextsEditorTab() {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', 'تعديل النصوص والتنويهات العامة'));
    var statusBox = el('div', 'admin-status is-hidden');

    var data = cloneCurrentData();
    var metaFields = [
      { key: 'siteTitle', label: 'عنوان الموقع', type: 'input' },
      { key: 'siteSubtitle', label: 'العنوان الفرعي', type: 'input' },
      { key: 'disclaimerTitle', label: 'عنوان التنويه العلوي', type: 'input' },
      { key: 'disclaimerText', label: 'نص التنويه العلوي', type: 'textarea' },
      { key: 'schoolDistrictNote', label: 'ملاحظة لواء مدرسة الثانوية', type: 'input' },
      { key: 'foreignDistrictNote', label: 'ملاحظة اللواء للشهادة غير الأردنية', type: 'textarea' },
      { key: 'foreignGpaEquivalencyNote', label: 'ملاحظة المعدل بعد معادلة الشهادة الأجنبية', type: 'input' },
      { key: 'multiBranchGeneralNote', label: 'تنويه تعدد الفروع العام', type: 'input' },
      { key: 'multiBranchSelectedNote', label: 'تنويه تعدد الفروع عند الاختيار', type: 'input' },
      { key: 'footerLine', label: 'سطر الحقوق في أسفل الصفحة', type: 'input' },
    ];

    var inputsMap = {};
    metaFields.forEach(function (f) {
      var ctrl =
        f.type === 'textarea' ? el('textarea', 'field-control') : el('input', 'field-control');
      if (f.type === 'textarea') {
        ctrl.rows = 3;
      } else {
        ctrl.type = 'text';
      }
      ctrl.value = data.meta[f.key] || '';
      inputsMap[f.key] = ctrl;
      card.appendChild(makeFieldGroup(f.label, ctrl));
    });

    var foreignMsgInput = el('input', 'field-control');
    foreignMsgInput.type = 'text';
    foreignMsgInput.value = data.foreignIncompleteMessage || '';
    card.appendChild(makeFieldGroup('رسالة الشهادة غير الأردنية', foreignMsgInput));

    var siblingsNoteInput = el('textarea', 'field-control');
    siblingsNoteInput.rows = 2;
    siblingsNoteInput.value = data.scoring.siblings.noteText || '';
    card.appendChild(makeFieldGroup('ملاحظة سؤال الإخوة', siblingsNoteInput));

    var humNoteInput = el('textarea', 'field-control');
    humNoteInput.rows = 2;
    humNoteInput.value = data.scoring.humanitarian.noteText || '';
    card.appendChild(makeFieldGroup('ملاحظة الحالات الإنسانية', humNoteInput));

    function collectTextsDraft() {
      var updated = cloneCurrentData();
      metaFields.forEach(function (f) {
        updated.meta[f.key] = inputsMap[f.key].value.trim();
      });
      updated.foreignIncompleteMessage = foreignMsgInput.value.trim();
      updated.scoring.siblings.noteText = siblingsNoteInput.value.trim();
      updated.scoring.humanitarian.noteText = humNoteInput.value.trim();
      return updated;
    }

    var toolbar = el('div', 'admin-toolbar');
    var previewBtn = el('button', 'btn btn-gold', 'عرض تجريبي قبل النشر');
    previewBtn.type = 'button';
    previewBtn.addEventListener('click', function () {
      var draft = collectTextsDraft();
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'النصوص والتنويهات',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ النصوص والتنويهات وتعميمها في قاعدة البيانات بنجاح.',
            'النصوص والتنويهات'
          );
        },
      });
    });

    var saveBtn = el('button', 'btn btn-primary', 'حفظ النصوص لجميع المستخدمين');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      persistSuperAdminConfig(
        collectTextsDraft(),
        statusBox,
        'تم حفظ النصوص والتنويهات وتعميمها في قاعدة البيانات بنجاح.',
        'النصوص والتنويهات'
      ).catch(function () {});
    });

    toolbar.appendChild(previewBtn);
    toolbar.appendChild(saveBtn);
    card.appendChild(statusBox);
    card.appendChild(toolbar);
    return card;
  }

  function buildScoringEditorTab() {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', 'تعديل المعادلات ونقاط التقييم'));
    var statusBox = el('div', 'admin-status is-hidden');
    var data = cloneCurrentData();

    var generalGrid = el('div', 'editor-grid');
    var baseMaxIn = el('input', 'field-control tabular-nums');
    baseMaxIn.type = 'number';
    baseMaxIn.value = data.scoring.baseMaxTotal;
    generalGrid.appendChild(makeFieldGroup('السقف الأساسي للنقاط', baseMaxIn));

    var humMaxIn = el('input', 'field-control tabular-nums');
    humMaxIn.type = 'number';
    humMaxIn.value = data.scoring.withHumanitarianMaxTotal;
    generalGrid.appendChild(makeFieldGroup('السقف مع الحالة الإنسانية', humMaxIn));

    var foreignGeoIn = el('input', 'field-control tabular-nums');
    foreignGeoIn.type = 'text';
    foreignGeoIn.placeholder = 'اتركه فارغاً ليبقى غير محدد (null)';
    foreignGeoIn.value = data.foreignGeoPoints === null ? '' : String(data.foreignGeoPoints);
    generalGrid.appendChild(makeFieldGroup('نقاط الموقع للشهادة غير الأردنية', foreignGeoIn));

    var aidPtsIn = el('input', 'field-control tabular-nums');
    aidPtsIn.type = 'number';
    aidPtsIn.value = data.scoring.aid.pointsIfBeneficiary;
    generalGrid.appendChild(makeFieldGroup('نقاط المعونة الوطنية / الدعم التكميلي', aidPtsIn));
    card.appendChild(generalGrid);

    card.appendChild(el('h4', 'editor-subtitle', 'نقاط الموقع الجغرافي'));
    var geoGrid = el('div', 'editor-grid');
    var geoKeys = ['sameDistrict', 'sameGovernorate', 'sameRegion', 'differentRegion'];
    var geoInputs = {};
    geoKeys.forEach(function (gk) {
      var rule = data.scoring.geographic.rules[gk];
      var inp = el('input', 'field-control tabular-nums');
      inp.type = 'number';
      inp.value = rule.points;
      geoInputs[gk] = inp;
      geoGrid.appendChild(makeFieldGroup(rule.label, inp));
    });
    card.appendChild(geoGrid);

    card.appendChild(el('h4', 'editor-subtitle', 'نقاط الإخوة على مقاعد الدراسة'));
    var sibGrid = el('div', 'editor-grid');
    var sibPtsIn = el('input', 'field-control tabular-nums');
    sibPtsIn.type = 'number';
    sibPtsIn.value = data.scoring.siblings.pointsPerSibling;
    sibGrid.appendChild(makeFieldGroup('نقاط كل أخ', sibPtsIn));

    var sibMaxIn = el('input', 'field-control tabular-nums');
    sibMaxIn.type = 'number';
    sibMaxIn.value = data.scoring.siblings.maxCounted;
    sibGrid.appendChild(makeFieldGroup('الحد الأقصى للإخوة المحتسبين', sibMaxIn));
    card.appendChild(sibGrid);

    card.appendChild(el('h4', 'editor-subtitle', 'معادلات التحصيل الأكاديمي'));
    var formulaInputs = {};
    Object.keys(data.scoring.academic.formulas).forEach(function (fKey) {
      var f = data.scoring.academic.formulas[fKey];
      var fWrap = el('div', 'editor-subbox');
      fWrap.appendChild(el('strong', '', f.label));
      var fGrid = el('div', 'editor-grid');

      var minIn = el('input', 'field-control tabular-nums');
      minIn.type = 'number';
      minIn.step = '0.01';
      minIn.value = f.min;

      var maxIn = el('input', 'field-control tabular-nums');
      maxIn.type = 'number';
      maxIn.step = '0.01';
      maxIn.value = f.max;

      var baseIn = el('input', 'field-control tabular-nums');
      baseIn.type = 'number';
      baseIn.step = '0.01';
      baseIn.value = f.basePoints;

      var factorIn = el('input', 'field-control tabular-nums');
      factorIn.type = 'number';
      factorIn.step = '0.01';
      factorIn.value = f.factor;

      var rangeIn = el('input', 'field-control');
      rangeIn.type = 'text';
      rangeIn.value = f.rangeText;

      fGrid.appendChild(makeFieldGroup('أدنى معدل', minIn));
      fGrid.appendChild(makeFieldGroup('أقصى معدل', maxIn));
      fGrid.appendChild(makeFieldGroup('الحد الأدنى للنقاط', baseIn));
      fGrid.appendChild(makeFieldGroup('المعامل', factorIn));
      fWrap.appendChild(fGrid);
      fWrap.appendChild(makeFieldGroup('نص النطاق المعروض', rangeIn));
      card.appendChild(fWrap);

      formulaInputs[fKey] = {
        min: minIn,
        max: maxIn,
        basePoints: baseIn,
        factor: factorIn,
        rangeText: rangeIn,
      };
    });

    card.appendChild(el('h4', 'editor-subtitle', 'الحالات الإنسانية ونقاطها'));
    var humListWrap = el('div', 'editor-list');
    var humRows = data.scoring.humanitarian.cases.map(function (c) {
      return Object.assign({}, c);
    });

    function renderHumRows() {
      clearNode(humListWrap);
      humRows.forEach(function (item, idx) {
        var row = el('div', 'editor-inline-row');
        var lblIn = el('input', 'field-control');
        lblIn.type = 'text';
        lblIn.value = item.label;
        lblIn.addEventListener('input', function () {
          humRows[idx].label = lblIn.value;
        });

        var ptsIn = el('input', 'field-control tabular-nums');
        ptsIn.type = 'number';
        ptsIn.value = item.points;
        ptsIn.style.maxWidth = '110px';
        ptsIn.addEventListener('input', function () {
          humRows[idx].points = Number(ptsIn.value) || 0;
        });

        row.appendChild(lblIn);
        row.appendChild(ptsIn);
        if (item.id !== 'none') {
          var delBtn = el('button', 'btn btn-danger', 'حذف');
          delBtn.type = 'button';
          delBtn.addEventListener('click', function () {
            humRows.splice(idx, 1);
            renderHumRows();
          });
          row.appendChild(delBtn);
        }
        humListWrap.appendChild(row);
      });
    }
    renderHumRows();
    card.appendChild(humListWrap);

    var addHumBtn = el('button', 'btn btn-secondary', 'إضافة حالة إنسانية');
    addHumBtn.type = 'button';
    addHumBtn.addEventListener('click', function () {
      humRows.push({
        id: 'hum_' + Date.now(),
        label: 'حالة إنسانية جديدة',
        points: 100,
      });
      renderHumRows();
    });
    card.appendChild(addHumBtn);

    function collectScoringDraft() {
      var updated = cloneCurrentData();
      updated.scoring.baseMaxTotal = Number(baseMaxIn.value) || 1000;
      updated.scoring.withHumanitarianMaxTotal = Number(humMaxIn.value) || 1100;

      var fgRaw = foreignGeoIn.value.trim();
      updated.foreignGeoPoints = fgRaw === '' ? null : Number(fgRaw);

      updated.scoring.aid.pointsIfBeneficiary = Number(aidPtsIn.value) || 0;
      updated.scoring.aid.maxPoints = updated.scoring.aid.pointsIfBeneficiary;

      geoKeys.forEach(function (gk) {
        updated.scoring.geographic.rules[gk].points = Number(geoInputs[gk].value) || 0;
      });

      var pPerSib = Number(sibPtsIn.value) || 0;
      var maxSib = Math.max(1, Number(sibMaxIn.value) || 2);
      updated.scoring.siblings.pointsPerSibling = pPerSib;
      updated.scoring.siblings.maxCounted = maxSib;
      updated.scoring.siblings.maxPoints = pPerSib * maxSib;
      updated.scoring.siblings.options = updated.scoring.siblings.options.map(function (opt) {
        var counted = opt.value === '1' ? Math.min(1, maxSib) : Math.min(2, maxSib);
        return Object.assign({}, opt, { counted: counted, points: counted * pPerSib });
      });

      Object.keys(formulaInputs).forEach(function (fKey) {
        var fi = formulaInputs[fKey];
        updated.scoring.academic.formulas[fKey].min = Number(fi.min.value);
        updated.scoring.academic.formulas[fKey].max = Number(fi.max.value);
        updated.scoring.academic.formulas[fKey].basePoints = Number(fi.basePoints.value);
        updated.scoring.academic.formulas[fKey].factor = Number(fi.factor.value);
        updated.scoring.academic.formulas[fKey].rangeText = fi.rangeText.value.trim();
      });

      updated.scoring.humanitarian.cases = humRows.filter(function (r) {
        return r.label.trim().length > 0;
      });
      return updated;
    }

    var scoringActions = el('div', 'admin-toolbar');
    var previewScoringBtn = el('button', 'btn btn-gold', 'عرض تجريبي قبل النشر');
    previewScoringBtn.type = 'button';
    previewScoringBtn.addEventListener('click', function () {
      var draft = collectScoringDraft();
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'المعادلات والنقاط',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ المعادلات والنقاط في قاعدة البيانات بنجاح.',
            'المعادلات والنقاط'
          );
        },
      });
    });

    var saveBtn = el('button', 'btn btn-primary', 'حفظ المعادلات والنقاط');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      persistSuperAdminConfig(
        collectScoringDraft(),
        statusBox,
        'تم حفظ المعادلات والنقاط في قاعدة البيانات بنجاح.',
        'المعادلات والنقاط'
      ).catch(function () {});
    });

    scoringActions.appendChild(previewScoringBtn);
    scoringActions.appendChild(saveBtn);
    card.appendChild(statusBox);
    card.appendChild(scoringActions);
    return card;
  }

  function buildInstitutionsEditorTab() {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', 'إدارة الجامعات والكليات والفروع'));
    var statusBox = el('div', 'admin-status is-hidden');
    var data = cloneCurrentData();

    if (selectedInstIndex >= data.institutions.length) {
      selectedInstIndex = 0;
    }

    var allDistricts = [];
    data.regions.forEach(function (r) {
      r.governorates.forEach(function (g) {
        g.districts.forEach(function (d) {
          allDistricts.push({ district: d, governorate: g.name, region: r.name });
        });
      });
    });

    var topRow = el('div', 'editor-inline-row');
    var instSelect = el('select', 'field-control');
    data.institutions.forEach(function (inst, idx) {
      var opt = el('option');
      opt.value = String(idx);
      opt.textContent = inst.name + (inst.category === 'university' ? ' [جامعة]' : ' [كلية]');
      instSelect.appendChild(opt);
    });
    instSelect.value = String(selectedInstIndex);
    instSelect.addEventListener('change', function () {
      selectedInstIndex = Number(instSelect.value) || 0;
      renderPortalView();
    });

    var addInstBtn = el('button', 'btn btn-secondary', 'إضافة مؤسسة جديدة');
    addInstBtn.type = 'button';
    addInstBtn.addEventListener('click', function () {
      var firstDist = allDistricts[0] || {
        district: 'قصبة عمان',
        governorate: 'العاصمة',
        region: 'إقليم الوسط',
      };
      data.institutions.push({
        id: 'inst_' + Date.now(),
        name: 'مؤسسة تعليمية جديدة',
        category: 'university',
        subCategoryLabel: 'جامعة حكومية',
        affiliation: '',
        branches: [
          {
            id: 'branch_' + Date.now(),
            name: 'الحرم الرئيسي',
            district: firstDist.district,
            governorate: firstDist.governorate,
            region: firstDist.region,
            gradingSystem: 'scale_4',
            gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
          },
        ],
      });
      selectedInstIndex = data.institutions.length - 1;
      window.GRANTS_CONFIG_STORE.saveOverrides(data, {
        actionType: 'config_update',
        section: 'المؤسسات والفروع',
        summary: 'إضافة مؤسسة جديدة: مؤسسة تعليمية جديدة',
        isRootActor: currentRole === 'root_admin',
      }).then(function () {
        renderPortalView();
      });
    });

    topRow.appendChild(instSelect);
    topRow.appendChild(addInstBtn);
    card.appendChild(topRow);

    var currentInst = data.institutions[selectedInstIndex];
    if (!currentInst) {
      return card;
    }

    var nameIn = el('input', 'field-control');
    nameIn.type = 'text';
    nameIn.value = currentInst.name;

    var catSel = el('select', 'field-control');
    [
      { value: 'university', label: 'جامعة حكومية' },
      { value: 'college', label: 'كلية حكومية / تقنية / أكاديمية' },
    ].forEach(function (o) {
      var opt = el('option');
      opt.value = o.value;
      opt.textContent = o.label;
      catSel.appendChild(opt);
    });
    catSel.value = currentInst.category;

    var affIn = el('input', 'field-control');
    affIn.type = 'text';
    affIn.placeholder = 'اتركه فارغاً أو اكتب الجهة التابعة لها';
    affIn.value = currentInst.affiliation || '';

    card.appendChild(makeFieldGroup('اسم المؤسسة', nameIn));
    card.appendChild(makeFieldGroup('تصنيف المؤسسة', catSel));
    card.appendChild(makeFieldGroup('التبعية (اختيارية)', affIn));

    card.appendChild(el('h4', 'editor-subtitle', 'فروع المؤسسة'));
    var branchesWrap = el('div', 'editor-list');

    function renderBranchesEditor() {
      clearNode(branchesWrap);
      currentInst.branches.forEach(function (b, bIdx) {
        var bBox = el('div', 'editor-subbox');

        var bNameIn = el('input', 'field-control');
        bNameIn.type = 'text';
        bNameIn.value = b.name;
        bNameIn.addEventListener('input', function () {
          currentInst.branches[bIdx].name = bNameIn.value;
        });

        var bDistSel = el('select', 'field-control');
        allDistricts.forEach(function (dObj) {
          var opt = el('option');
          opt.value = dObj.district;
          opt.textContent = dObj.district + ' (' + dObj.governorate + ' - ' + dObj.region + ')';
          bDistSel.appendChild(opt);
        });
        bDistSel.value = b.district;
        bDistSel.addEventListener('change', function () {
          var found = allDistricts.find(function (d) {
            return d.district === bDistSel.value;
          });
          if (found) {
            currentInst.branches[bIdx].district = found.district;
            currentInst.branches[bIdx].governorate = found.governorate;
            currentInst.branches[bIdx].region = found.region;
          }
        });

        var bScaleSel = el('select', 'field-control');
        [
          { v: 'scale_100', l: 'نظام المئة (60 إلى 100)' },
          { v: 'scale_4', l: 'نظام 4 نقاط (2 إلى 4)' },
          { v: 'scale_4_2', l: 'نظام 4.2 نقطة (2 إلى 4.2)' },
        ].forEach(function (s) {
          var opt = el('option');
          opt.value = s.v;
          opt.textContent = s.l;
          bScaleSel.appendChild(opt);
        });
        bScaleSel.value = b.gradingSystem;
        bScaleSel.addEventListener('change', function () {
          currentInst.branches[bIdx].gradingSystem = bScaleSel.value;
          var matched = bScaleSel.options[bScaleSel.selectedIndex];
          currentInst.branches[bIdx].gradingLabel = matched ? matched.textContent : '';
        });

        bBox.appendChild(makeFieldGroup('اسم الفرع', bNameIn));
        bBox.appendChild(makeFieldGroup('لواء الفرع', bDistSel));
        bBox.appendChild(makeFieldGroup('نظام المعدل للفرع', bScaleSel));

        if (currentInst.branches.length > 1) {
          var delBranchBtn = el('button', 'btn btn-danger', 'حذف هذا الفرع');
          delBranchBtn.type = 'button';
          delBranchBtn.addEventListener('click', function () {
            currentInst.branches.splice(bIdx, 1);
            renderBranchesEditor();
          });
          bBox.appendChild(delBranchBtn);
        }

        branchesWrap.appendChild(bBox);
      });
    }
    renderBranchesEditor();
    card.appendChild(branchesWrap);

    var actionRow = el('div', 'admin-toolbar');
    var addBranchBtn = el('button', 'btn btn-secondary', 'إضافة فرع جديد');
    addBranchBtn.type = 'button';
    addBranchBtn.addEventListener('click', function () {
      var firstDist = allDistricts[0];
      currentInst.branches.push({
        id: 'branch_' + Date.now(),
        name: 'فرع جديد',
        district: firstDist.district,
        governorate: firstDist.governorate,
        region: firstDist.region,
        gradingSystem: 'scale_4',
        gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
      });
      renderBranchesEditor();
    });

    function collectInstitutionsDraft() {
      var updated = cloneCurrentData();
      var editedInst = JSON.parse(JSON.stringify(currentInst));
      editedInst.name = nameIn.value.trim() || editedInst.name;
      editedInst.category = catSel.value;
      editedInst.subCategoryLabel = catSel.value === 'university' ? 'جامعة حكومية' : 'كلية حكومية';
      editedInst.affiliation = affIn.value.trim();
      updated.institutions[selectedInstIndex] = editedInst;
      return updated;
    }

    var previewInstBtn = el('button', 'btn btn-gold', 'عرض تجريبي قبل النشر');
    previewInstBtn.type = 'button';
    previewInstBtn.addEventListener('click', function () {
      var draft = collectInstitutionsDraft();
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'المؤسسات والفروع',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ بيانات المؤسسة وفروعها في قاعدة البيانات.',
            'المؤسسات والفروع'
          );
        },
      });
    });

    var saveInstBtn = el('button', 'btn btn-primary', 'حفظ المؤسسة والفروع');
    saveInstBtn.type = 'button';
    saveInstBtn.addEventListener('click', function () {
      persistSuperAdminConfig(
        collectInstitutionsDraft(),
        statusBox,
        'تم حفظ بيانات المؤسسة وفروعها في قاعدة البيانات.',
        'المؤسسات والفروع'
      ).catch(function () {});
    });

    var delInstBtn = el('button', 'btn btn-danger', 'حذف المؤسسة');
    delInstBtn.type = 'button';
    delInstBtn.addEventListener('click', function () {
      if (data.institutions.length <= 1) {
        showInlineStatus(statusBox, 'يجب الإبقاء على مؤسسة واحدة على الأقل.', true);
        return;
      }
      var removedName = data.institutions[selectedInstIndex]
        ? data.institutions[selectedInstIndex].name
        : '';
      data.institutions.splice(selectedInstIndex, 1);
      selectedInstIndex = 0;
      window.GRANTS_CONFIG_STORE.saveOverrides(data, {
        actionType: 'config_update',
        section: 'المؤسسات والفروع',
        summary: 'حذف مؤسسة: ' + removedName,
        isRootActor: currentRole === 'root_admin',
      }).then(function () {
        renderPortalView();
      });
    });

    actionRow.appendChild(addBranchBtn);
    actionRow.appendChild(previewInstBtn);
    actionRow.appendChild(saveInstBtn);
    actionRow.appendChild(delInstBtn);
    card.appendChild(statusBox);
    card.appendChild(actionRow);
    return card;
  }

  function buildConditionsAndRegionsTab() {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', 'شروط الأهلية والألوية'));
    var statusBox = el('div', 'admin-status is-hidden');
    var data = cloneCurrentData();

    card.appendChild(el('h4', 'editor-subtitle', 'شروط أهلية الطالب'));
    var condWrap = el('div', 'editor-list');

    function renderConds() {
      clearNode(condWrap);
      data.eligibilityConditions.forEach(function (cond, idx) {
        var row = el('div', 'editor-inline-row');
        var inp = el('input', 'field-control');
        inp.type = 'text';
        inp.value = cond;
        inp.addEventListener('input', function () {
          data.eligibilityConditions[idx] = inp.value;
        });

        var delBtn = el('button', 'btn btn-danger', 'حذف');
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          data.eligibilityConditions.splice(idx, 1);
          renderConds();
        });

        row.appendChild(inp);
        row.appendChild(delBtn);
        condWrap.appendChild(row);
      });
    }
    renderConds();
    card.appendChild(condWrap);

    var addCondBtn = el('button', 'btn btn-secondary', 'إضافة شرط جديد');
    addCondBtn.type = 'button';
    addCondBtn.addEventListener('click', function () {
      data.eligibilityConditions.push('شرط أهلية جديد');
      renderConds();
    });
    card.appendChild(addCondBtn);

    card.appendChild(el('h4', 'editor-subtitle', 'إدارة الألوية ضمن المحافظات'));
    var govSelect = el('select', 'field-control');
    var govRefs = [];
    data.regions.forEach(function (r, rIdx) {
      r.governorates.forEach(function (g, gIdx) {
        govRefs.push({ rIdx: rIdx, gIdx: gIdx, label: 'محافظة ' + g.name + ' (' + r.name + ')' });
        var opt = el('option');
        opt.value = String(govRefs.length - 1);
        opt.textContent = 'محافظة ' + g.name + ' (' + r.name + ')';
        govSelect.appendChild(opt);
      });
    });

    var distListWrap = el('div', 'editor-list');
    function renderDistrictsForSelectedGov() {
      clearNode(distListWrap);
      var ref = govRefs[Number(govSelect.value) || 0];
      if (!ref) return;
      var gov = data.regions[ref.rIdx].governorates[ref.gIdx];
      gov.districts.forEach(function (d, dIdx) {
        var row = el('div', 'editor-inline-row');
        var inp = el('input', 'field-control');
        inp.type = 'text';
        inp.value = d;
        inp.addEventListener('input', function () {
          gov.districts[dIdx] = inp.value;
        });
        var delBtn = el('button', 'btn btn-danger', 'حذف');
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          gov.districts.splice(dIdx, 1);
          renderDistrictsForSelectedGov();
        });
        row.appendChild(inp);
        row.appendChild(delBtn);
        distListWrap.appendChild(row);
      });
    }

    govSelect.addEventListener('change', renderDistrictsForSelectedGov);
    renderDistrictsForSelectedGov();

    var addDistBtn = el('button', 'btn btn-secondary', 'إضافة لواء للمحافظة المختارة');
    addDistBtn.type = 'button';
    addDistBtn.addEventListener('click', function () {
      var ref = govRefs[Number(govSelect.value) || 0];
      if (!ref) return;
      data.regions[ref.rIdx].governorates[ref.gIdx].districts.push('لواء جديد');
      renderDistrictsForSelectedGov();
    });

    card.appendChild(makeFieldGroup('اختر المحافظة', govSelect));
    card.appendChild(distListWrap);
    card.appendChild(addDistBtn);

    function collectConditionsDraft() {
      var copy = JSON.parse(JSON.stringify(data));
      copy.eligibilityConditions = copy.eligibilityConditions.filter(function (c) {
        return c.trim().length > 0;
      });
      return copy;
    }

    var condActions = el('div', 'admin-toolbar');
    var previewCondBtn = el('button', 'btn btn-gold', 'عرض تجريبي قبل النشر');
    previewCondBtn.type = 'button';
    previewCondBtn.addEventListener('click', function () {
      var draft = collectConditionsDraft();
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'الشروط والألوية',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ الشروط والألوية في قاعدة البيانات.',
            'الشروط والألوية'
          );
        },
      });
    });

    var saveBtn = el('button', 'btn btn-primary', 'حفظ الشروط والألوية');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      persistSuperAdminConfig(
        collectConditionsDraft(),
        statusBox,
        'تم حفظ الشروط والألوية في قاعدة البيانات.',
        'الشروط والألوية'
      ).catch(function () {});
    });

    condActions.appendChild(previewCondBtn);
    condActions.appendChild(saveBtn);
    card.appendChild(statusBox);
    card.appendChild(condActions);
    return card;
  }

  function buildStaffAndBackupTab() {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', 'إدارة حسابات الأدمن والسوبر أدمن'));
    var statusBox = el('div', 'admin-status is-hidden');

    // إنشاء حساب أدمن أو سوبر أدمن جديد باسم مستخدم وكلمة مرور
    var createBox = el('div', 'editor-subbox');
    createBox.appendChild(el('strong', '', 'إنشاء حساب أدمن أو سوبر أدمن جديد'));

    var newUsernameIn = el('input', 'field-control');
    newUsernameIn.type = 'text';
    newUsernameIn.autocomplete = 'off';
    newUsernameIn.autocapitalize = 'none';
    newUsernameIn.placeholder = 'أدخل اسم المستخدم';

    var newPassField = makePasswordField('أدخل كلمة المرور', 'new-password');

    var newRoleSel = el('select', 'field-control');
    [
      { v: 'admin', l: 'أدمن عادي (عرض التحليلات العامة فقط)' },
      { v: 'super_admin', l: 'سوبر أدمن (تحليلات + تعديل كامل)' },
    ].forEach(function (r) {
      var opt = el('option');
      opt.value = r.v;
      opt.textContent = r.l;
      newRoleSel.appendChild(opt);
    });

    var createAccountBtn = el('button', 'btn btn-primary', 'إنشاء الحساب وتفعيله');
    createAccountBtn.type = 'button';

    createBox.appendChild(
      makeFieldGroup(
        'اسم المستخدم',
        newUsernameIn,
        'أحرف إنجليزية وأرقام أو (. _ -) بدون مسافات (3 خانات فأكثر).'
      )
    );
    createBox.appendChild(makeFieldGroup('كلمة المرور', newPassField.wrap));
    createBox.appendChild(makeFieldGroup('الصلاحية', newRoleSel));
    createBox.appendChild(createAccountBtn);
    card.appendChild(createBox);

    var staffListWrap = el('div', 'editor-list');
    card.appendChild(staffListWrap);

    function loadAndRenderStaff() {
      clearNode(staffListWrap);
      staffListWrap.appendChild(el('p', 'field-hint', 'جارٍ تحميل قائمة الحسابات المفعّلة...'));
      window.GRANTS_FIREBASE.listStaffMembers()
        .then(function (admins) {
          clearNode(staffListWrap);

          staffListWrap.appendChild(el('h4', 'editor-subtitle', 'الحسابات المفعّلة'));
          if (!admins.length) {
            staffListWrap.appendChild(el('p', 'field-hint', 'لا توجد حسابات مسجلة.'));
          } else {
            admins.forEach(function (adm) {
              var entryBox = el('div', 'editor-subbox');
              var row = el('div', 'editor-inline-row');
              var displayName = adm.username || (adm.email ? adm.email.split('@')[0] : adm.uid);
              var statusText = adm.passwordWiped
                ? 'كلمة المرور مشطوبة (موقوف)'
                : adm.mustChangePassword
                ? 'بانتظار تعيين كلمة مرور جديدة'
                : 'نشط';
              var info = el(
                'span',
                'bar-label',
                displayName +
                  ' — ' +
                  (adm.role === 'super_admin' ? 'سوبر أدمن' : 'أدمن عادي') +
                  ' · [' +
                  statusText +
                  ']'
              );
              row.appendChild(info);

              var editDrawer = null;

              if (!currentUser || adm.uid !== currentUser.uid) {
                if (currentRole === 'root_admin' && typeof window.GRANTS_FIREBASE.editStaffAccountByRoot === 'function') {
                  var editBtn = el('button', 'btn btn-gold btn-compact', 'تعديل الاسم / كلمة المرور');
                  editBtn.type = 'button';

                  editDrawer = el('div', 'confirm-auth-box is-hidden');
                  editDrawer.appendChild(
                    el('strong', '', 'تعديل بيانات الحساب (' + displayName + ') — حصري للمالك المخفي')
                  );
                  var editUserIn = el('input', 'field-control');
                  editUserIn.type = 'text';
                  editUserIn.dir = 'ltr';
                  editUserIn.autocomplete = 'off';
                  editUserIn.autocapitalize = 'none';
                  editUserIn.value = displayName;

                  var editPassField = makePasswordField(
                    'كلمة المرور الجديدة (8+ خانات) — اتركها فارغة لتعديل الصلاحية فقط',
                    'new-password'
                  );

                  var editRoleSel = el('select', 'field-control');
                  [
                    { v: 'admin', l: 'أدمن عادي (التحليلات فقط)' },
                    { v: 'super_admin', l: 'سوبر أدمن (تحكم كامل)' },
                  ].forEach(function (r) {
                    var op = el('option');
                    op.value = r.v;
                    op.textContent = r.l;
                    editRoleSel.appendChild(op);
                  });
                  editRoleSel.value = adm.role === 'super_admin' ? 'super_admin' : 'admin';

                  var editErr = el('p', 'field-error is-hidden');
                  var editActs = el('div', 'admin-toolbar');
                  var saveEditBtn = el('button', 'btn btn-primary btn-compact', 'حفظ تعديلات الحساب');
                  saveEditBtn.type = 'button';
                  var cancelEditBtn = el('button', 'btn btn-secondary btn-compact', 'إلغاء');
                  cancelEditBtn.type = 'button';

                  editBtn.addEventListener('click', function () {
                    editErr.classList.add('is-hidden');
                    editDrawer.classList.toggle('is-hidden');
                  });
                  cancelEditBtn.addEventListener('click', function () {
                    editErr.classList.add('is-hidden');
                    editDrawer.classList.add('is-hidden');
                  });
                  saveEditBtn.addEventListener('click', function () {
                    editErr.classList.add('is-hidden');
                    saveEditBtn.disabled = true;
                    window.GRANTS_FIREBASE.editStaffAccountByRoot(adm, {
                      username: editUserIn.value.trim(),
                      password: editPassField.input.value,
                      role: editRoleSel.value,
                    })
                      .then(function (res) {
                        logAdminAction(
                          'staff_edit',
                          'التحكم بكل الأدمن',
                          'تعديل بيانات الحساب (' +
                            displayName +
                            ' ← ' +
                            res.username +
                            ') · الصلاحية: ' +
                            (res.role === 'super_admin' ? 'سوبر أدمن' : 'أدمن عادي') +
                            (res.credentialsChanged ? ' · مع تحديث كلمة المرور' : '')
                        );
                        showInlineStatus(
                          statusBox,
                          'تم تحديث بيانات الحساب (' + res.username + ') بنجاح.',
                          false
                        );
                        loadAndRenderStaff();
                      })
                      .catch(function (err) {
                        saveEditBtn.disabled = false;
                        editErr.textContent = window.GRANTS_FIREBASE.formatAuthErrorArabic(err);
                        editErr.classList.remove('is-hidden');
                      });
                  });

                  editActs.appendChild(saveEditBtn);
                  editActs.appendChild(cancelEditBtn);
                  editDrawer.appendChild(makeFieldGroup('اسم المستخدم', editUserIn));
                  editDrawer.appendChild(
                    makeFieldGroup(
                      'كلمة المرور الجديدة (مرئية أثناء الكتابة)',
                      editPassField.wrap,
                      'لتعديل اسم المستخدم أو كلمة المرور يلزم إدخال كلمة مرور جديدة (8 خانات فأكثر).'
                    )
                  );
                  editDrawer.appendChild(makeFieldGroup('الصلاحية', editRoleSel));
                  editDrawer.appendChild(editErr);
                  editDrawer.appendChild(editActs);

                  row.appendChild(editBtn);
                }

                if (currentRole === 'root_admin' && typeof window.GRANTS_FIREBASE.revokeOrWipeSingleStaff === 'function') {
                  var revokeSessBtn = el('button', 'btn btn-secondary btn-compact', 'إيقاف الجلسة');
                  revokeSessBtn.type = 'button';
                  revokeSessBtn.addEventListener('click', function () {
                    revokeSessBtn.disabled = true;
                    window.GRANTS_FIREBASE.revokeOrWipeSingleStaff(adm.uid, 'revoke_session')
                      .then(function () {
                        logAdminAction(
                          'staff_session_revoke',
                          'التحكم بكل الأدمن',
                          'إيقاف الجلسات النشطة للحساب (' + displayName + ') دون حذفه'
                        );
                        showInlineStatus(statusBox, 'تم إيقاف جلسات (' + displayName + ') فوراً دون حذف الحساب.', false);
                        loadAndRenderStaff();
                      })
                      .catch(function (err) {
                        revokeSessBtn.disabled = false;
                        showInlineStatus(statusBox, 'تعذر الإيقاف: ' + (err.message || ''), true);
                      });
                  });
                  row.appendChild(revokeSessBtn);

                  if (!adm.passwordWiped) {
                    var wipePassBtn = el('button', 'btn btn-gold btn-compact', 'شطب كلمة المرور');
                    wipePassBtn.type = 'button';
                    wipePassBtn.addEventListener('click', function () {
                      wipePassBtn.disabled = true;
                      window.GRANTS_FIREBASE.revokeOrWipeSingleStaff(adm.uid, 'wipe_password')
                        .then(function () {
                          logAdminAction(
                            'staff_password_wipe',
                            'التحكم بكل الأدمن',
                            'شطب صلاحية كلمة المرور وإيقاف جلسة الحساب (' + displayName + ') دون حذفه'
                          );
                          showInlineStatus(statusBox, 'تم إيقاف جلسة (' + displayName + ') وشطب كلمة مروره مع بقاء الحساب.', false);
                          loadAndRenderStaff();
                        })
                        .catch(function (err) {
                          wipePassBtn.disabled = false;
                          showInlineStatus(statusBox, 'تعذر التنفيذ: ' + (err.message || ''), true);
                        });
                    });
                    row.appendChild(wipePassBtn);
                  } else {
                    var reactivateBtn = el('button', 'btn btn-primary btn-compact', 'إعادة تفعيل (تغيير كلمة المرور)');
                    reactivateBtn.type = 'button';
                    reactivateBtn.addEventListener('click', function () {
                      reactivateBtn.disabled = true;
                      window.GRANTS_FIREBASE.revokeOrWipeSingleStaff(adm.uid, 'reactivate_force_change')
                        .then(function () {
                          logAdminAction(
                            'staff_reactivate',
                            'التحكم بكل الأدمن',
                            'إعادة تفعيل الحساب (' + displayName + ') مع إلزام تعيين كلمة مرور جديدة عند الدخول'
                          );
                          showInlineStatus(statusBox, 'تمت إعادة تفعيل (' + displayName + ') مع إلزامه بتغيير كلمة المرور عند الدخول.', false);
                          loadAndRenderStaff();
                        })
                        .catch(function (err) {
                          reactivateBtn.disabled = false;
                          showInlineStatus(statusBox, 'تعذر التفعيل: ' + (err.message || ''), true);
                        });
                    });
                    row.appendChild(reactivateBtn);
                  }
                }

                var toggleRoleBtn = el(
                  'button',
                  'btn btn-secondary btn-compact',
                  adm.role === 'super_admin' ? 'تحويل لأدمن عادي' : 'ترقية لسوبر أدمن'
                );
                toggleRoleBtn.type = 'button';
                toggleRoleBtn.addEventListener('click', function () {
                  var nextRole = adm.role === 'super_admin' ? 'admin' : 'super_admin';
                  window.GRANTS_FIREBASE.updateStaffRole(adm.uid, nextRole).then(function () {
                    logAdminAction(
                      'staff_role_update',
                      'إدارة الحسابات',
                      'تغيير صلاحية الحساب (' +
                        displayName +
                        ') إلى ' +
                        (nextRole === 'super_admin' ? 'سوبر أدمن' : 'أدمن عادي')
                    );
                    loadAndRenderStaff();
                  });
                });

                var revokeBtn = el('button', 'btn btn-danger btn-compact', 'حذف الحساب');
                revokeBtn.type = 'button';
                revokeBtn.addEventListener('click', function () {
                  window.GRANTS_FIREBASE.revokeStaffMember(adm.uid, adm.username).then(function () {
                    logAdminAction(
                      'staff_revoke',
                      'إدارة الحسابات',
                      'حذف الحساب (' + displayName + ')'
                    );
                    loadAndRenderStaff();
                  });
                });

                row.appendChild(toggleRoleBtn);
                row.appendChild(revokeBtn);
              } else {
                row.appendChild(el('span', 'field-hint', '(حسابك الحالي)'));
              }
              entryBox.appendChild(row);
              if (editDrawer) {
                entryBox.appendChild(editDrawer);
              }
              staffListWrap.appendChild(entryBox);
            });
          }
        })
        .catch(function (err) {
          clearNode(staffListWrap);
          staffListWrap.appendChild(el('p', 'field-error', 'تعذر تحميل الصلاحيات: ' + (err.message || '')));
        });
    }

    createAccountBtn.addEventListener('click', function () {
      var uname = newUsernameIn.value.trim();
      var pass = newPassField.input.value;
      var roleVal = newRoleSel.value;
      if (!uname || !pass) {
        showInlineStatus(statusBox, 'يرجى إدخال اسم المستخدم وكلمة المرور.', true);
        return;
      }
      createAccountBtn.disabled = true;
      window.GRANTS_FIREBASE.createStaffAccount(uname, pass, roleVal)
        .then(function (created) {
          createAccountBtn.disabled = false;
          newUsernameIn.value = '';
          newPassField.input.value = '';
          logAdminAction(
            'staff_create',
            'إدارة الحسابات',
            'إنشاء حساب (' +
              created.username +
              ') بصلاحية ' +
              (roleVal === 'super_admin' ? 'سوبر أدمن' : 'أدمن عادي')
          );
          showInlineStatus(
            statusBox,
            'تم إنشاء الحساب (' + created.username + ') وتفعيل صلاحيته فوراً.',
            false
          );
          loadAndRenderStaff();
        })
        .catch(function (err) {
          createAccountBtn.disabled = false;
          showInlineStatus(
            statusBox,
            window.GRANTS_FIREBASE.formatAuthErrorArabic(err),
            true
          );
        });
    });

    loadAndRenderStaff();

    // تغيير كلمة المرور للحساب الحالي
    var passBox = el('div', 'editor-subbox');
    passBox.appendChild(el('strong', '', 'تغيير كلمة المرور لحسابك الحالي'));
    var myNewPass1Field = makePasswordField('أدخل كلمة المرور الجديدة', 'new-password');
    var myNewPass2Field = makePasswordField('تأكيد كلمة المرور الجديدة', 'new-password');

    var updatePassBtn = el('button', 'btn btn-secondary', 'تحديث كلمة المرور');
    updatePassBtn.type = 'button';
    updatePassBtn.addEventListener('click', function () {
      if (myNewPass1Field.input.value !== myNewPass2Field.input.value) {
        showInlineStatus(statusBox, 'كلمتا المرور غير متطابقتين.', true);
        return;
      }
      updatePassBtn.disabled = true;
      window.GRANTS_FIREBASE.changeMyPassword(myNewPass1Field.input.value)
        .then(function () {
          updatePassBtn.disabled = false;
          myNewPass1Field.input.value = '';
          myNewPass2Field.input.value = '';
          logAdminAction(
            'password_change',
            'إدارة الحسابات',
            'تحديث كلمة المرور الخاصة بالحساب الحالي'
          );
          showInlineStatus(statusBox, 'تم تحديث كلمة المرور بنجاح.', false);
        })
        .catch(function (err) {
          updatePassBtn.disabled = false;
          showInlineStatus(
            statusBox,
            window.GRANTS_FIREBASE.formatAuthErrorArabic(err),
            true
          );
        });
    });
    passBox.appendChild(makeFieldGroup('كلمة المرور الجديدة', myNewPass1Field.wrap));
    passBox.appendChild(makeFieldGroup('تأكيد كلمة المرور الجديدة', myNewPass2Field.wrap));
    passBox.appendChild(updatePassBtn);
    card.appendChild(passBox);

    // تصدير واستعادة الإعدادات الافتراضية (مع التحقق بكلمة مرور الحساب الحالي)
    var backupBox = el('div', 'editor-subbox');
    backupBox.appendChild(el('strong', '', 'النسخ الاحتياطي واستعادة الإعدادات'));

    var exportDataBtn = el('button', 'btn btn-gold', 'تنزيل نسخة ملف data.js الحالية');
    exportDataBtn.type = 'button';
    exportDataBtn.addEventListener('click', function () {
      var content =
        'window.GRANTS_CALCULATOR_DATA = ' +
        JSON.stringify(window.GRANTS_CALCULATOR_DATA, null, 2) +
        ';\n';
      var blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'data.js';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 500);
    });
    backupBox.appendChild(exportDataBtn);

    var restoreDefaultsBtn = el('button', 'btn btn-danger', 'استعادة الإعدادات الافتراضية للحاسبة');
    restoreDefaultsBtn.type = 'button';

    var confirmResetBox = el('div', 'confirm-auth-box is-hidden');
    confirmResetBox.appendChild(
      el(
        'strong',
        '',
        'تأكيد استعادة الإعدادات الافتراضية (سيتم حفظ نسخة من الإعدادات الحالية قبل الاستعادة)'
      )
    );
    var confirmResetPassField = makePasswordField(
      'أدخل كلمة مرور حسابك الحالي للتأكيد',
      'current-password'
    );
    var confirmResetErr = el('p', 'field-error is-hidden');
    var confirmResetActions = el('div', 'admin-toolbar');
    var confirmExecuteResetBtn = el('button', 'btn btn-danger', 'تأكيد وتنفيذ الاستعادة');
    confirmExecuteResetBtn.type = 'button';
    var cancelResetBtn = el('button', 'btn btn-secondary', 'إلغاء');
    cancelResetBtn.type = 'button';

    confirmResetActions.appendChild(confirmExecuteResetBtn);
    confirmResetActions.appendChild(cancelResetBtn);
    confirmResetBox.appendChild(
      makeFieldGroup('كلمة مرور الأدمن الحالي', confirmResetPassField.wrap)
    );
    confirmResetBox.appendChild(confirmResetErr);
    confirmResetBox.appendChild(confirmResetActions);

    restoreDefaultsBtn.addEventListener('click', function () {
      confirmResetErr.classList.add('is-hidden');
      confirmResetPassField.input.value = '';
      confirmResetBox.classList.remove('is-hidden');
    });

    cancelResetBtn.addEventListener('click', function () {
      confirmResetPassField.input.value = '';
      confirmResetErr.classList.add('is-hidden');
      confirmResetBox.classList.add('is-hidden');
    });

    confirmExecuteResetBtn.addEventListener('click', function () {
      var pw = confirmResetPassField.input.value;
      confirmResetErr.classList.add('is-hidden');
      if (!pw) {
        confirmResetErr.textContent = 'يرجى إدخال كلمة مرور حسابك الحالي للمتابعة.';
        confirmResetErr.classList.remove('is-hidden');
        return;
      }
      confirmExecuteResetBtn.disabled = true;
      window.GRANTS_FIREBASE.reauthenticateCurrentUser(pw)
        .then(function () {
          return window.GRANTS_CONFIG_STORE.clearOverrides({
            section: 'النسخ الاحتياطي',
            summary: 'استعادة الإعدادات الافتراضية للحاسبة بعد التحقق بكلمة المرور',
            isRootActor: currentRole === 'root_admin',
          });
        })
        .then(function () {
          confirmExecuteResetBtn.disabled = false;
          confirmResetPassField.input.value = '';
          confirmResetBox.classList.add('is-hidden');
          showInlineStatus(
            statusBox,
            'تم التحقق واستعادة الإعدادات الافتراضية مع حفظ نسخة احتياطية سابقة.',
            false
          );
          renderPortalView();
        })
        .catch(function (err) {
          confirmExecuteResetBtn.disabled = false;
          confirmResetErr.textContent =
            (err && err.message) || 'كلمة المرور غير صحيحة، لم يتم تنفيذ الاستعادة.';
          confirmResetErr.classList.remove('is-hidden');
        });
    });

    backupBox.appendChild(restoreDefaultsBtn);
    backupBox.appendChild(confirmResetBox);

    card.appendChild(statusBox);
    card.appendChild(backupBox);
    return card;
  }

  function buildSocialLinksEditorTab() {
    var card = el('div', 'admin-card');
    card.appendChild(el('h3', 'admin-card-title', 'إدارة روابط صفحاتنا الرسمية ورابط الحاسبة المنفصل'));
    card.appendChild(
      el(
        'p',
        'field-hint',
        'تحكم بخانة الرابط المنفصلة (حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية) التي تظهر فوق روابط الصفحات، وأضف روابط لجنة كلية الهندسة والتجمع الشبابي تشارك.'
      )
    );
    var statusBox = el('div', 'admin-status is-hidden');

    var data = cloneCurrentData();

    var featuredBox = el('div', 'editor-subbox');
    featuredBox.appendChild(
      el('strong', '', 'خانة الرابط المنفصلة فوق الروابط (حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية)')
    );
    var featuredVisSel = el('select', 'field-control');
    [
      { value: 'show', label: 'إظهار الخانة المنفصلة فوق الروابط' },
      { value: 'hide', label: 'إخفاء الخانة المنفصلة' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      featuredVisSel.appendChild(op);
    });
    featuredVisSel.value = data.meta.showCalculatorLink === false ? 'hide' : 'show';

    var featuredTitleIn = el('input', 'field-control');
    featuredTitleIn.type = 'text';
    featuredTitleIn.value =
      data.meta.calculatorLinkTitle || 'حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية';

    var featuredSubIn = el('input', 'field-control');
    featuredSubIn.type = 'text';
    featuredSubIn.value =
      data.meta.calculatorLinkSubtitle ||
      'الانتقال المباشر إلى حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية';

    var featuredUrlIn = el('input', 'field-control');
    featuredUrlIn.type = 'url';
    featuredUrlIn.dir = 'ltr';
    featuredUrlIn.placeholder = 'اختياري: https://... (أو اتركه فارغاً للانتقال للحاسبة)';
    featuredUrlIn.value = data.meta.calculatorLinkUrl || '';

    var featuredGrid = el('div', 'editor-grid');
    featuredGrid.appendChild(makeFieldGroup('حالة عرض الخانة المنفصلة', featuredVisSel));
    featuredGrid.appendChild(makeFieldGroup('عنوان خانة الرابط المنفصلة', featuredTitleIn));
    featuredGrid.appendChild(makeFieldGroup('الوصف الفرعي تحت العنوان', featuredSubIn));
    featuredGrid.appendChild(
      makeFieldGroup(
        'الرابط المقصود (اختياري)',
        featuredUrlIn,
        'إذا تُرك فارغاً سيقوم الزر بنقل الطالب مباشرة إلى بداية الحاسبة.'
      )
    );
    featuredBox.appendChild(featuredGrid);
    card.appendChild(featuredBox);

    var titleIn = el('input', 'field-control');
    titleIn.type = 'text';
    titleIn.value = data.meta.socialLinksTitle || 'صفحاتنا الرسمية والتواصل';

    var subIn = el('input', 'field-control');
    subIn.type = 'text';
    subIn.value =
      data.meta.socialLinksSubtitle || 'تابعوا أحدث الإعلانات والإرشادات الطلابية عبر صفحاتنا الرسمية.';

    var headerGrid = el('div', 'editor-grid');
    headerGrid.appendChild(makeFieldGroup('عنوان قسم الصفحات', titleIn));
    headerGrid.appendChild(makeFieldGroup('الوصف الفرعي للقسم', subIn));
    card.appendChild(headerGrid);

    var links = Array.isArray(data.socialLinks)
      ? data.socialLinks.map(function (item) {
          return Object.assign({}, item);
        })
      : [];

    var platformOptions = [
      { value: 'facebook', label: 'فيسبوك (Facebook)' },
      { value: 'instagram', label: 'إنستغرام (Instagram)' },
      { value: 'telegram', label: 'تيليجرام (Telegram)' },
      { value: 'whatsapp', label: 'واتساب (WhatsApp)' },
      { value: 'youtube', label: 'يوتيوب (YouTube)' },
      { value: 'tiktok', label: 'تيك توك (TikTok)' },
      { value: 'x', label: 'منصة إكس (X)' },
      { value: 'linkedin', label: 'لينكدإن (LinkedIn)' },
      { value: 'globe', label: 'موقع إلكتروني / رابط عام' },
    ];

    var imageOptions = [
      { value: 'eng', label: 'شعار لجنة كلية الهندسة' },
      { value: 'tasharak', label: 'شعار التجمع الشبابي تشارك' },
      { value: 'custom', label: 'رابط صورة مخصص (https://)' },
      { value: 'none', label: 'أيقونة فقط بدون صورة' },
    ];

    var listWrap = el('div', 'editor-list');

    function renderLinksEditor() {
      clearNode(listWrap);
      if (!links.length) {
        listWrap.appendChild(
          el(
            'p',
            'field-hint',
            'لا توجد روابط مضافة حالياً. اضغط «+ إضافة رابط صفحة» لإضافة أول صفحة.'
          )
        );
        return;
      }

      links.forEach(function (item, idx) {
        var box = el('div', 'editor-subbox');

        var topRow = el('div', 'layout-order-row');
        var info = el('div', 'layout-order-info');
        info.appendChild(el('span', 'layout-order-num tabular-nums', String(idx + 1)));
        info.appendChild(el('strong', '', item.title || 'صفحة جديدة #' + (idx + 1)));

        var moveControls = el('div', 'layout-order-controls');
        var upBtn = el('button', 'btn btn-secondary btn-compact', '↑');
        upBtn.type = 'button';
        upBtn.disabled = idx === 0;
        upBtn.setAttribute('aria-label', 'تحريك للأعلى');
        upBtn.addEventListener('click', function () {
          if (idx === 0) return;
          var tmp = links[idx - 1];
          links[idx - 1] = links[idx];
          links[idx] = tmp;
          renderLinksEditor();
        });

        var downBtn = el('button', 'btn btn-secondary btn-compact', '↓');
        downBtn.type = 'button';
        downBtn.disabled = idx === links.length - 1;
        downBtn.setAttribute('aria-label', 'تحريك للأسفل');
        downBtn.addEventListener('click', function () {
          if (idx === links.length - 1) return;
          var tmp = links[idx + 1];
          links[idx + 1] = links[idx];
          links[idx] = tmp;
          renderLinksEditor();
        });

        var delBtn = el('button', 'btn btn-danger btn-compact', 'حذف');
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          links.splice(idx, 1);
          renderLinksEditor();
        });

        moveControls.appendChild(upBtn);
        moveControls.appendChild(downBtn);
        moveControls.appendChild(delBtn);
        topRow.appendChild(info);
        topRow.appendChild(moveControls);
        box.appendChild(topRow);

        var grid = el('div', 'editor-grid');
        var nameIn = el('input', 'field-control');
        nameIn.type = 'text';
        nameIn.placeholder = 'مثال: صفحة لجنة كلية الهندسة - فيسبوك';
        nameIn.value = item.title || '';
        nameIn.addEventListener('input', function () {
          links[idx].title = nameIn.value;
          info.lastChild.textContent = nameIn.value || 'صفحة جديدة #' + (idx + 1);
        });

        var subNameIn = el('input', 'field-control');
        subNameIn.type = 'text';
        subNameIn.placeholder = 'مثال: لجنة كلية الهندسة (اختياري)';
        subNameIn.value = item.subtitle || '';
        subNameIn.addEventListener('input', function () {
          links[idx].subtitle = subNameIn.value;
        });

        var urlIn = el('input', 'field-control');
        urlIn.type = 'url';
        urlIn.dir = 'ltr';
        urlIn.placeholder = 'https://...';
        urlIn.value = item.url || '';
        urlIn.addEventListener('input', function () {
          links[idx].url = urlIn.value;
        });

        var platSelect = el('select', 'field-control');
        platformOptions.forEach(function (po) {
          var op = document.createElement('option');
          op.value = po.value;
          op.textContent = po.label;
          platSelect.appendChild(op);
        });
        platSelect.value = item.platform || 'facebook';
        platSelect.addEventListener('change', function () {
          links[idx].platform = platSelect.value;
        });

        var imgSelect = el('select', 'field-control');
        imageOptions.forEach(function (io) {
          var op = document.createElement('option');
          op.value = io.value;
          op.textContent = io.label;
          imgSelect.appendChild(op);
        });
        imgSelect.value = item.imageKey || 'eng';

        var customImgGroup = makeFieldGroup('رابط الصورة المخصص', el('input', 'field-control'));
        var customImgIn = customImgGroup.querySelector('input');
        customImgIn.type = 'url';
        customImgIn.dir = 'ltr';
        customImgIn.placeholder = 'https://...';
        customImgIn.value = item.customImageUrl || '';
        customImgIn.addEventListener('input', function () {
          links[idx].customImageUrl = customImgIn.value;
        });
        if (imgSelect.value !== 'custom') {
          customImgGroup.classList.add('is-hidden');
        }

        imgSelect.addEventListener('change', function () {
          links[idx].imageKey = imgSelect.value;
          customImgGroup.classList.toggle('is-hidden', imgSelect.value !== 'custom');
        });

        grid.appendChild(makeFieldGroup('اسم الصفحة المعروض', nameIn));
        grid.appendChild(makeFieldGroup('وصف فرعي اختياري', subNameIn));
        grid.appendChild(makeFieldGroup('رابط الصفحة', urlIn));
        grid.appendChild(makeFieldGroup('الأيقونة بجانب الصورة', platSelect));
        grid.appendChild(makeFieldGroup('الصورة بجانب الأيقونة', imgSelect));
        grid.appendChild(customImgGroup);
        box.appendChild(grid);

        listWrap.appendChild(box);
      });
    }

    renderLinksEditor();
    card.appendChild(listWrap);

    var actions = el('div', 'admin-toolbar');
    var addBtn = el('button', 'btn btn-secondary', '+ إضافة رابط صفحة');
    addBtn.type = 'button';
    addBtn.addEventListener('click', function () {
      if (links.length >= 20) {
        showInlineStatus(statusBox, 'الحد الأقصى هو 20 رابطاً.', true);
        return;
      }
      links.push({
        id: 'link_' + Date.now().toString(36),
        title: '',
        subtitle: '',
        url: '',
        platform: 'facebook',
        imageKey: 'eng',
        customImageUrl: '',
      });
      renderLinksEditor();
    });

    function normalizeSocialUrl(raw) {
      var val = String(raw || '').trim();
      if (!val) return '';
      if (/^(javascript|data|vbscript|file):/i.test(val)) return '';
      if (/^https?:\/\//i.test(val)) return val.slice(0, 400);
      if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(val)) {
        return ('https://' + val).slice(0, 400);
      }
      return '';
    }

    function collectSocialLinksDraft() {
      var cleanFeaturedUrl = '';
      if (String(featuredUrlIn.value || '').trim()) {
        cleanFeaturedUrl = normalizeSocialUrl(featuredUrlIn.value);
        if (!cleanFeaturedUrl) {
          showInlineStatus(
            statusBox,
            'رابط الخانة المنفصلة غير صالح (مثال: https://example.com) أو اتركه فارغاً.',
            true
          );
          return null;
        }
      }

      var cleanList = [];
      for (var i = 0; i < links.length; i++) {
        var row = links[i];
        var title = String(row.title || '').trim();
        var url = normalizeSocialUrl(row.url);
        if (!title || !url) {
          showInlineStatus(
            statusBox,
            'تأكد في العنصر رقم (' + (i + 1) + ') من كتابة اسم الصفحة ورابط صحيح (مثال: https://facebook.com/... أو facebook.com/...).',
            true
          );
          return null;
        }
        var customUrl = '';
        if (row.imageKey === 'custom' && String(row.customImageUrl || '').trim()) {
          customUrl = normalizeSocialUrl(row.customImageUrl);
          if (!customUrl) {
            showInlineStatus(
              statusBox,
              'رابط الصورة المخصص في العنصر (' + (i + 1) + ') غير صالح.',
              true
            );
            return null;
          }
        }
        cleanList.push({
          id: row.id || 'link_' + i,
          title: title,
          subtitle: String(row.subtitle || '').trim(),
          url: url,
          platform: row.platform || 'globe',
          imageKey: row.imageKey || 'eng',
          customImageUrl: row.imageKey === 'custom' ? customUrl : '',
        });
      }

      var updated = cloneCurrentData();
      updated.meta.showCalculatorLink = featuredVisSel.value !== 'hide';
      updated.meta.calculatorLinkTitle =
        featuredTitleIn.value.trim() || 'حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية';
      updated.meta.calculatorLinkSubtitle = featuredSubIn.value.trim();
      updated.meta.calculatorLinkUrl = cleanFeaturedUrl;
      updated.meta.socialLinksTitle = titleIn.value.trim() || 'صفحاتنا الرسمية والتواصل';
      updated.meta.socialLinksSubtitle = subIn.value.trim();
      updated.socialLinks = cleanList;
      return updated;
    }

    var previewLinksBtn = el('button', 'btn btn-gold', 'عرض تجريبي قبل النشر');
    previewLinksBtn.type = 'button';
    previewLinksBtn.addEventListener('click', function () {
      var draft = collectSocialLinksDraft();
      if (!draft) return;
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'روابط الصفحات',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ روابط الصفحات والرابط المنفصل ونشرها في الموقع مع حفظ نسخة احتياطية فورية.',
            'روابط الصفحات',
            'تحديث روابط الصفحات والرابط المنفصل (العدد: ' + draft.socialLinks.length + ')'
          );
        },
      });
    });

    var saveBtn = el('button', 'btn btn-primary', 'حفظ روابط الصفحات وتعميمها');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      var updated = collectSocialLinksDraft();
      if (!updated) return;

      persistSuperAdminConfig(
        updated,
        statusBox,
        'تم حفظ روابط الصفحات والرابط المنفصل ونشرها في الموقع مع حفظ نسخة احتياطية فورية.',
        'روابط الصفحات',
        'تحديث روابط الصفحات والرابط المنفصل (العدد: ' + updated.socialLinks.length + ')'
      ).catch(function () {});
    });

    actions.appendChild(addBtn);
    actions.appendChild(previewLinksBtn);
    actions.appendChild(saveBtn);
    card.appendChild(statusBox);
    card.appendChild(actions);
    return card;
  }

  function buildLayoutEditorTab() {
    var wrap = el('div', 'admin-section');
    var statusBox = el('div', 'admin-status is-hidden');
    wrap.appendChild(statusBox);

    var data = cloneCurrentData();
    var defaultQOrder = [
      'block-certificate-type',
      'block-school-district',
      'block-institution-type',
      'block-institution',
      'block-branch',
      'block-student-status',
      'block-major',
      'block-gpa',
      'block-siblings',
      'block-aid',
      'block-humanitarian',
    ];
    var layoutState = Object.assign(
      {
        sectionOrder: ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'],
        hiddenSections: [],
        calculatorSideOrder: 'form_first',
        questionOrder: defaultQOrder.slice(),
        headerAlign: 'right',
        containerWidth: 'standard',
        showWatermark: true,
        showFooterLogos: true,
      },
      data.layout || {}
    );

    if (!Array.isArray(layoutState.sectionOrder) || !layoutState.sectionOrder.length) {
      layoutState.sectionOrder = ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'];
    } else {
      layoutState.sectionOrder = layoutState.sectionOrder.slice();
    }
    ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'].forEach(function (id) {
      if (layoutState.sectionOrder.indexOf(id) === -1) layoutState.sectionOrder.push(id);
    });

    layoutState.hiddenSections = Array.isArray(layoutState.hiddenSections)
      ? layoutState.hiddenSections.slice()
      : [];

    layoutState.questionOrder = Array.isArray(layoutState.questionOrder) && layoutState.questionOrder.length
      ? layoutState.questionOrder.slice()
      : defaultQOrder.slice();
    defaultQOrder.forEach(function (qid) {
      if (layoutState.questionOrder.indexOf(qid) === -1) layoutState.questionOrder.push(qid);
    });

    var sectionLabels = {
      disclaimer: 'صندوق التنويه العلوي (هذا موقع غير رسمي)',
      calculator: 'الحاسبة ولوحة تفاصيل النقاط',
      eligibility: 'قسم شروط أهلية الطالب',
      contact_us: 'قسم مراسلتنا عبر البريد الإلكتروني',
      social_links: 'قسم روابط صفحاتنا الرسمية',
    };

    var questionLabels = {
      'block-certificate-type': 'نوع شهادة الثانوية العامة',
      'block-school-district': 'لواء مدرسة الثانوية / لواء الإقامة',
      'block-institution-type': 'نوع المؤسسة (جامعة / كلية)',
      'block-institution': 'اختيار المؤسسة التعليمية',
      'block-branch': 'اختيار الفرع (للمتعددة)',
      'block-student-status': 'حالة الطالب (مستجد / غير مستجد)',
      'block-major': 'التخصص (طب بشري / أسنان / آخر)',
      'block-gpa': 'إدخال المعدل',
      'block-siblings': 'الإخوة الدارسون على مقاعد الدراسة',
      'block-aid': 'المعونة الوطنية أو الدعم التكميلي',
      'block-humanitarian': 'الحالة الإنسانية الاختيارية',
    };

    // بطاقة 1: ترتيب وإزاحة أقسام الصفحة الرئيسية
    var secCard = el('div', 'admin-card');
    secCard.appendChild(el('h3', 'admin-card-title', 'ترتيب أقسام الموقع الرئيسية وإظهارها'));
    secCard.appendChild(
      el(
        'p',
        'field-hint',
        'هذه الأداة مخصصة للمالك المخفي فقط؛ يمكنك إزاحة أي قسم للأعلى أو للأسفل أو إخفاؤه مؤقتاً.'
      )
    );
    var secList = el('div', 'editor-list');

    function renderSectionOrderList() {
      clearNode(secList);
      layoutState.sectionOrder.forEach(function (secId, idx) {
        var isHidden = layoutState.hiddenSections.indexOf(secId) !== -1;
        var row = el('div', 'layout-order-row');
        var info = el('div', 'layout-order-info');
        info.appendChild(el('span', 'layout-order-num tabular-nums', String(idx + 1)));
        info.appendChild(el('strong', '', sectionLabels[secId] || secId));

        var ctrls = el('div', 'layout-order-controls');
        var upBtn = el('button', 'btn btn-secondary btn-compact', '↑ للأعلى');
        upBtn.type = 'button';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', function () {
          if (idx === 0) return;
          var tmp = layoutState.sectionOrder[idx - 1];
          layoutState.sectionOrder[idx - 1] = layoutState.sectionOrder[idx];
          layoutState.sectionOrder[idx] = tmp;
          renderSectionOrderList();
        });

        var downBtn = el('button', 'btn btn-secondary btn-compact', '↓ للأسفل');
        downBtn.type = 'button';
        downBtn.disabled = idx === layoutState.sectionOrder.length - 1;
        downBtn.addEventListener('click', function () {
          if (idx === layoutState.sectionOrder.length - 1) return;
          var tmp = layoutState.sectionOrder[idx + 1];
          layoutState.sectionOrder[idx + 1] = layoutState.sectionOrder[idx];
          layoutState.sectionOrder[idx] = tmp;
          renderSectionOrderList();
        });

        var visBtn = el(
          'button',
          isHidden ? 'btn btn-gold btn-compact' : 'btn btn-secondary btn-compact',
          isHidden ? 'مخفي (اضغط للإظهار)' : 'ظاهر (اضغط للإخفاء)'
        );
        visBtn.type = 'button';
        visBtn.addEventListener('click', function () {
          var pos = layoutState.hiddenSections.indexOf(secId);
          if (pos === -1) layoutState.hiddenSections.push(secId);
          else layoutState.hiddenSections.splice(pos, 1);
          renderSectionOrderList();
        });

        ctrls.appendChild(upBtn);
        ctrls.appendChild(downBtn);
        ctrls.appendChild(visBtn);
        row.appendChild(info);
        row.appendChild(ctrls);
        secList.appendChild(row);
      });
    }

    renderSectionOrderList();
    secCard.appendChild(secList);
    wrap.appendChild(secCard);

    // بطاقة 2: موضع الأعمدة والمظهر العام
    var optCard = el('div', 'admin-card');
    optCard.appendChild(el('h3', 'admin-card-title', 'توزيع الأعمدة والمظهر العام للموقع'));
    var optGrid = el('div', 'editor-grid');

    var sideSelect = el('select', 'field-control');
    [
      { value: 'form_first', label: 'نموذج الأسئلة أولاً ثم النتيجة (الافتراضي)' },
      { value: 'result_first', label: 'لوحة النتيجة أولاً ثم نموذج الأسئلة' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      sideSelect.appendChild(op);
    });
    sideSelect.value = layoutState.calculatorSideOrder || 'form_first';

    var alignSelect = el('select', 'field-control');
    [
      { value: 'right', label: 'محاذاة الترويسة لليمين (الافتراضي)' },
      { value: 'center', label: 'توسيط عنوان الترويسة في المنتصف' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      alignSelect.appendChild(op);
    });
    alignSelect.value = layoutState.headerAlign || 'right';

    var widthSelect = el('select', 'field-control');
    [
      { value: 'compact', label: 'عرض مضغوط (980px)' },
      { value: 'standard', label: 'عرض قياسي متوازن (1180px)' },
      { value: 'wide', label: 'عرض واسع (1320px)' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      widthSelect.appendChild(op);
    });
    widthSelect.value = layoutState.containerWidth || 'standard';

    var wmSelect = el('select', 'field-control');
    [
      { value: 'show', label: 'إظهار العلامة المائية في الخلفية' },
      { value: 'hide', label: 'إخفاء العلامة المائية في الخلفية' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      wmSelect.appendChild(op);
    });
    wmSelect.value = layoutState.showWatermark === false ? 'hide' : 'show';

    var footerLogoSelect = el('select', 'field-control');
    [
      { value: 'show', label: 'إظهار شعارات التذييل السفلية' },
      { value: 'hide', label: 'إخفاء شعارات التذييل السفلية' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      footerLogoSelect.appendChild(op);
    });
    footerLogoSelect.value = layoutState.showFooterLogos === false ? 'hide' : 'show';

    var eligTitleIn = el('input', 'field-control');
    eligTitleIn.type = 'text';
    eligTitleIn.value = data.meta.eligibilityTitle || 'شروط أهلية الطالب';

    optGrid.appendChild(makeFieldGroup('ترتيب عمود الحاسبة والنتائج', sideSelect));
    optGrid.appendChild(makeFieldGroup('محاذاة الترويسة العلوية', alignSelect));
    optGrid.appendChild(makeFieldGroup('عرض حاوية الموقع على الشاشات الكبيرة', widthSelect));
    optGrid.appendChild(makeFieldGroup('العلامة المائية بالخلفية', wmSelect));
    optGrid.appendChild(makeFieldGroup('شعارات أسفل الصفحة', footerLogoSelect));
    optGrid.appendChild(makeFieldGroup('عنوان قسم شروط الأهلية', eligTitleIn));
    optCard.appendChild(optGrid);
    wrap.appendChild(optCard);

    // بطاقة 3: ترتيب وإزاحة أسئلة الحاسبة
    var qCard = el('div', 'admin-card');
    qCard.appendChild(el('h3', 'admin-card-title', 'تقديم وتأخير أسئلة الحاسبة'));
    qCard.appendChild(
      el(
        'p',
        'field-hint',
        'يتم إعادة ترقيم الأسئلة تلقائياً (1، 2، 3...) حسب الترتيب الذي تحدده هنا.'
      )
    );
    var qList = el('div', 'editor-list');

    function renderQuestionOrderList() {
      clearNode(qList);
      layoutState.questionOrder.forEach(function (qId, idx) {
        var row = el('div', 'layout-order-row');
        var info = el('div', 'layout-order-info');
        info.appendChild(el('span', 'layout-order-num tabular-nums', String(idx + 1)));
        info.appendChild(el('strong', '', questionLabels[qId] || qId));

        var ctrls = el('div', 'layout-order-controls');
        var upBtn = el('button', 'btn btn-secondary btn-compact', '↑ تقديم');
        upBtn.type = 'button';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', function () {
          if (idx === 0) return;
          var tmp = layoutState.questionOrder[idx - 1];
          layoutState.questionOrder[idx - 1] = layoutState.questionOrder[idx];
          layoutState.questionOrder[idx] = tmp;
          renderQuestionOrderList();
        });

        var downBtn = el('button', 'btn btn-secondary btn-compact', '↓ تأخير');
        downBtn.type = 'button';
        downBtn.disabled = idx === layoutState.questionOrder.length - 1;
        downBtn.addEventListener('click', function () {
          if (idx === layoutState.questionOrder.length - 1) return;
          var tmp = layoutState.questionOrder[idx + 1];
          layoutState.questionOrder[idx + 1] = layoutState.questionOrder[idx];
          layoutState.questionOrder[idx] = tmp;
          renderQuestionOrderList();
        });

        ctrls.appendChild(upBtn);
        ctrls.appendChild(downBtn);
        row.appendChild(info);
        row.appendChild(ctrls);
        qList.appendChild(row);
      });
    }

    renderQuestionOrderList();
    qCard.appendChild(qList);

    var layoutActions = el('div', 'admin-toolbar');
    var resetOrderBtn = el('button', 'btn btn-secondary', 'استعادة الترتيب الافتراضي');
    resetOrderBtn.type = 'button';
    resetOrderBtn.addEventListener('click', function () {
      layoutState.sectionOrder = ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'];
      layoutState.hiddenSections = [];
      layoutState.questionOrder = defaultQOrder.slice();
      sideSelect.value = 'form_first';
      alignSelect.value = 'right';
      widthSelect.value = 'standard';
      wmSelect.value = 'show';
      footerLogoSelect.value = 'show';
      renderSectionOrderList();
      renderQuestionOrderList();
      showInlineStatus(statusBox, 'تم تجهيز الترتيب الافتراضي. اضغط حفظ لتطبيقه.', false);
    });

    function collectLayoutDraft() {
      var updated = cloneCurrentData();
      updated.meta.eligibilityTitle = eligTitleIn.value.trim() || 'شروط أهلية الطالب';
      updated.layout = {
        sectionOrder: layoutState.sectionOrder.slice(),
        hiddenSections: layoutState.hiddenSections.slice(),
        calculatorSideOrder: sideSelect.value,
        questionOrder: layoutState.questionOrder.slice(),
        headerAlign: alignSelect.value,
        containerWidth: widthSelect.value,
        showWatermark: wmSelect.value !== 'hide',
        showFooterLogos: footerLogoSelect.value !== 'hide',
      };
      return updated;
    }

    var previewLayoutBtn = el('button', 'btn btn-gold', 'عرض تجريبي قبل النشر');
    previewLayoutBtn.type = 'button';
    previewLayoutBtn.addEventListener('click', function () {
      var draft = collectLayoutDraft();
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'ترتيب وتخطيط الموقع',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ ترتيب وتخطيط الموقع وتطبيقه فوراً.',
            'ترتيب وتخطيط الموقع',
            'تعديل ترتيب أقسام وأسئلة ومظهر الموقع من بوابة المالك المخفية'
          );
        },
      });
    });

    var saveLayoutBtn = el('button', 'btn btn-primary', 'حفظ وتطبيق ترتيب وتخطيط الموقع');
    saveLayoutBtn.type = 'button';
    saveLayoutBtn.addEventListener('click', function () {
      persistSuperAdminConfig(
        collectLayoutDraft(),
        statusBox,
        'تم حفظ ترتيب وتخطيط الموقع وتطبيقه فوراً.',
        'ترتيب وتخطيط الموقع',
        'تعديل ترتيب أقسام وأسئلة ومظهر الموقع من بوابة المالك المخفية'
      ).catch(function () {});
    });

    layoutActions.appendChild(resetOrderBtn);
    layoutActions.appendChild(previewLayoutBtn);
    layoutActions.appendChild(saveLayoutBtn);
    qCard.appendChild(layoutActions);
    wrap.appendChild(qCard);

    return wrap;
  }

  function buildRootContactTab() {
    var wrap = el('div', 'admin-section');
    var statusBox = el('div', 'admin-status is-hidden');
    wrap.appendChild(statusBox);

    var data = cloneCurrentData();

    // بطاقة 1: تحديد البريد الإلكتروني المستقبِل وإعدادات النموذج
    var settingsCard = el('div', 'admin-card');
    settingsCard.appendChild(
      el('h3', 'admin-card-title', 'تحديد بريد استقبال رسائل الزوار (خاص بالمالك المخفي فقط)')
    );
    settingsCard.appendChild(
      el(
        'p',
        'field-hint',
        'حدّد هنا البريد الإلكتروني الذي ستصلك عليه رسائل الطلبة والزوار. جميع الرسائل تُرسَل مع وسم وعنوان واضح يبدأ بـ [حاسبة نقاط القروض والمنح] لتمييزها فوراً في بريدك.'
      )
    );

    var showContactSel = el('select', 'field-control');
    [
      { value: 'show', label: 'إظهار قسم مراسلتنا في الصفحة الرئيسية' },
      { value: 'hide', label: 'إخفاء قسم مراسلتنا مؤقتاً' },
    ].forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      showContactSel.appendChild(op);
    });
    showContactSel.value = data.meta.showContactSection === false ? 'hide' : 'show';

    var contactEmailIn = el('input', 'field-control');
    contactEmailIn.type = 'email';
    contactEmailIn.dir = 'ltr';
    contactEmailIn.placeholder = 'example@gmail.com';
    contactEmailIn.value = data.meta.contactEmail || '';

    var sourceTagIn = el('input', 'field-control');
    sourceTagIn.type = 'text';
    sourceTagIn.maxLength = 120;
    sourceTagIn.placeholder = 'حاسبة نقاط القروض والمنح';
    sourceTagIn.value = data.meta.contactSourceTag || 'حاسبة نقاط القروض والمنح';

    var contactTitleIn = el('input', 'field-control');
    contactTitleIn.type = 'text';
    contactTitleIn.maxLength = 140;
    contactTitleIn.value = data.meta.contactTitle || 'راسلنا وأرسل استفسارك';

    var contactSubIn = el('input', 'field-control');
    contactSubIn.type = 'text';
    contactSubIn.maxLength = 300;
    contactSubIn.value =
      data.meta.contactSubtitle ||
      'هل لديك استفسار أو ملاحظة؟ أرسل لنا رسالتك مباشرة مع تحديد وسيلة التواصل للرد عليك.';

    var grid = el('div', 'editor-grid');
    grid.appendChild(
      makeFieldGroup(
        'البريد الإلكتروني المستقبِل للرسائل',
        contactEmailIn,
        'لن يتمكن أي أدمن أو سوبر أدمن آخر من تعديل هذا البريد.'
      )
    );
    grid.appendChild(
      makeFieldGroup(
        'وسم تمييز المصدر في عنوان ومحتوى الرسالة',
        sourceTagIn,
        'يظهر في بداية كل رسالة تصلك حتى تعرف فوراً أنها من حاسبة نقاط القروض والمنح.'
      )
    );
    grid.appendChild(makeFieldGroup('حالة عرض قسم المراسلة', showContactSel));
    grid.appendChild(makeFieldGroup('عنوان القسم', contactTitleIn));
    grid.appendChild(makeFieldGroup('الوصف الفرعي تحت العنوان', contactSubIn));
    settingsCard.appendChild(grid);

    function collectContactDraft() {
      var emailRaw = contactEmailIn.value.trim().toLowerCase();
      if (emailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
        showInlineStatus(statusBox, 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@gmail.com).', true);
        return null;
      }
      var updated = cloneCurrentData();
      updated.meta.contactEmail = emailRaw;
      updated.meta.contactSourceTag = sourceTagIn.value.trim() || 'حاسبة نقاط القروض والمنح';
      updated.meta.showContactSection = showContactSel.value !== 'hide';
      updated.meta.contactTitle = contactTitleIn.value.trim() || 'راسلنا وأرسل استفسارك';
      updated.meta.contactSubtitle = contactSubIn.value.trim();
      return updated;
    }

    var toolbar = el('div', 'admin-toolbar');
    var saveEmailBtn = el('button', 'btn btn-primary', 'حفظ إعدادات البريد وتعميمها');
    saveEmailBtn.type = 'button';
    saveEmailBtn.addEventListener('click', function () {
      var draft = collectContactDraft();
      if (!draft) return;
      persistSuperAdminConfig(
        draft,
        statusBox,
        'تم حفظ إعدادات البريد الإلكتروني وتعميمها بنجاح.',
        'إعدادات البريد والتواصل',
        'تحديث بريد استقبال الرسائل: ' + (draft.meta.contactEmail || 'غير محدد')
      ).catch(function () {});
    });

    var testEmailBtn = el('button', 'btn btn-gold', 'إرسال رسالة تجريبية للبريد الآن');
    testEmailBtn.type = 'button';
    testEmailBtn.addEventListener('click', function () {
      var emailVal = contactEmailIn.value.trim().toLowerCase();
      if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        showInlineStatus(statusBox, 'أدخل بريدك الإلكتروني أولاً قبل إرسال رسالة تجريبية.', true);
        return;
      }
      var tagVal = sourceTagIn.value.trim() || 'حاسبة نقاط القروض والمنح';
      testEmailBtn.disabled = true;
      showInlineStatus(statusBox, 'جارٍ إرسال رسالة تجريبية إلى ' + emailVal + '...', false);
      fetch('https://formsubmit.co/ajax/' + encodeURIComponent(emailVal), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: '✅ [' + tagVal + '] رسالة تجريبية لتفعيل استقبال الرسائل',
          المصدر: tagVal + ' (رسالة اختبار من المالك المخفي)',
          تنبيه_المصدر: 'إذا وصلتك هذه الرسالة فهذا يؤكد أن جميع رسائل ' + tagVal + ' ستصلك بهذا التمييز الواضح.',
          المرسل: 'لوحة المالك المخفي',
          _template: 'table',
          _captcha: 'false',
        }),
      })
        .then(function (r) {
          return r.json().catch(function () {
            return {};
          });
        })
        .then(function (json) {
          testEmailBtn.disabled = false;
          var rawMsg = String((json && json.message) || '');
          if (/activate|confirm/i.test(rawMsg)) {
            showInlineStatus(
              statusBox,
              'تم إرسال رسالة تفعيل لمرة واحدة إلى (' + emailVal + '). يرجى فتح بريدك والضغط على رابط التفعيل لتصلك جميع الرسائل مباشرة في صندوق الوارد!',
              false
            );
          } else if (json && (json.success === 'true' || json.success === true)) {
            showInlineStatus(
              statusBox,
              'تم إرسال الرسالة التجريبية إلى (' + emailVal + ') بنجاح مع وسم [' + tagVal + ']!',
              false
            );
          } else {
            showInlineStatus(
              statusBox,
              'تم إرسال الطلب إلى خدمة البريد. تفقد صندوق الوارد أو الرسائل غير المرغوب فيها في (' + emailVal + ').',
              false
            );
          }
        })
        .catch(function () {
          testEmailBtn.disabled = false;
          showInlineStatus(
            statusBox,
            'تعذر الاتصال بخدمة البريد المباشر من المتصفح حالياً، لكن جميع رسائل الزوار تُحفظ تلقائياً في صندوق الرسائل أدناه.',
            true
          );
        });
    });

    var previewContactBtn = el('button', 'btn btn-secondary', 'عرض تجريبي قبل النشر');
    previewContactBtn.type = 'button';
    previewContactBtn.addEventListener('click', function () {
      var draft = collectContactDraft();
      if (!draft) return;
      enterDraftPreviewMode(draft, {
        hasPendingEdits: true,
        sectionName: 'قسم مراسلتنا والبريد',
        statusBox: statusBox,
        onPublish: function () {
          return persistSuperAdminConfig(
            draft,
            statusBox,
            'تم حفظ إعدادات البريد الإلكتروني وتعميمها بنجاح.',
            'إعدادات البريد والتواصل',
            'تحديث بريد استقبال الرسائل: ' + (draft.meta.contactEmail || 'غير محدد')
          );
        },
      });
    });

    toolbar.appendChild(saveEmailBtn);
    toolbar.appendChild(testEmailBtn);
    toolbar.appendChild(previewContactBtn);
    settingsCard.appendChild(toolbar);
    wrap.appendChild(settingsCard);

    // بطاقة 2: صندوق الرسائل الواردة المحفوظة للمالك المخفي
    var inboxCard = el('div', 'admin-card');
    inboxCard.appendChild(el('h3', 'admin-card-title', 'صندوق الرسائل الواردة من الزوار'));
    inboxCard.appendChild(
      el(
        'p',
        'field-hint',
        'تُحفظ هنا نسخة من كل رسالة يرسلها الطالب أو الزائر مع توضيح المصدر والبيانات، وتظهر حصراً للمالك المخفي.'
      )
    );

    var inboxToolbar = el('div', 'admin-toolbar');
    var refreshInboxBtn = el('button', 'btn btn-secondary btn-compact', 'تحديث صندوق الرسائل');
    refreshInboxBtn.type = 'button';
    inboxToolbar.appendChild(refreshInboxBtn);
    inboxCard.appendChild(inboxToolbar);

    var inboxBody = el('div', 'audit-log-list');
    inboxCard.appendChild(inboxBody);
    wrap.appendChild(inboxCard);

    function loadInboxMessages() {
      clearNode(inboxBody);
      inboxBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل الرسائل الواردة...'));
      if (!window.GRANTS_FIREBASE || typeof window.GRANTS_FIREBASE.fetchContactMessages !== 'function') {
        clearNode(inboxBody);
        inboxBody.appendChild(el('p', 'field-hint', 'ميزة الصندوق غير متاحة حالياً.'));
        return;
      }
      window.GRANTS_FIREBASE.fetchContactMessages()
        .then(function (msgs) {
          clearNode(inboxBody);
          if (!msgs.length) {
            inboxBody.appendChild(el('p', 'field-hint', 'لا توجد رسائل واردة حتى الآن.'));
            return;
          }
          msgs.forEach(function (m) {
            var item = el('div', 'audit-log-item');
            var top = el('div', 'audit-log-top');
            var titleLeft = el(
              'span',
              'audit-log-actor',
              (m.senderName || 'زائر') + (m.subject ? ' — ' + m.subject : '')
            );
            var statusLabel = m.status === 'read' ? 'مقروءة' : 'رسالة جديدة';
            var metaRight = el(
              'span',
              'audit-log-meta',
              '[' + (m.sourceTag || 'حاسبة نقاط القروض والمنح') + '] • ' +
                statusLabel +
                ' • ' +
                formatAuditTimestamp(m.createdAt)
            );
            top.appendChild(titleLeft);
            top.appendChild(metaRight);
            item.appendChild(top);

            if (m.senderContact || m.targetEmail) {
              var contactLine = el(
                'p',
                'audit-log-meta',
                'وسيلة التواصل: ' +
                  (m.senderContact || 'غير مرفقة') +
                  (m.targetEmail ? '  |  البريد المستقبِل: ' + m.targetEmail : '')
              );
              item.appendChild(contactLine);
            }

            item.appendChild(el('p', 'audit-log-summary', m.message || ''));

            var rowBtns = el('div', 'layout-order-controls');
            var nextStatus = m.status === 'read' ? 'new' : 'read';
            var toggleReadBtn = el(
              'button',
              'btn btn-secondary btn-compact',
              m.status === 'read' ? 'تحديد كجديدة' : 'تحديد كمقروءة'
            );
            toggleReadBtn.type = 'button';
            toggleReadBtn.addEventListener('click', function () {
              toggleReadBtn.disabled = true;
              window.GRANTS_FIREBASE.updateContactMessageStatus(m.msgId, nextStatus)
                .then(loadInboxMessages)
                .catch(function (err) {
                  toggleReadBtn.disabled = false;
                  showInlineStatus(statusBox, formatFriendlySaveError(err), true);
                });
            });
            rowBtns.appendChild(toggleReadBtn);

            if (m.senderContact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(m.senderContact).trim())) {
              var replyLink = el('a', 'btn btn-gold btn-compact', 'الرد عبر البريد');
              replyLink.href =
                'mailto:' +
                encodeURIComponent(String(m.senderContact).trim()) +
                '?subject=' +
                encodeURIComponent('رد من [' + (m.sourceTag || 'حاسبة نقاط القروض والمنح') + ']');
              rowBtns.appendChild(replyLink);
            }

            var delMsgBtn = el('button', 'btn btn-danger btn-compact', 'حذف');
            delMsgBtn.type = 'button';
            delMsgBtn.addEventListener('click', function () {
              delMsgBtn.disabled = true;
              window.GRANTS_FIREBASE.deleteContactMessage(m.msgId)
                .then(loadInboxMessages)
                .catch(function (err) {
                  delMsgBtn.disabled = false;
                  showInlineStatus(statusBox, formatFriendlySaveError(err), true);
                });
            });
            rowBtns.appendChild(delMsgBtn);
            item.appendChild(rowBtns);
            inboxBody.appendChild(item);
          });
        })
        .catch(function (err) {
          clearNode(inboxBody);
          inboxBody.appendChild(el('p', 'field-error', formatFriendlySaveError(err)));
        });
    }

    refreshInboxBtn.addEventListener('click', loadInboxMessages);
    loadInboxMessages();

    return wrap;
  }

  function buildEmergencyControlTab() {
    var wrap = el('div', 'admin-section');
    var statusBox = el('div', 'admin-status is-hidden');
    wrap.appendChild(statusBox);

    var emergencyCard = el('div', 'admin-card');
    emergencyCard.appendChild(el('h3', 'admin-card-title', 'التحكم الطارئ وإغلاق الحماية الفوري'));
    emergencyCard.appendChild(
      el(
        'p',
        'field-hint',
        'هذه اللوحة مخفية تماماً ولا يظهر وجودها لأي أدمن أو سوبر أدمن. في حال اشتبهت بدخول غير مصرح به للوحة السوبر أدمن يمكنك تجميد كل حسابات الإدارة بضغطة واحدة فوراً.'
      )
    );

    var controlsBody = el('div', 'editor-list');
    controlsBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل حالة الطوارئ الحالية...'));
    emergencyCard.appendChild(controlsBody);
    wrap.appendChild(emergencyCard);

    function renderEmergencyControls() {
      window.GRANTS_FIREBASE.loadEmergencyState()
        .then(function (st) {
          clearNode(controlsBody);

          var freezeBox = el('div', 'editor-subbox');
          freezeBox.appendChild(
            el(
              'strong',
              '',
              st.freezeSuperAdmins
                ? 'حالة لوحات الأدمن والسوبر أدمن: مجمّدة حالياً (مقفلة على الجميع عداك)'
                : 'حالة لوحات الأدمن والسوبر أدمن: نشطة وتعمل بشكل طبيعي'
            )
          );
          freezeBox.appendChild(
            el(
              'p',
              'field-hint',
              'عند التجميد، تمنع قواعد قاعدة البيانات أي أدمن أو سوبر أدمن من قراءة أو تعديل أي بيانات فوراً.'
            )
          );
          var toggleFreezeBtn = el(
            'button',
            st.freezeSuperAdmins ? 'btn btn-gold' : 'btn btn-danger',
            st.freezeSuperAdmins
              ? 'إلغاء التجميد وإعادة تشغيل لوحة السوبر أدمن'
              : 'تجميد فوري لكل حسابات الأدمن والسوبر أدمن'
          );
          toggleFreezeBtn.type = 'button';
          toggleFreezeBtn.addEventListener('click', function () {
            toggleFreezeBtn.disabled = true;
            var nextFreeze = !st.freezeSuperAdmins;
            window.GRANTS_FIREBASE.saveEmergencyState({
              freezeSuperAdmins: nextFreeze,
              siteMaintenanceMode: st.siteMaintenanceMode,
              maintenanceMessage: st.maintenanceMessage,
            })
              .then(function () {
                logAdminAction(
                  'emergency_freeze',
                  'التحكم الطارئ',
                  nextFreeze
                    ? 'تفعيل التجميد الطارئ لجميع حسابات الأدمن والسوبر أدمن'
                    : 'إلغاء التجميد الطارئ وإعادة تفعيل لوحة الإدارة'
                );
                showInlineStatus(
                  statusBox,
                  nextFreeze
                    ? 'تم تجميد جميع حسابات الأدمن والسوبر أدمن فوراً.'
                    : 'تم إلغاء التجميد وإعادة تفعيل الصلاحيات.',
                  false
                );
                renderEmergencyControls();
              })
              .catch(function (err) {
                toggleFreezeBtn.disabled = false;
                showInlineStatus(statusBox, 'تعذر تحديث الحالة: ' + (err.message || ''), true);
              });
          });
          freezeBox.appendChild(toggleFreezeBtn);
          controlsBody.appendChild(freezeBox);

          var sessionWipeBox = el('div', 'editor-subbox');
          sessionWipeBox.appendChild(
            el('strong', '', 'إيقاف كل الجلسات وشطب كلمات المرور (دون حذف الحسابات)')
          );
          sessionWipeBox.appendChild(
            el(
              'p',
              'field-hint',
              'يُبقي جميع حسابات الأدمن والسوبر أدمن مسجلة في القائمة دون حذفها، لكنه يطرد كل الجلسات المفتوحة فوراً ويمنع الدخول بكلمات المرور السابقة حتى تعيد تفعيلها من تبويب «التحكم بكل الأدمن».'
            )
          );
          var sessionWipeActions = el('div', 'admin-toolbar');
          var killSessionsBtn = el(
            'button',
            'btn btn-gold',
            'إيقاف كل الجلسات النشطة فوراً'
          );
          killSessionsBtn.type = 'button';
          killSessionsBtn.addEventListener('click', function () {
            killSessionsBtn.disabled = true;
            window.GRANTS_FIREBASE.revokeAllStaffSessionsAndWipePasswords({
              wipePasswords: false,
              alsoFreeze: false,
            })
              .then(function (res) {
                killSessionsBtn.disabled = false;
                showInlineStatus(
                  statusBox,
                  'تم إيقاف جميع الجلسات النشطة فوراً (' + (res ? res.affectedCount : 0) + ' حساب) دون حذف أي مستخدم.',
                  false
                );
                renderEmergencyControls();
              })
              .catch(function (err) {
                killSessionsBtn.disabled = false;
                showInlineStatus(statusBox, 'تعذر الإيقاف: ' + (err.message || ''), true);
              });
          });

          var wipeConfirmPending = false;
          var wipeAllPassBtn = el(
            'button',
            'btn btn-danger',
            'إيقاف كل الجلسات + شطب كلمات مرور الجميع'
          );
          wipeAllPassBtn.type = 'button';
          wipeAllPassBtn.addEventListener('click', function () {
            if (!wipeConfirmPending) {
              wipeConfirmPending = true;
              wipeAllPassBtn.textContent = 'اضغط مرة أخرى لتأكيد إيقاف الجلسات وشطب كلمات المرور';
              return;
            }
            wipeAllPassBtn.disabled = true;
            window.GRANTS_FIREBASE.revokeAllStaffSessionsAndWipePasswords({
              wipePasswords: true,
              alsoFreeze: false,
            })
              .then(function (res) {
                showInlineStatus(
                  statusBox,
                  'تم إيقاف كل الجلسات وشطب صلاحية كلمات مرور (' + (res ? res.affectedCount : 0) + ') حساب مع بقاء الحسابات دون حذف.',
                  false
                );
                renderEmergencyControls();
              })
              .catch(function (err) {
                wipeAllPassBtn.disabled = false;
                wipeConfirmPending = false;
                wipeAllPassBtn.textContent = 'إيقاف كل الجلسات + شطب كلمات مرور الجميع';
                showInlineStatus(statusBox, 'تعذر التنفيذ: ' + (err.message || ''), true);
              });
          });

          sessionWipeActions.appendChild(killSessionsBtn);
          sessionWipeActions.appendChild(wipeAllPassBtn);
          sessionWipeBox.appendChild(sessionWipeActions);
          controlsBody.appendChild(sessionWipeBox);

          var maintBox = el('div', 'editor-subbox');
          maintBox.appendChild(
            el(
              'strong',
              '',
              st.siteMaintenanceMode
                ? 'وضع صيانة الموقع العام: مفعّل (الحاسبة متوقفة مؤقتاً للطلاب)'
                : 'وضع صيانة الموقع العام: متوقف (الحاسبة تعمل بشكل طبيعي للطلاب)'
            )
          );
          var msgIn = el('textarea', 'field-control');
          msgIn.rows = 2;
          msgIn.value = st.maintenanceMessage || '';
          maintBox.appendChild(makeFieldGroup('رسالة الصيانة للطلاب (عند التفعيل)', msgIn));

          var maintActions = el('div', 'admin-toolbar');
          var toggleMaintBtn = el(
            'button',
            st.siteMaintenanceMode ? 'btn btn-gold' : 'btn btn-secondary',
            st.siteMaintenanceMode ? 'إعادة تشغيل الحاسبة للطلاب' : 'تفعيل وضع الصيانة المؤقت للطلاب'
          );
          toggleMaintBtn.type = 'button';
          toggleMaintBtn.addEventListener('click', function () {
            toggleMaintBtn.disabled = true;
            var nextMaint = !st.siteMaintenanceMode;
            var nextMsg =
              msgIn.value.trim() || 'الموقع قيد الصيانة الطارئة حالياً، يرجى العودة لاحقاً.';
            window.GRANTS_FIREBASE.saveEmergencyState({
              freezeSuperAdmins: st.freezeSuperAdmins,
              siteMaintenanceMode: nextMaint,
              maintenanceMessage: nextMsg,
            })
              .then(function () {
                if (typeof window.APPLY_MAINTENANCE_STATE === 'function') {
                  window.APPLY_MAINTENANCE_STATE({
                    siteMaintenanceMode: nextMaint,
                    maintenanceMessage: nextMsg,
                  });
                }
                logAdminAction(
                  'emergency_maintenance',
                  'التحكم الطارئ',
                  nextMaint ? 'تفعيل وضع الصيانة الطارئة للموقع' : 'إعادة تشغيل الموقع العام للطلاب'
                );
                showInlineStatus(
                  statusBox,
                  nextMaint ? 'تم تفعيل وضع الصيانة المؤقت.' : 'تمت إعادة تشغيل الموقع للطلاب.',
                  false
                );
                renderEmergencyControls();
              })
              .catch(function (err) {
                toggleMaintBtn.disabled = false;
                showInlineStatus(statusBox, 'تعذر التحديث: ' + (err.message || ''), true);
              });
          });
          maintActions.appendChild(toggleMaintBtn);
          maintBox.appendChild(maintActions);
          controlsBody.appendChild(maintBox);

          var snapBox = el('div', 'editor-subbox');
          snapBox.appendChild(el('strong', '', 'حفظ نسخة احتياطية يدوية الآن + تصدير شامل'));
          var snapNoteIn = el('input', 'field-control');
          snapNoteIn.type = 'text';
          snapNoteIn.placeholder = 'اكتب وصفاً اختيارياً لهذه النسخة (مثال: قبل إطلاق الفصل الدراسي)';
          snapBox.appendChild(makeFieldGroup('ملاحظة النسخة الاحتياطية', snapNoteIn));

          var snapActions = el('div', 'admin-toolbar');
          var manualSnapBtn = el('button', 'btn btn-primary', 'حفظ نسخة احتياطية يدوية الآن');
          manualSnapBtn.type = 'button';
          manualSnapBtn.addEventListener('click', function () {
            manualSnapBtn.disabled = true;
            var note = snapNoteIn.value.trim() || 'نسخة طوارئ يدوية محفوظة بواسطة المالك';
            window.GRANTS_FIREBASE.saveManualEmergencySnapshot(window.GRANTS_CALCULATOR_DATA, note)
              .then(function () {
                manualSnapBtn.disabled = false;
                snapNoteIn.value = '';
                showInlineStatus(
                  statusBox,
                  'تم حفظ النسخة الاحتياطية الكاملة في قاعدة البيانات بنجاح.',
                  false
                );
              })
              .catch(function (err) {
                manualSnapBtn.disabled = false;
                showInlineStatus(statusBox, 'تعذر الحفظ: ' + (err.message || ''), true);
              });
          });

          var downloadJsonBtn = el('button', 'btn btn-gold', 'تنزيل نسخة احتياطية كاملة (JSON)');
          downloadJsonBtn.type = 'button';
          downloadJsonBtn.addEventListener('click', function () {
            var blob = new Blob([JSON.stringify(window.GRANTS_CALCULATOR_DATA, null, 2)], {
              type: 'application/json;charset=utf-8',
            });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'grants-full-backup-' + new Date().toISOString().slice(0, 10) + '.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () {
              URL.revokeObjectURL(url);
            }, 500);
          });

          snapActions.appendChild(manualSnapBtn);
          snapActions.appendChild(downloadJsonBtn);
          snapBox.appendChild(snapActions);
          controlsBody.appendChild(snapBox);

          // إدارة حساب المالك المخفي وتغيير كلمة المرور أو إعادة ضبطه
          var rootAccountBox = el('div', 'editor-subbox');
          rootAccountBox.appendChild(
            el('strong', '', 'كلمة مرور المالك المخفي أو إعادة ضبط الحساب')
          );
          rootAccountBox.appendChild(
            el(
              'p',
              'field-hint',
              'يمكنك تغيير كلمة مرور المالك المخفي مباشرة هنا، أو حذف بيانات الدخول الحالية للعودة لشاشة إنشاء اسم وكلمة مرور جديدة.'
            )
          );
          var rootCurPassField = makePasswordField('كلمة المرور الحالية للمالك', 'current-password');
          var rootNewPass1Field = makePasswordField('كلمة المرور الجديدة (8 خانات فأكثر)', 'new-password');
          var rootNewPass2Field = makePasswordField('تأكيد كلمة المرور الجديدة', 'new-password');
          rootAccountBox.appendChild(makeFieldGroup('كلمة المرور الحالية', rootCurPassField.wrap));
          rootAccountBox.appendChild(makeFieldGroup('كلمة المرور الجديدة', rootNewPass1Field.wrap));
          rootAccountBox.appendChild(makeFieldGroup('تأكيد كلمة المرور الجديدة', rootNewPass2Field.wrap));

          var rootAccActions = el('div', 'admin-toolbar');
          var changeRootPassBtn = el('button', 'btn btn-secondary', 'تغيير كلمة مرور المالك');
          changeRootPassBtn.type = 'button';
          changeRootPassBtn.addEventListener('click', function () {
            var curPw = rootCurPassField.input.value;
            var nw1 = rootNewPass1Field.input.value;
            var nw2 = rootNewPass2Field.input.value;
            if (!curPw || nw1.length < 8) {
              showInlineStatus(statusBox, 'أدخل كلمة المرور الحالية وكلمة مرور جديدة لا تقل عن 8 خانات.', true);
              return;
            }
            if (nw1 !== nw2) {
              showInlineStatus(statusBox, 'كلمتا المرور الجديدتان غير متطابقتين.', true);
              return;
            }
            changeRootPassBtn.disabled = true;
            window.GRANTS_FIREBASE.reauthenticateCurrentUser(curPw)
              .then(function () {
                return window.GRANTS_FIREBASE.changeMyPassword(nw1);
              })
              .then(function () {
                changeRootPassBtn.disabled = false;
                rootCurPassField.input.value = '';
                rootNewPass1Field.input.value = '';
                rootNewPass2Field.input.value = '';
                logAdminAction('password_change', 'حساب المالك', 'تم تحديث كلمة مرور المالك المخفي بنجاح');
                showInlineStatus(statusBox, 'تم تحديث كلمة مرور المالك المخفي بنجاح.', false);
              })
              .catch(function (err) {
                changeRootPassBtn.disabled = false;
                showInlineStatus(
                  statusBox,
                  window.GRANTS_FIREBASE.formatAuthErrorArabic(err),
                  true
                );
              });
          });

          var resetSlotConfirm = false;
          var resetRootSlotBtn = el(
            'button',
            'btn btn-danger',
            'حذف بيانات الدخول الحالية لإعادة ضبط حساب المالك'
          );
          resetRootSlotBtn.type = 'button';
          resetRootSlotBtn.addEventListener('click', function () {
            if (!resetSlotConfirm) {
              resetSlotConfirm = true;
              resetRootSlotBtn.textContent = 'اضغط مرة أخرى لتأكيد حذف دخول المالك وإعادة التهيئة';
              return;
            }
            resetRootSlotBtn.disabled = true;
            window.GRANTS_FIREBASE.resetRootAccountSlot()
              .then(function () {
                isRootBootstrapped = false;
                rootBootstrapChecked = true;
                currentUser = null;
                currentRole = null;
                currentUsername = '';
                renderPortalView();
              })
              .catch(function (err) {
                resetRootSlotBtn.disabled = false;
                resetSlotConfirm = false;
                resetRootSlotBtn.textContent = 'حذف بيانات الدخول الحالية لإعادة ضبط حساب المالك';
                showInlineStatus(statusBox, 'تعذر إعادة الضبط: ' + formatFriendlySaveError(err), true);
              });
          });

          rootAccActions.appendChild(changeRootPassBtn);
          rootAccActions.appendChild(resetRootSlotBtn);
          rootAccountBox.appendChild(rootAccActions);
          controlsBody.appendChild(rootAccountBox);
        })
        .catch(function (err) {
          clearNode(controlsBody);
          controlsBody.appendChild(
            el('p', 'field-error', 'تعذر تحميل حالة الطوارئ: ' + (err.message || ''))
          );
        });
    }

    renderEmergencyControls();
    return wrap;
  }

  function buildAuditAndSnapshotsTab() {
    var wrap = el('div', 'admin-section');
    var statusBox = el('div', 'admin-status is-hidden');

    var toolbar = el('div', 'admin-toolbar');
    var refreshBtn = el('button', 'btn btn-secondary', 'تحديث سجل التعديلات والنسخ');
    refreshBtn.type = 'button';
    toolbar.appendChild(refreshBtn);
    wrap.appendChild(toolbar);
    wrap.appendChild(statusBox);

    var isRoot = currentRole === 'root_admin';
    var rootLogsCard = null;
    var rootLogsBody = null;
    if (isRoot) {
      rootLogsCard = el('div', 'admin-card');
      rootLogsCard.appendChild(el('h3', 'admin-card-title', 'سجل إجراءات المالك والطوارئ (سري)'));
      rootLogsBody = el('div', 'audit-log-list');
      rootLogsCard.appendChild(rootLogsBody);
      wrap.appendChild(rootLogsCard);
    }

    var logsCard = el('div', 'admin-card');
    logsCard.appendChild(el('h3', 'admin-card-title', 'سجل تعديلات الإدارة (من عدّل وماذا تم تعديله)'));
    var logsBody = el('div', 'audit-log-list');
    logsCard.appendChild(logsBody);

    var accessCard = el('div', 'admin-card');
    accessCard.appendChild(
      el('h3', 'admin-card-title', 'سجل دخول بوابة الإدارة (الأدمن المسجّل ونوع جهازه)')
    );
    accessCard.appendChild(
      el(
        'p',
        'field-hint',
        'يسجّل هذا الجدول عمليات الدخول الموثّقة لحسابات الأدمن والسوبر أدمن مع نوع الجهاز والمتصفح فقط (تمت إزالة التحقق بالموقع الجغرافي نهائياً).'
      )
    );
    var accessToolbar = el('div', 'admin-toolbar');
    var clearGeoLogsBtn = el('button', 'btn btn-danger btn-compact is-hidden', 'حذف سجلات الموقع القديمة');
    clearGeoLogsBtn.type = 'button';
    var clearAllAccessBtn = el('button', 'btn btn-secondary btn-compact', 'تنظيف كل سجل الأجهزة');
    clearAllAccessBtn.type = 'button';
    accessToolbar.appendChild(clearGeoLogsBtn);
    accessToolbar.appendChild(clearAllAccessBtn);
    accessCard.appendChild(accessToolbar);
    var accessBody = el('div', 'audit-log-list');
    accessCard.appendChild(accessBody);

    var snapshotsCard = el('div', 'admin-card');
    snapshotsCard.appendChild(
      el('h3', 'admin-card-title', 'النسخ الاحتياطية المحفوظة (نسخة ما قبل كل تعديل + استعادة)')
    );
    snapshotsCard.appendChild(
      el(
        'p',
        'field-hint',
        'تُحفظ هنا نسخة كاملة مما قبل أي تعديل أو حذف أو استعادة ينفّذه السوبر أدمن أو المالك، وتتوفر إمكانية استعادة فورية لأي نسخة.'
      )
    );
    var snapManualToolbar = el('div', 'admin-toolbar');
    var saveManualSnapBtn = el('button', 'btn btn-gold btn-compact', 'حفظ نسخة احتياطية يدوية للإعدادات الآن');
    saveManualSnapBtn.type = 'button';
    snapManualToolbar.appendChild(saveManualSnapBtn);
    snapshotsCard.appendChild(snapManualToolbar);
    var snapshotsBody = el('div', 'editor-list');
    snapshotsCard.appendChild(snapshotsBody);

    var analyticsBackupsCard = null;
    var analyticsBackupsBody = null;
    if (isRoot) {
      analyticsBackupsCard = el('div', 'admin-card');
      analyticsBackupsCard.appendChild(
        el('h3', 'admin-card-title', 'النسخ الاحتياطية للتحليلات والإحصائيات (محفوظة عند التصفير)')
      );
      analyticsBackupsCard.appendChild(
        el(
          'p',
          'field-hint',
          'تُحفظ هنا تلقائياً نسخة كاملة من التحليلات وتفاصيلها وفترتها الزمنية قبل أي عملية مسح من السوبر أدمن، ويمكنك استرجاعها إلى التحليلات في أي وقت.'
        )
      );
      analyticsBackupsBody = el('div', 'editor-list');
      analyticsBackupsCard.appendChild(analyticsBackupsBody);
      wrap.appendChild(analyticsBackupsCard);
    }

    wrap.appendChild(accessCard);
    wrap.appendChild(logsCard);
    wrap.appendChild(snapshotsCard);

    if (typeof window.GRANTS_FIREBASE.deleteAdminAccessLogs === 'function') {
      clearGeoLogsBtn.addEventListener('click', function () {
        clearGeoLogsBtn.disabled = true;
        window.GRANTS_FIREBASE.deleteAdminAccessLogs('location_only')
          .then(function (cnt) {
            clearGeoLogsBtn.disabled = false;
            showInlineStatus(
              statusBox,
              cnt > 0
                ? 'تم حذف (' + cnt + ') من سجلات الموقع الجغرافي القديمة بنجاح.'
                : 'لا توجد سجلات موقع قديمة لحذفها.',
              false
            );
            loadAuditAndSnapshots();
          })
          .catch(function (err) {
            clearGeoLogsBtn.disabled = false;
            showInlineStatus(statusBox, 'تعذر الحذف: ' + formatFriendlySaveError(err), true);
          });
      });

      var confirmClearAccess = false;
      clearAllAccessBtn.addEventListener('click', function () {
        if (!confirmClearAccess) {
          confirmClearAccess = true;
          clearAllAccessBtn.textContent = 'اضغط مرة أخرى لتأكيد مسح سجل الأجهزة';
          clearAllAccessBtn.className = 'btn btn-danger btn-compact';
          return;
        }
        clearAllAccessBtn.disabled = true;
        window.GRANTS_FIREBASE.deleteAdminAccessLogs('all')
          .then(function (cnt) {
            confirmClearAccess = false;
            clearAllAccessBtn.disabled = false;
            clearAllAccessBtn.className = 'btn btn-secondary btn-compact';
            clearAllAccessBtn.textContent = 'تنظيف كل سجل الأجهزة';
            showInlineStatus(statusBox, 'تم تنظيف (' + cnt + ') سجل دخول بنجاح.', false);
            loadAuditAndSnapshots();
          })
          .catch(function (err) {
            clearAllAccessBtn.disabled = false;
            confirmClearAccess = false;
            showInlineStatus(statusBox, 'تعذر المسح: ' + formatFriendlySaveError(err), true);
          });
      });
    }

    saveManualSnapBtn.addEventListener('click', function () {
      saveManualSnapBtn.disabled = true;
      var currentCfg = cloneCurrentData();
      window.GRANTS_CONFIG_STORE.saveOverrides(currentCfg, {
        actionType: 'config_update',
        section: 'نسخة يدوية قبل التعديل',
        summary: 'نسخة احتياطية يدوية للإعدادات الحالية قبل إجراء تعديلات جديدة',
        isRootActor: isRoot,
      })
        .then(function () {
          saveManualSnapBtn.disabled = false;
          showInlineStatus(statusBox, 'تم حفظ نسخة احتياطية كاملة للإعدادات بنجاح.', false);
          loadAuditAndSnapshots();
        })
        .catch(function (err) {
          saveManualSnapBtn.disabled = false;
          showInlineStatus(statusBox, 'تعذر الحفظ: ' + formatFriendlySaveError(err), true);
        });
    });

    function loadAuditAndSnapshots() {
      clearNode(logsBody);
      clearNode(accessBody);
      clearNode(snapshotsBody);
      logsBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل سجل التعديلات...'));
      accessBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل سجل الأجهزة...'));
      snapshotsBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل النسخ الاحتياطية...'));
      if (isRoot && rootLogsBody) {
        clearNode(rootLogsBody);
        rootLogsBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل سجل الطوارئ...'));
      }
      if (isRoot && analyticsBackupsBody) {
        clearNode(analyticsBackupsBody);
        analyticsBackupsBody.appendChild(el('p', 'field-hint', 'جارٍ تحميل نسخ التحليلات المحفوظة...'));
      }

      var promises = [
        window.GRANTS_FIREBASE.fetchAdminAuditLogs(),
        window.GRANTS_FIREBASE.fetchConfigSnapshots(),
        typeof window.GRANTS_FIREBASE.fetchAdminAccessLogs === 'function'
          ? window.GRANTS_FIREBASE.fetchAdminAccessLogs()
          : Promise.resolve([]),
      ];
      if (isRoot) {
        promises.push(
          typeof window.GRANTS_FIREBASE.fetchRootAuditLogs === 'function'
            ? window.GRANTS_FIREBASE.fetchRootAuditLogs()
            : Promise.resolve([])
        );
        promises.push(
          typeof window.GRANTS_FIREBASE.fetchAnalyticsSnapshots === 'function'
            ? window.GRANTS_FIREBASE.fetchAnalyticsSnapshots()
            : Promise.resolve([])
        );
      }

      Promise.all(promises)
        .then(function (results) {
          var logs = results[0] || [];
          var snapshots = results[1] || [];
          var accessLogs = results[2] || [];
          var rootLogs = results[3] || [];
          var analyticsSnapshots = results[4] || [];

          if (isRoot && rootLogsBody) {
            clearNode(rootLogsBody);
            if (!rootLogs.length) {
              rootLogsBody.appendChild(el('p', 'field-hint', 'لا توجد إجراءات طوارئ مسجلة بعد.'));
            } else {
              rootLogs.forEach(function (entry) {
                var item = el('div', 'audit-log-item');
                var top = el('div', 'audit-log-top');
                top.appendChild(
                  el('span', 'audit-log-actor', 'بوابة الطوارئ · القسم: ' + (entry.section || ''))
                );
                top.appendChild(
                  el('span', 'audit-log-meta tabular-nums', formatTimestamp(entry.createdAtIso))
                );
                item.appendChild(top);
                item.appendChild(el('p', 'audit-log-summary', entry.summary || ''));
                rootLogsBody.appendChild(item);
              });
            }
          }

          if (isRoot && analyticsBackupsBody) {
            clearNode(analyticsBackupsBody);
            if (!analyticsSnapshots.length) {
              analyticsBackupsBody.appendChild(
                el('p', 'field-hint', 'لا توجد نسخ احتياطية للتحليلات محفوظة حتى الآن.')
              );
            } else {
              analyticsSnapshots.forEach(function (asnap) {
                var row = el('div', 'snapshot-row');
                var info = el('div', 'snapshot-info');
                var sm = asnap.summary || {};
                var topGov = sortedEntries(sm.byGovernorate || {}, 2)
                  .map(function (g) {
                    return g.label + ' (' + g.count + ')';
                  })
                  .join('، ');
                var topInst = sortedEntries(sm.byInstitution || {}, 2)
                  .map(function (i) {
                    return i.label + ' (' + i.count + ')';
                  })
                  .join('، ');

                info.appendChild(
                  el(
                    'strong',
                    'audit-log-actor',
                    (asnap.reason || 'نسخة تحليلات') + ' — ' + formatTimestamp(asnap.createdAtIso)
                  )
                );
                info.appendChild(
                  el(
                    'span',
                    'audit-log-meta tabular-nums',
                    'الفترة: ' +
                      formatTimestamp(asnap.periodStartIso) +
                      ' ← ' +
                      formatTimestamp(asnap.periodEndIso) +
                      ' · بواسطة: ' +
                      (asnap.actorUsername === 'system_backup' ? 'المالك' : asnap.actorUsername || '')
                  )
                );
                info.appendChild(
                  el(
                    'span',
                    'audit-log-meta tabular-nums',
                    'الزيارات: ' +
                      (sm.totalVisits || 0) +
                      ' · العمليات الناجحة: ' +
                      (sm.successfulCalculations || 0) +
                      ' · الأحداث القابلة للاستعادة: ' +
                      (asnap.eventCount || 0)
                  )
                );
                if (topGov || topInst) {
                  info.appendChild(
                    el(
                      'span',
                      'audit-log-meta',
                      (topInst ? 'أبرز المؤسسات: ' + topInst : '') +
                        (topGov ? (topInst ? ' · ' : '') + 'المحافظات: ' + topGov : '')
                    )
                  );
                }

                var confirmRestoreAna = false;
                var restoreAnaBtn = el('button', 'btn btn-secondary', 'استعادة هذه النسخة');
                restoreAnaBtn.type = 'button';
                restoreAnaBtn.addEventListener('click', function () {
                  if (!Array.isArray(asnap.eventsBackup) || !asnap.eventsBackup.length) {
                    showInlineStatus(
                      statusBox,
                      'هذه النسخة تحتوي على ملخص رقمي فقط (0 أحداث خام مسجلة في وقتها).',
                      true
                    );
                    return;
                  }
                  if (!confirmRestoreAna) {
                    confirmRestoreAna = true;
                    restoreAnaBtn.textContent = 'اضغط للتأكيد واسترجاع الأحداث';
                    restoreAnaBtn.className = 'btn btn-gold';
                    return;
                  }
                  restoreAnaBtn.disabled = true;
                  window.GRANTS_FIREBASE.restoreAnalyticsSnapshot(asnap)
                    .then(function (count) {
                      showInlineStatus(
                        statusBox,
                        'تمت استعادة (' + count + ') حدث تحليل بفترتها وتفاصيلها إلى التحليلات العامة بنجاح.',
                        false
                      );
                      loadAuditAndSnapshots();
                    })
                    .catch(function (err) {
                      restoreAnaBtn.disabled = false;
                      confirmRestoreAna = false;
                      restoreAnaBtn.className = 'btn btn-secondary';
                      restoreAnaBtn.textContent = 'استعادة هذه النسخة';
                      showInlineStatus(
                        statusBox,
                        'تعذرت الاستعادة: ' + formatFriendlySaveError(err),
                        true
                      );
                    });
                });

                row.appendChild(info);
                row.appendChild(restoreAnaBtn);
                analyticsBackupsBody.appendChild(row);
              });
            }
          }

          clearNode(accessBody);
          var legacyGeoLogs = accessLogs.filter(function (e) {
            return (
              'latitude' in e ||
              'longitude' in e ||
              'accuracyMeters' in e ||
              'locationStatus' in e ||
              e.stage === 'gate_verified' ||
              !e.actorUsername
            );
          });
          clearGeoLogsBtn.classList.toggle('is-hidden', legacyGeoLogs.length === 0);
          if (legacyGeoLogs.length > 0) {
            clearGeoLogsBtn.textContent = 'حذف سجلات الموقع القديمة (' + legacyGeoLogs.length + ')';
          }

          var staffAccessLogs = accessLogs.filter(function (e) {
            return Boolean(e.actorUsername);
          });
          if (!staffAccessLogs.length) {
            accessBody.appendChild(
              el('p', 'field-hint', 'لا توجد عمليات دخول مسجلة للأدمن حالياً.')
            );
          } else {
            staffAccessLogs.forEach(function (entry) {
              var item = el('div', 'audit-log-item');
              var top = el('div', 'audit-log-top');
              var actorLabel =
                entry.actorUsername +
                (entry.actorRole === 'super_admin' ? ' (سوبر أدمن)' : ' (أدمن)');
              top.appendChild(el('span', 'audit-log-actor', actorLabel));
              top.appendChild(
                el('span', 'audit-log-meta tabular-nums', formatTimestamp(entry.createdAtIso))
              );
              item.appendChild(top);

              var summaryLine = el(
                'p',
                'audit-log-summary',
                'الجهاز: ' +
                  (entry.deviceLabel || '') +
                  ' · المتصفح: ' +
                  (entry.browserName || '') +
                  ' · الشاشة: ' +
                  (entry.screenResolution || '') +
                  ' · المنطقة الزمنية: ' +
                  (entry.timezone || '')
              );
              item.appendChild(summaryLine);
              accessBody.appendChild(item);
            });
          }

          clearNode(logsBody);
          if (!logs.length) {
            logsBody.appendChild(el('p', 'field-hint', 'لا توجد تعديلات مسجلة في السجل حتى الآن.'));
          } else {
            logs.forEach(function (entry) {
              var item = el('div', 'audit-log-item');
              var top = el('div', 'audit-log-top');
              top.appendChild(
                el(
                  'span',
                  'audit-log-actor',
                  'المسؤول: ' +
                    (entry.actorUsername || 'غير محدد') +
                    ' · القسم: ' +
                    (entry.section || '')
                )
              );
              top.appendChild(
                el('span', 'audit-log-meta tabular-nums', formatTimestamp(entry.createdAtIso))
              );
              item.appendChild(top);
              item.appendChild(el('p', 'audit-log-summary', entry.summary || ''));
              logsBody.appendChild(item);
            });
          }

          clearNode(snapshotsBody);
          if (!snapshots.length) {
            snapshotsBody.appendChild(
              el('p', 'field-hint', 'تُحفظ نسخ ما قبل التعديل هنا تلقائياً عند أي حفظ أو تعديل من السوبر أدمن.')
            );
          } else {
            snapshots.forEach(function (snap) {
              var row = el('div', 'snapshot-row');
              var info = el('div', 'snapshot-info');
              var cfg = snap.configData || {};
              var instCount = Array.isArray(cfg.institutions) ? cfg.institutions.length : 0;
              var condCount = Array.isArray(cfg.eligibilityConditions)
                ? cfg.eligibilityConditions.length
                : 0;
              var distCount = countAllDistricts(cfg.regions);

              info.appendChild(
                el(
                  'strong',
                  'audit-log-actor',
                  'نسخة ما قبل التعديل (' + (snap.section || '') + ') — ' + formatTimestamp(snap.createdAtIso)
                )
              );
              info.appendChild(
                el(
                  'span',
                  'audit-log-meta',
                  'بواسطة: ' +
                    (snap.actorUsername === 'system_backup' ? 'نسخة نظام' : snap.actorUsername || '') +
                    ' · ' +
                    (snap.summary || '')
                )
              );
              info.appendChild(
                el(
                  'span',
                  'audit-log-meta tabular-nums',
                  'المؤسسات: ' + instCount + ' · الألوية: ' + distCount + ' · الشروط: ' + condCount
                )
              );

              var confirmPending = false;
              var restoreBtn = el('button', 'btn btn-secondary', 'استعادة هذه النسخة');
              restoreBtn.type = 'button';
              restoreBtn.addEventListener('click', function () {
                if (!confirmPending) {
                  confirmPending = true;
                  restoreBtn.textContent = 'اضغط مرة أخرى للتأكيد واسترجاع النسخة';
                  restoreBtn.className = 'btn btn-gold';
                  return;
                }
                restoreBtn.disabled = true;
                window.GRANTS_CONFIG_STORE.saveOverrides(snap.configData, {
                  actionType: 'config_restore_snapshot',
                  section: 'النسخ المحفوظة',
                  summary:
                    'استعادة نسخة محفوظة بتاريخ ' +
                    formatTimestamp(snap.createdAtIso) +
                    ' (' +
                    (snap.section || '') +
                    ')',
                  isRootActor: currentRole === 'root_admin',
                })
                  .then(function () {
                    if (typeof window.REBUILD_CALCULATOR_UI === 'function') {
                      window.REBUILD_CALCULATOR_UI();
                    }
                    showInlineStatus(
                      statusBox,
                      'تم استرجاع النسخة المحفوظة وتطبيقها على الحاسبة بنجاح.',
                      false
                    );
                    loadAuditAndSnapshots();
                  })
                  .catch(function (err) {
                    restoreBtn.disabled = false;
                    confirmPending = false;
                    restoreBtn.className = 'btn btn-secondary';
                    restoreBtn.textContent = 'استعادة هذه النسخة';
                    showInlineStatus(statusBox, 'تعذر الاسترجاع: ' + (err.message || ''), true);
                  });
              });

              row.appendChild(info);
              row.appendChild(restoreBtn);
              snapshotsBody.appendChild(row);
            });
          }
        })
        .catch(function (err) {
          clearNode(logsBody);
          clearNode(accessBody);
          clearNode(snapshotsBody);
          logsBody.appendChild(el('p', 'field-error', 'تعذر تحميل السجل: ' + (err.message || '')));
        });
    }

    refreshBtn.addEventListener('click', loadAuditAndSnapshots);
    loadAuditAndSnapshots();
    return wrap;
  }

  function renderAuthScreen() {
    clearNode(adminRoot);
    var wrapper = el('div', 'admin-auth-wrap');
    var card = el('div', 'admin-auth-card');
    var inRootRoute = isRootPortalRoute();
    var readyCheck = inRootRoute ? rootBootstrapChecked : bootstrapChecked;

    if (!authReady || (!currentUser && !readyCheck) || (inRootRoute && !readyCheck)) {
      card.appendChild(el('h1', 'admin-auth-title', 'جارٍ التحقق من حالة البوابة...'));
      wrapper.appendChild(card);
      adminRoot.appendChild(wrapper);
      return;
    }

    if (!inRootRoute && currentUser && !currentRole) {
      var deniedMsg =
        getStaffReasonMessage(staffNoticeReason) ||
        (isFrozenStaffNotice
          ? 'تم تجميد صلاحيات لوحة الإدارة مؤقتاً من قِبل المالك.'
          : 'تم إيقاف صلاحية هذا الحساب أو لا يملك صلاحية دخول إلى لوحة الإدارة.');
      card.appendChild(
        el(
          'h1',
          'admin-auth-title',
          isFrozenStaffNotice || staffNoticeReason ? 'تم إيقاف الجلسة من المالك' : 'الحساب غير مفعّل'
        )
      );
      card.appendChild(el('p', 'panel-subheading', deniedMsg));
      var unauthActions = el('div', 'admin-auth-actions');
      var signOutBtn = el('button', 'btn btn-primary', 'تسجيل الخروج');
      signOutBtn.type = 'button';
      signOutBtn.addEventListener('click', function () {
        staffNoticeReason = '';
        window.GRANTS_FIREBASE.logOut();
      });
      var backBtn1 = el('button', 'btn btn-secondary', 'العودة للحاسبة');
      backBtn1.type = 'button';
      backBtn1.addEventListener('click', exitToPublicCalculator);
      unauthActions.appendChild(signOutBtn);
      unauthActions.appendChild(backBtn1);
      card.appendChild(unauthActions);
      wrapper.appendChild(card);
      adminRoot.appendChild(wrapper);
      return;
    }

    if (!inRootRoute && staffNoticeReason) {
      var noticeBanner = el('div', 'admin-status is-error');
      noticeBanner.textContent = getStaffReasonMessage(staffNoticeReason);
      card.appendChild(noticeBanner);
    }

    if (inRootRoute) {
      if (currentUser && !currentRole) {
        var switchNotice = el('div', 'admin-status is-success');
        switchNotice.textContent =
          'ملاحظة: توجد جلسة إدارة عادية مفتوحة حالياً؛ عند المتابعة سيتم التبديل مباشرة لبوابة المالك المخفي.';
        card.appendChild(switchNotice);
      }

      if (!isRootBootstrapped) {
        card.appendChild(el('h1', 'admin-auth-title', 'تهيئة بوابة المالك والطوارئ'));
        card.appendChild(
          el(
            'p',
            'panel-subheading',
            'أنشئ اسم المستخدم وكلمة المرور الخاصة بحساب الطوارئ المخفي. بعد الحفظ تُغلق هذه الشاشة ولا يظهر هذا الحساب لأي مستخدم آخر.'
          )
        );

        var rSetupForm = el('form', 'calc-form');
        var rSetupUserIn = el('input', 'field-control');
        rSetupUserIn.type = 'text';
        rSetupUserIn.autocomplete = 'username';
        rSetupUserIn.autocapitalize = 'none';
        rSetupUserIn.placeholder = 'أدخل اسم المستخدم';

        var rSetupPassField = makePasswordField('أدخل كلمة المرور', 'new-password');
        var rSetupConfirmField = makePasswordField('أعد إدخال كلمة المرور', 'new-password');

        var rSetupErr = el('p', 'field-error is-hidden');
        var rSetupBtn = el('button', 'btn btn-primary', 'إنشاء حساب المالك والدخول');
        rSetupBtn.type = 'submit';

        var rBackSetup = el('button', 'btn btn-secondary', 'العودة للحاسبة');
        rBackSetup.type = 'button';
        rBackSetup.addEventListener('click', exitToPublicCalculator);

        rSetupForm.appendChild(
          makeFieldGroup(
            'اسم المستخدم',
            rSetupUserIn,
            'أحرف إنجليزية وأرقام أو (. _ -) بدون مسافات (3 خانات فأكثر).'
          )
        );
        rSetupForm.appendChild(makeFieldGroup('كلمة المرور', rSetupPassField.wrap));
        rSetupForm.appendChild(makeFieldGroup('تأكيد كلمة المرور', rSetupConfirmField.wrap));
        rSetupForm.appendChild(rSetupErr);

        var rSetupActions = el('div', 'admin-auth-actions');
        rSetupActions.appendChild(rSetupBtn);
        rSetupActions.appendChild(rBackSetup);
        rSetupForm.appendChild(rSetupActions);

        rSetupForm.addEventListener('submit', function (e) {
          e.preventDefault();
          rSetupErr.classList.add('is-hidden');
          if (rSetupPassField.input.value !== rSetupConfirmField.input.value) {
            rSetupErr.textContent = 'كلمتا المرور غير متطابقتين.';
            rSetupErr.classList.remove('is-hidden');
            return;
          }
          rSetupBtn.disabled = true;
          isBootstrappingNow = true;
          window.GRANTS_FIREBASE.bootstrapRootAdmin(
            rSetupUserIn.value,
            rSetupPassField.input.value
          )
            .then(function (profile) {
              isBootstrappingNow = false;
              isRootBootstrapped = true;
              rootBootstrapChecked = true;
              authReady = true;
              currentRole = profile.role;
              currentUsername = profile.username;
              activeTab = 'emergency';
              renderPortalView();
            })
            .catch(function (err) {
              isBootstrappingNow = false;
              rSetupBtn.disabled = false;
              rSetupErr.textContent = window.GRANTS_FIREBASE.formatAuthErrorArabic(err);
              rSetupErr.classList.remove('is-hidden');
            });
        });

        card.appendChild(rSetupForm);
        wrapper.appendChild(card);
        adminRoot.appendChild(wrapper);
        return;
      }

      card.appendChild(el('h1', 'admin-auth-title', 'دخول بوابة المالك والطوارئ'));
      card.appendChild(
        el('p', 'panel-subheading', 'بوابة تحكم مطلق واسترجاع احتياطي مخصصة لمالك الموقع فقط.')
      );

      var rLoginForm = el('form', 'calc-form');
      var rUserIn = el('input', 'field-control');
      rUserIn.type = 'text';
      rUserIn.autocomplete = 'username';
      rUserIn.autocapitalize = 'none';
      rUserIn.placeholder = 'أدخل اسم المستخدم';

      var rPassField = makePasswordField('أدخل كلمة المرور', 'current-password');

      var rLoginErr = el('p', 'field-error is-hidden');
      var rLoginBtn = el('button', 'btn btn-primary', 'تسجيل الدخول');
      rLoginBtn.type = 'submit';

      var rBackLogin = el('button', 'btn btn-secondary', 'العودة للحاسبة');
      rBackLogin.type = 'button';
      rBackLogin.addEventListener('click', exitToPublicCalculator);

      rLoginForm.appendChild(makeFieldGroup('اسم المستخدم', rUserIn));
      rLoginForm.appendChild(makeFieldGroup('كلمة المرور', rPassField.wrap));
      rLoginForm.appendChild(rLoginErr);

      var rLoginActions = el('div', 'admin-auth-actions');
      rLoginActions.appendChild(rLoginBtn);
      rLoginActions.appendChild(rBackLogin);
      rLoginForm.appendChild(rLoginActions);

      var rFailedAttempts = 0;
      var rLockUntil = 0;
      rLoginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        rLoginErr.classList.add('is-hidden');
        var nowMs = Date.now();
        if (rLockUntil > nowMs) {
          var waitSec = Math.ceil((rLockUntil - nowMs) / 1000);
          rLoginErr.textContent = 'تم تقييد المحاولات مؤقتاً، انتظر ' + waitSec + ' ثانية ثم أعد المحاولة.';
          rLoginErr.classList.remove('is-hidden');
          return;
        }
        rLoginBtn.disabled = true;
        var rootSignInFn =
          typeof window.GRANTS_FIREBASE.signInRootWithUsernamePassword === 'function'
            ? window.GRANTS_FIREBASE.signInRootWithUsernamePassword
            : window.GRANTS_FIREBASE.signInWithUsernamePassword;
        rootSignInFn(rUserIn.value, rPassField.input.value).catch(function (err) {
          rFailedAttempts += 1;
          if (rFailedAttempts >= 5) {
            rLockUntil = Date.now() + 30000;
            rFailedAttempts = 0;
          }
          rLoginBtn.disabled = false;
          rLoginErr.textContent = window.GRANTS_FIREBASE.formatAuthErrorArabic(err);
          rLoginErr.classList.remove('is-hidden');
        });
      });

      card.appendChild(rLoginForm);
      wrapper.appendChild(card);
      adminRoot.appendChild(wrapper);
      return;
    }

    // الإعداد الأولي لحساب السوبر أدمن عند أول دخول على الإطلاق
    if (!isBootstrapped) {
      card.appendChild(el('h1', 'admin-auth-title', 'تجهيز حساب السوبر أدمن لأول مرة'));
      card.appendChild(
        el(
          'p',
          'panel-subheading',
          'أنشئ اسم المستخدم وكلمة المرور الخاصة بالسوبر أدمن. بعد الحفظ يتم إغلاق شاشة التجهيز تلقائياً.'
        )
      );

      var setupForm = el('form', 'calc-form');
      var setupUserIn = el('input', 'field-control');
      setupUserIn.type = 'text';
      setupUserIn.autocomplete = 'username';
      setupUserIn.autocapitalize = 'none';
      setupUserIn.placeholder = 'أدخل اسم المستخدم';

      var setupPassField = makePasswordField('أدخل كلمة المرور', 'new-password');
      var setupPassConfirmField = makePasswordField('أعد إدخال كلمة المرور', 'new-password');

      var setupErr = el('p', 'field-error is-hidden');
      var setupBtn = el('button', 'btn btn-primary', 'إنشاء حساب السوبر أدمن والدخول');
      setupBtn.type = 'submit';

      var backBtnSetup = el('button', 'btn btn-secondary', 'العودة للحاسبة');
      backBtnSetup.type = 'button';
      backBtnSetup.addEventListener('click', exitToPublicCalculator);

      setupForm.appendChild(
        makeFieldGroup(
          'اسم مستخدم السوبر أدمن',
          setupUserIn,
          'أحرف إنجليزية وأرقام أو (. _ -) بدون مسافات (3 خانات فأكثر).'
        )
      );
      setupForm.appendChild(makeFieldGroup('كلمة المرور', setupPassField.wrap));
      setupForm.appendChild(makeFieldGroup('تأكيد كلمة المرور', setupPassConfirmField.wrap));
      setupForm.appendChild(setupErr);

      var setupActions = el('div', 'admin-auth-actions');
      setupActions.appendChild(setupBtn);
      setupActions.appendChild(backBtnSetup);
      setupForm.appendChild(setupActions);

      setupForm.addEventListener('submit', function (e) {
        e.preventDefault();
        setupErr.classList.add('is-hidden');
        if (setupPassField.input.value !== setupPassConfirmField.input.value) {
          setupErr.textContent = 'كلمتا المرور غير متطابقتين.';
          setupErr.classList.remove('is-hidden');
          return;
        }
        setupBtn.disabled = true;
        isBootstrappingNow = true;
        window.GRANTS_FIREBASE.bootstrapFirstSuperAdmin(
          setupUserIn.value,
          setupPassField.input.value
        )
          .then(function (profile) {
            isBootstrappingNow = false;
            isBootstrapped = true;
            bootstrapChecked = true;
            authReady = true;
            currentRole = profile.role;
            currentUsername = profile.username;
            renderPortalView();
          })
          .catch(function (err) {
            isBootstrappingNow = false;
            setupBtn.disabled = false;
            setupErr.textContent = window.GRANTS_FIREBASE.formatAuthErrorArabic(err);
            setupErr.classList.remove('is-hidden');
          });
      });

      card.appendChild(setupForm);
      wrapper.appendChild(card);
      adminRoot.appendChild(wrapper);
      return;
    }

    // شاشة تسجيل الدخول باسم المستخدم وكلمة المرور (أدمن أو سوبر أدمن)
    card.appendChild(el('h1', 'admin-auth-title', 'الدخول إلى بوابة الإدارة'));
    card.appendChild(
      el(
        'p',
        'panel-subheading',
        'أدخل اسم المستخدم وكلمة المرور لفتح لوحة الأدمن أو السوبر أدمن.'
      )
    );

    var loginForm = el('form', 'calc-form');
    var userIn = el('input', 'field-control');
    userIn.type = 'text';
    userIn.autocomplete = 'username';
    userIn.autocapitalize = 'none';
    userIn.placeholder = 'أدخل اسم المستخدم';

    var passField = makePasswordField('أدخل كلمة المرور', 'current-password');

    var loginErr = el('p', 'field-error is-hidden');
    var loginBtn = el('button', 'btn btn-primary', 'تسجيل الدخول');
    loginBtn.type = 'submit';

    var backLinkBtn = el('button', 'btn btn-secondary', 'العودة للحاسبة');
    backLinkBtn.type = 'button';
    backLinkBtn.addEventListener('click', exitToPublicCalculator);

    loginForm.appendChild(makeFieldGroup('اسم المستخدم', userIn));
    loginForm.appendChild(makeFieldGroup('كلمة المرور', passField.wrap));
    loginForm.appendChild(loginErr);

    var loginActions = el('div', 'admin-auth-actions');
    loginActions.appendChild(loginBtn);
    loginActions.appendChild(backLinkBtn);
    loginForm.appendChild(loginActions);

    var loginFailedAttempts = 0;
    var loginLockUntil = 0;
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      loginErr.classList.add('is-hidden');
      var nowMs = Date.now();
      if (loginLockUntil > nowMs) {
        var waitSec = Math.ceil((loginLockUntil - nowMs) / 1000);
        loginErr.textContent = 'تم تقييد المحاولات مؤقتاً، انتظر ' + waitSec + ' ثانية ثم أعد المحاولة.';
        loginErr.classList.remove('is-hidden');
        return;
      }
      loginBtn.disabled = true;
      window.GRANTS_FIREBASE.signInWithUsernamePassword(userIn.value, passField.input.value).catch(
        function (err) {
          loginFailedAttempts += 1;
          if (loginFailedAttempts >= 5) {
            loginLockUntil = Date.now() + 30000;
            loginFailedAttempts = 0;
          }
          loginBtn.disabled = false;
          loginErr.textContent = window.GRANTS_FIREBASE.formatAuthErrorArabic(err);
          loginErr.classList.remove('is-hidden');
        }
      );
    });

    card.appendChild(loginForm);
    wrapper.appendChild(card);
    adminRoot.appendChild(wrapper);
  }

  function renderForcedPasswordChangeScreen() {
    clearNode(adminRoot);
    var wrapper = el('div', 'admin-auth-wrap');
    var card = el('div', 'admin-auth-card');
    card.appendChild(el('h1', 'admin-auth-title', 'تعيين كلمة مرور جديدة إلزامي'));
    card.appendChild(
      el(
        'p',
        'panel-subheading',
        'تمت إعادة تفعيل حسابك من قِبل المالك. يجب اختيار كلمة مرور جديدة قوية قبل فتح لوحة الإدارة.'
      )
    );

    var form = el('form', 'calc-form');
    var p1Field = makePasswordField('أدخل كلمة المرور الجديدة (8 خانات فأكثر)', 'new-password');
    var p2Field = makePasswordField('تأكيد كلمة المرور الجديدة', 'new-password');
    var errEl = el('p', 'field-error is-hidden');
    var submitBtn = el('button', 'btn btn-primary', 'حفظ كلمة المرور والدخول');
    submitBtn.type = 'submit';

    var logoutBtn = el('button', 'btn btn-secondary', 'تسجيل الخروج');
    logoutBtn.type = 'button';
    logoutBtn.addEventListener('click', function () {
      clearStaffTelemetrySession();
      window.GRANTS_FIREBASE.logOut();
    });

    form.appendChild(makeFieldGroup('كلمة المرور الجديدة', p1Field.wrap));
    form.appendChild(makeFieldGroup('تأكيد كلمة المرور', p2Field.wrap));
    form.appendChild(errEl);

    var acts = el('div', 'admin-auth-actions');
    acts.appendChild(submitBtn);
    acts.appendChild(logoutBtn);
    form.appendChild(acts);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errEl.classList.add('is-hidden');
      var pw1 = p1Field.input.value;
      var pw2 = p2Field.input.value;
      if (pw1.length < 8) {
        errEl.textContent = 'يجب أن لا تقل كلمة المرور عن 8 خانات.';
        errEl.classList.remove('is-hidden');
        return;
      }
      if (pw1 !== pw2) {
        errEl.textContent = 'كلمتا المرور غير متطابقتين.';
        errEl.classList.remove('is-hidden');
        return;
      }
      submitBtn.disabled = true;
      window.GRANTS_FIREBASE.completeForcedPasswordChange(pw1)
        .then(function () {
          currentMustChangePassword = false;
          renderPortalView();
        })
        .catch(function (err) {
          submitBtn.disabled = false;
          errEl.textContent = window.GRANTS_FIREBASE.formatAuthErrorArabic(err);
          errEl.classList.remove('is-hidden');
        });
    });

    card.appendChild(form);
    wrapper.appendChild(card);
    adminRoot.appendChild(wrapper);
  }

  function renderPortalView() {
    if (!authReady || !currentUser || !currentRole) {
      renderAuthScreen();
      return;
    }

    if (currentRole !== 'root_admin' && currentMustChangePassword) {
      renderForcedPasswordChangeScreen();
      return;
    }

    clearNode(adminRoot);
    var isRoot = currentRole === 'root_admin';
    var isSuper = currentRole === 'super_admin' || isRoot;

    var header = el('header', 'site-header');
    var headerInner = el('div', 'header-inner admin-header-row');

    var titleWrap = el('div');
    titleWrap.appendChild(
      el(
        'h1',
        'site-title',
        isRoot
          ? 'لوحة المالك والطوارئ — التحكم المطلق'
          : isSuper
          ? 'لوحة السوبر أدمن — التحليلات والتحكم الكامل'
          : 'لوحة الأدمن — التحليلات العامة'
      )
    );
    titleWrap.appendChild(
      el(
        'p',
        'site-subtitle',
        'الحساب: ' +
          (currentUsername || (currentUser.email ? currentUser.email.split('@')[0] : '')) +
          ' · ' +
          (isRoot
            ? 'تحكم مطلق بالموقع والترتيب والنسخ الاحتياطية وتجميد وإدارة كل الحسابات.'
            : isSuper
            ? 'صلاحيات كاملة لتعديل القواعد والمؤسسات وروابط الصفحات وإدارة الحسابات.'
            : 'عرض الإحصائيات العامة للزيارات والعمليات الحسابية فقط.')
      )
    );

    var headerActions = el('div', 'admin-header-actions');
    var previewModeBtn = el('button', 'btn btn-secondary', 'عرض تجريبي للموقع');
    previewModeBtn.type = 'button';
    previewModeBtn.addEventListener('click', function () {
      enterDraftPreviewMode(cloneCurrentData(), {
        hasPendingEdits: false,
        initialDevice: 'phone',
      });
    });

    var calcBtn = el('button', 'btn btn-gold', 'فتح الحاسبة');
    calcBtn.type = 'button';
    calcBtn.addEventListener('click', exitToPublicCalculator);

    var logoutBtn = el('button', 'btn btn-secondary', 'تسجيل الخروج');
    logoutBtn.type = 'button';
    logoutBtn.addEventListener('click', function () {
      try {
        sessionStorage.removeItem(AUTH_LOGGED_KEY);
      } catch (e) {}
      window.GRANTS_FIREBASE.logOut();
    });

    headerActions.appendChild(previewModeBtn);
    headerActions.appendChild(calcBtn);
    headerActions.appendChild(logoutBtn);
    headerInner.appendChild(titleWrap);
    headerInner.appendChild(headerActions);
    header.appendChild(headerInner);
    adminRoot.appendChild(header);

    var main = el('main', 'page-container');

    if (isSuper) {
      var tabsBar = el('nav', 'admin-tabs');
      var tabs = isRoot
        ? [
            { id: 'emergency', label: 'التحكم الطارئ والحماية' },
            { id: 'messages', label: 'البريد والرسائل الواردة' },
            { id: 'layout', label: 'ترتيب وتخطيط الموقع' },
            { id: 'social', label: 'روابط الصفحات' },
            { id: 'audit', label: 'السجلات والأجهزة والنسخ' },
            { id: 'staff', label: 'التحكم بكل الأدمن' },
            { id: 'analytics', label: 'التحليلات العامة' },
            { id: 'texts', label: 'النصوص والتنويهات' },
            { id: 'scoring', label: 'المعادلات والنقاط' },
            { id: 'institutions', label: 'المؤسسات والفروع' },
            { id: 'conditions', label: 'الشروط والألوية' },
          ]
        : [
            { id: 'analytics', label: 'التحليلات العامة' },
            { id: 'social', label: 'روابط الصفحات' },
            { id: 'texts', label: 'النصوص والتنويهات' },
            { id: 'scoring', label: 'المعادلات والنقاط' },
            { id: 'institutions', label: 'المؤسسات والفروع' },
            { id: 'conditions', label: 'الشروط والألوية' },
            { id: 'audit', label: 'السجلات والأجهزة والنسخ' },
            { id: 'staff', label: 'الحسابات والنسخ الاحتياطي' },
          ];

      if (!isRoot && (activeTab === 'emergency' || activeTab === 'layout' || activeTab === 'messages')) {
        activeTab = 'analytics';
      }

      tabs.forEach(function (tab) {
        var btn = el(
          'button',
          activeTab === tab.id ? 'admin-tab is-active' : 'admin-tab',
          tab.label
        );
        btn.type = 'button';
        btn.addEventListener('click', function () {
          activeTab = tab.id;
          renderPortalView();
        });
        tabsBar.appendChild(btn);
      });
      main.appendChild(tabsBar);

      if (activeTab === 'emergency' && isRoot) {
        main.appendChild(buildEmergencyControlTab());
      } else if (activeTab === 'messages' && isRoot) {
        main.appendChild(buildRootContactTab());
      } else if (activeTab === 'layout' && isRoot) {
        main.appendChild(buildLayoutEditorTab());
      } else if (activeTab === 'social') {
        main.appendChild(buildSocialLinksEditorTab());
      } else if (activeTab === 'analytics') {
        main.appendChild(buildAnalyticsSection(true));
      } else if (activeTab === 'texts') {
        main.appendChild(buildTextsEditorTab());
      } else if (activeTab === 'scoring') {
        main.appendChild(buildScoringEditorTab());
      } else if (activeTab === 'institutions') {
        main.appendChild(buildInstitutionsEditorTab());
      } else if (activeTab === 'conditions') {
        main.appendChild(buildConditionsAndRegionsTab());
      } else if (activeTab === 'audit') {
        main.appendChild(buildAuditAndSnapshotsTab());
      } else if (activeTab === 'staff') {
        main.appendChild(buildStaffAndBackupTab());
      }
    } else {
      // الأدمن العادي: التحليلات العامة فقط
      main.appendChild(buildAnalyticsSection(false));
    }

    adminRoot.appendChild(main);
  }

  function ensureBootstrapChecked() {
    if (!window.GRANTS_FIREBASE) {
      return;
    }
    if (isRootPortalRoute()) {
      if (rootBootstrapChecked) return;
      window.GRANTS_FIREBASE.isRootBootstrapped()
        .then(function (flag) {
          isRootBootstrapped = Boolean(flag);
          rootBootstrapChecked = true;
          if (isPortalRoute()) {
            renderPortalView();
          }
        })
        .catch(function () {
          isRootBootstrapped = true;
          rootBootstrapChecked = true;
          if (isPortalRoute()) {
            renderPortalView();
          }
        });
      return;
    }

    if (bootstrapChecked) return;
    window.GRANTS_FIREBASE.isSystemBootstrapped()
      .then(function (flag) {
        isBootstrapped = Boolean(flag);
        bootstrapChecked = true;
        if (isPortalRoute()) {
          renderPortalView();
        }
      })
      .catch(function () {
        isBootstrapped = true;
        bootstrapChecked = true;
        if (isPortalRoute()) {
          renderPortalView();
        }
      });
  }

  function resolveActiveRouteProfile(user) {
    if (!window.GRANTS_FIREBASE || !user) return;
    if (isBootstrappingNow) return;

    authReady = false;
    isFrozenStaffNotice = false;
    if (isPortalRoute()) {
      renderPortalView();
    }

    var resolver = isRootPortalRoute()
      ? window.GRANTS_FIREBASE.resolveRootProfile(user)
      : window.GRANTS_FIREBASE.resolveUserProfile(user);

    resolver
      .then(function (profile) {
        authReady = true;
        currentRole = profile ? profile.role : null;
        currentUsername = profile ? profile.username : '';
        isFrozenStaffNotice = Boolean(profile && profile.frozen);
        currentMustChangePassword = Boolean(profile && profile.mustChangePassword);

        if (profile && !profile.role && (profile.wiped || profile.sessionRevoked || profile.frozen)) {
          staffNoticeReason = profile.reason || 'session_revoked';
          detachSessionWatch();
          clearStaffTelemetrySession();
          window.GRANTS_FIREBASE.logOut().catch(function () {});
        } else if (currentRole === 'root_admin') {
          detachSessionWatch();
          staffNoticeReason = '';
          isRootBootstrapped = true;
          rootBootstrapChecked = true;
          activeTab = 'emergency';
        } else if (currentRole) {
          staffNoticeReason = '';
          isBootstrapped = true;
          bootstrapChecked = true;
          attachSessionWatch(user.uid);
          maybeLogAuthenticatedEntry(user, profile);
        } else {
          detachSessionWatch();
        }
        if (isPortalRoute()) {
          renderPortalView();
        }
      })
      .catch(function () {
        detachSessionWatch();
        authReady = true;
        currentRole = null;
        currentUsername = '';
        currentMustChangePassword = false;
        if (isPortalRoute()) {
          renderPortalView();
        }
      });
  }

  function syncPortalVisibility() {
    if (isPortalRoute()) {
      publicShell.classList.add('is-hidden');
      adminRoot.classList.remove('is-hidden');
      ensureBootstrapChecked();
      if (currentUser) {
        resolveActiveRouteProfile(currentUser);
      } else {
        renderPortalView();
      }
    } else {
      if (window.__IS_DRAFT_PREVIEW__) {
        exitDraftPreviewMode(true);
      }
      adminRoot.classList.add('is-hidden');
      publicShell.classList.remove('is-hidden');
    }
  }

  if (window.GRANTS_FIREBASE) {
    window.GRANTS_FIREBASE.subscribeAuth(function (user) {
      currentUser = user;
      if (!user) {
        detachSessionWatch();
        authReady = true;
        currentRole = null;
        currentUsername = '';
        currentMustChangePassword = false;
        isFrozenStaffNotice = false;
        if (isPortalRoute()) {
          ensureBootstrapChecked();
          renderPortalView();
        }
        return;
      }
      resolveActiveRouteProfile(user);
    });
  } else {
    authReady = true;
    bootstrapChecked = true;
    rootBootstrapChecked = true;
  }

  function initSecretGestures() {
    var TIMEOUT_MS = 3500;

    // 1) فتح بوابة الأدمن/السوبر أدمن: شعار الهندسة مرتين ثم شعار تشارك مرتين
    var engLogo = document.getElementById('partner-logo-eng');
    var tasharakLogo = document.getElementById('partner-logo-tasharak');
    if (engLogo && tasharakLogo) {
      var seqStep = 0;
      var lastLogoTap = 0;

      var handleLogoTap = function (which) {
        var now = Date.now();
        if (now - lastLogoTap > TIMEOUT_MS) {
          seqStep = 0;
        }
        lastLogoTap = now;

        if (which === 'eng') {
          if (seqStep === 0) seqStep = 1;
          else if (seqStep === 1) seqStep = 2;
          else if (seqStep === 2) seqStep = 2;
          else seqStep = 1;
        } else if (which === 'tasharak') {
          if (seqStep === 2) seqStep = 3;
          else if (seqStep === 3) {
            seqStep = 0;
            window.location.hash = PORTAL_HASH;
            syncPortalVisibility();
            try {
              window.scrollTo({ top: 0, behavior: 'auto' });
            } catch (e) {
              window.scrollTo(0, 0);
            }
          } else {
            seqStep = 0;
          }
        }
      };

      engLogo.addEventListener('click', function () {
        handleLogoTap('eng');
      });
      tasharakLogo.addEventListener('click', function () {
        handleLogoTap('tasharak');
      });
    }

    // 2) فتح بوابة المالك والطوارئ المخفية: الضغط 3 مرات متتالية على «تنويه: هذا موقع غير رسمي»
    var disclaimerTrigger = document.getElementById('disclaimer-trigger');
    if (disclaimerTrigger) {
      var discTapCount = 0;
      var lastDiscTap = 0;

      disclaimerTrigger.addEventListener('click', function () {
        var now = Date.now();
        if (now - lastDiscTap > TIMEOUT_MS) {
          discTapCount = 0;
        }
        lastDiscTap = now;
        discTapCount += 1;

        if (discTapCount >= 3) {
          discTapCount = 0;
          window.location.hash = ROOT_HASH;
          syncPortalVisibility();
          try {
            window.scrollTo({ top: 0, behavior: 'auto' });
          } catch (e) {
            window.scrollTo(0, 0);
          }
        }
      });
    }
  }

  initSecretGestures();
  window.addEventListener('hashchange', syncPortalVisibility);
  syncPortalVisibility();
})();
