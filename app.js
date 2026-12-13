(function () {
  'use strict';

  var DATA = window.GRANTS_CALCULATOR_DATA;
  if (!DATA) {
    return;
  }

  // عناصر الواجهة الرئيسية
  var form = document.getElementById('calculator-form');
  var siteTitleEl = document.getElementById('site-title');
  var siteSubtitleEl = document.getElementById('site-subtitle');
  var disclaimerTitleEl = document.getElementById('disclaimer-title');
  var disclaimerTextEl = document.getElementById('disclaimer-text');
  var footerCreditEl = document.getElementById('footer-credit');
  var logoEngNameEl = document.getElementById('logo-eng-name');
  var logoTasharakNameEl = document.getElementById('logo-tasharak-name');
  var publicShellEl = document.getElementById('public-shell');
  var publicMainContainer = document.getElementById('public-main-container');
  var maintenanceBannerEl = document.getElementById('maintenance-banner');
  var disclaimerSectionEl = document.getElementById('disclaimer-section-wrap');
  var calculatorLayoutEl = document.getElementById('calculator-layout-wrap');
  var socialLinksSectionEl = document.getElementById('social-links-section');
  var featuredCalcLinkWrapEl = document.getElementById('featured-calc-link-wrap');
  var socialLinksHeaderEl = socialLinksSectionEl ? socialLinksSectionEl.querySelector('.social-links-header') : null;
  var socialLinksHeadingEl = document.getElementById('social-links-heading');
  var socialLinksSubtitleEl = document.getElementById('social-links-subtitle');
  var socialLinksGridEl = document.getElementById('social-links-grid');
  var eligibilitySectionEl = document.getElementById('eligibility-section-wrap');
  var eligibilityHeadingEl = document.getElementById('eligibility-heading');
  var contactSectionEl = document.getElementById('contact-section');
  var contactHeadingEl = document.getElementById('contact-heading');
  var contactSubtitleEl = document.getElementById('contact-subtitle');
  var contactFormEl = document.getElementById('contact-form');
  var contactNameIn = document.getElementById('contact-name');
  var contactReplyIn = document.getElementById('contact-reply');
  var contactSubjectIn = document.getElementById('contact-subject');
  var contactMessageIn = document.getElementById('contact-message');
  var contactStatusEl = document.getElementById('contact-status');
  var contactSubmitBtn = document.getElementById('contact-submit-btn');
  var contactMailtoBtn = document.getElementById('contact-mailto-btn');
  var siteWatermarkEl = document.getElementById('site-watermark');
  var footerLogosWrapEl = document.getElementById('footer-logos-wrap');

  // تحميل الشعارات برمجياً بعد قراءة المتصفح لتجنب التقاطها في معاينات الروابط الخارجية
  (function hydrateDeferredLogos() {
    var imgs = document.querySelectorAll('img[data-logo-src]');
    imgs.forEach(function (imgEl) {
      var val = imgEl.getAttribute('data-logo-src') || '';
      if (val.indexOf('/assets/') === 0 && !imgEl.getAttribute('src')) {
        imgEl.setAttribute('src', val);
      }
    });
  })();

  // كتل الأسئلة
  var blockSchoolDistrict = document.getElementById('block-school-district');
  var blockInstitution = document.getElementById('block-institution');
  var blockBranch = document.getElementById('block-branch');
  var blockMajor = document.getElementById('block-major');
  var subblockSiblingsCount = document.getElementById('subblock-siblings-count');

  // الحقول
  var schoolDistrictSelect = document.getElementById('school-district-select');
  var institutionSelect = document.getElementById('institution-select');
  var branchSelect = document.getElementById('branch-select');
  var gpaInput = document.getElementById('gpa-input');
  var siblingsCountSelect = document.getElementById('siblings-count-select');
  var humanitarianSelect = document.getElementById('humanitarian-select');

  // النصوص الإرشادية والوصفية
  var schoolDistrictLabelText = document.getElementById('school-district-label-text');
  var foreignDistrictNote = document.getElementById('foreign-district-note');
  var schoolDistrictNote = document.getElementById('school-district-note');
  var schoolDistrictMeta = document.getElementById('school-district-meta');
  var institutionMultiBranchNote = document.getElementById('institution-multi-branch-note');
  var institutionAutoBranchMeta = document.getElementById('institution-auto-branch-meta');
  var branchMeta = document.getElementById('branch-meta');
  var gpaFieldTitle = document.getElementById('gpa-field-title');
  var gpaRangeHint = document.getElementById('gpa-range-hint');
  var gpaForeignNote = document.getElementById('gpa-foreign-note');
  var siblingsNote = document.getElementById('siblings-note');
  var humanitarianNote = document.getElementById('humanitarian-note');

  // رسائل الأخطاء
  var errorEls = {
    certificateType: document.getElementById('error-certificate-type'),
    schoolDistrict: document.getElementById('error-school-district'),
    institutionType: document.getElementById('error-institution-type'),
    institutionId: document.getElementById('error-institution'),
    branchId: document.getElementById('error-branch'),
    studentStatus: document.getElementById('error-student-status'),
    majorType: document.getElementById('error-major'),
    gpa: document.getElementById('error-gpa'),
    hasSiblings: document.getElementById('error-siblings'),
    siblingsCount: document.getElementById('error-siblings-count'),
    hasAid: document.getElementById('error-aid'),
  };

  // عناصر النتائج والأزرار
  var resultEmpty = document.getElementById('result-empty');
  var resultErrorBanner = document.getElementById('result-error-banner');
  var resultErrorList = document.getElementById('result-error-list');
  var resultOutput = document.getElementById('result-output');
  var resultTotalLabel = document.getElementById('result-total-label');
  var resultTotalValue = document.getElementById('result-total-value');
  var resultBaseSeparate = document.getElementById('result-base-separate');
  var resultBaseValue = document.getElementById('result-base-value');
  var resultIncompleteAlert = document.getElementById('result-incomplete-alert');
  var breakdownList = document.getElementById('breakdown-list');
  var resultMetaSummary = document.getElementById('result-meta-summary');

  var resetBtn = document.getElementById('reset-btn');
  var resultResetBtn = document.getElementById('result-reset-btn');
  var printBtn = document.getElementById('print-btn');
  var downloadReportBtn = document.getElementById('download-report-btn');
  var printFallbackNote = document.getElementById('print-fallback-note');

  // شريط التقدم ومقياس النتيجة
  var formProgressWrap = document.getElementById('form-progress-wrap');
  var formProgressText = document.getElementById('form-progress-text');
  var formProgressBar = document.getElementById('form-progress-bar');
  var formProgressFill = document.getElementById('form-progress-fill');
  var resultScoreMeterFill = document.getElementById('result-score-meter-fill');

  // قسم شروط الأهلية القابل للطي
  var eligibilityToggle = document.getElementById('eligibility-toggle');
  var eligibilityContent = document.getElementById('eligibility-content');
  var eligibilityList = document.getElementById('eligibility-list');

  // حالة التفاعل
  var hasAttemptedSubmit = false;
  var lastRenderedInput = null;
  var lastRenderedResult = null;
  var districtLookup = {};
  var institutionLookup = {};
  var scoreAnimRafId = 0;

  function buildLookups() {
    DATA = window.GRANTS_CALCULATOR_DATA;
    districtLookup = {};
    institutionLookup = {};
    DATA.regions.forEach(function (region) {
      region.governorates.forEach(function (gov) {
        gov.districts.forEach(function (districtName) {
          districtLookup[districtName] = {
            district: districtName,
            governorate: gov.name,
            region: region.name,
          };
        });
      });
    });

    DATA.institutions.forEach(function (inst) {
      institutionLookup[inst.id] = inst;
    });
  }

  function populateStaticTextsAndLists() {
    DATA = window.GRANTS_CALCULATOR_DATA;
    siteTitleEl.textContent = DATA.meta.siteTitle;
    siteSubtitleEl.textContent = DATA.meta.siteSubtitle;
    disclaimerTitleEl.textContent = DATA.meta.disclaimerTitle;
    disclaimerTextEl.textContent = DATA.meta.disclaimerText;
    footerCreditEl.textContent = DATA.meta.footerLine;
    logoEngNameEl.textContent = DATA.meta.engineeringCommitteeName;
    logoTasharakNameEl.textContent = DATA.meta.tasharakName;
    schoolDistrictNote.textContent = DATA.meta.schoolDistrictNote;
    siblingsNote.textContent = DATA.scoring.siblings.noteText;
    humanitarianNote.textContent = DATA.scoring.humanitarian.noteText;

    // إعادة تعبئة قائمة الألوية مجمعة حسب المحافظات والأقاليم
    var prevDistrict = schoolDistrictSelect.value;
    schoolDistrictSelect.innerHTML = '<option value="">اختر اللواء...</option>';
    DATA.regions.forEach(function (region) {
      region.governorates.forEach(function (gov) {
        var optgroup = document.createElement('optgroup');
        optgroup.label = 'محافظة ' + gov.name + ' (' + region.name + ')';
        gov.districts.forEach(function (districtName) {
          var option = document.createElement('option');
          option.value = districtName;
          option.textContent = districtName;
          optgroup.appendChild(option);
        });
        schoolDistrictSelect.appendChild(optgroup);
      });
    });
    if (prevDistrict && districtLookup[prevDistrict]) {
      schoolDistrictSelect.value = prevDistrict;
    }

    // إعادة تعبئة قائمة عدد الإخوة
    var prevSib = siblingsCountSelect.value;
    siblingsCountSelect.innerHTML = '<option value="">اختر عدد الإخوة...</option>';
    DATA.scoring.siblings.options.forEach(function (opt) {
      var option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      siblingsCountSelect.appendChild(option);
    });
    if (prevSib) {
      siblingsCountSelect.value = prevSib;
    }

    // إعادة تعبئة قائمة الحالات الإنسانية
    var prevHum = humanitarianSelect.value;
    humanitarianSelect.innerHTML = '';
    DATA.scoring.humanitarian.cases.forEach(function (item) {
      var option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.label;
      humanitarianSelect.appendChild(option);
    });
    if (prevHum) {
      humanitarianSelect.value = prevHum;
    }

    // إعادة تعبئة قائمة شروط الأهلية
    if (eligibilityHeadingEl) {
      eligibilityHeadingEl.textContent = DATA.meta.eligibilityTitle || 'شروط أهلية الطالب';
    }
    eligibilityList.innerHTML = '';
    DATA.eligibilityConditions.forEach(function (condition) {
      var li = document.createElement('li');
      li.textContent = condition;
      eligibilityList.appendChild(li);
    });

    renderContactSection();
    renderSocialLinksSection();
    applySiteLayout();
  }

  function sanitizeExternalUrl(raw) {
    var val = String(raw || '').trim();
    if (/^https?:\/\//i.test(val)) {
      return val;
    }
    return '';
  }

  function resolveSocialLinkImageSrc(item) {
    if (item.imageKey === 'none') return '';
    if (item.imageKey === 'tasharak') return '/assets/aistudio/___________-__________-01_dbef3ec4.png';
    if (item.imageKey === 'custom') return sanitizeExternalUrl(item.customImageUrl);
    return '/assets/aistudio/1795908643005_0afe5ae3.png';
  }

  function createPlatformSvgIcon(platform) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    function addPath(d) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }

    if (platform === 'facebook') {
      addPath('M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z');
    } else if (platform === 'instagram') {
      var r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', '2');
      r.setAttribute('y', '2');
      r.setAttribute('width', '20');
      r.setAttribute('height', '20');
      r.setAttribute('rx', '5');
      svg.appendChild(r);
      addPath('M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z');
      addPath('M17.5 6.5h.01');
    } else if (platform === 'telegram') {
      addPath('M22 2L11 13');
      addPath('M22 2l-7 20-4-9-9-4 20-7z');
    } else if (platform === 'whatsapp') {
      addPath('M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z');
    } else if (platform === 'youtube') {
      addPath('M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z');
      addPath('M9.75 15.02l5.75-3.27-5.75-3.27v6.54z');
    } else if (platform === 'tiktok') {
      addPath('M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5');
    } else if (platform === 'x') {
      addPath('M4 4l16 16');
      addPath('M20 4L4 20');
    } else if (platform === 'linkedin') {
      addPath('M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z');
      var r2 = document.createElementNS(ns, 'rect');
      r2.setAttribute('x', '2');
      r2.setAttribute('y', '9');
      r2.setAttribute('width', '4');
      r2.setAttribute('height', '12');
      svg.appendChild(r2);
      var c2 = document.createElementNS(ns, 'circle');
      c2.setAttribute('cx', '4');
      c2.setAttribute('cy', '4');
      c2.setAttribute('r', '2');
      svg.appendChild(c2);
    } else {
      var c3 = document.createElementNS(ns, 'circle');
      c3.setAttribute('cx', '12');
      c3.setAttribute('cy', '12');
      c3.setAttribute('r', '10');
      svg.appendChild(c3);
      addPath('M2 12h20');
      addPath('M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z');
    }
    return svg;
  }

  function createCalculatorFeaturedIcon() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', '4');
    rect.setAttribute('y', '2');
    rect.setAttribute('width', '16');
    rect.setAttribute('height', '20');
    rect.setAttribute('rx', '2');
    svg.appendChild(rect);
    [
      [8, 6, 16, 6],
      [8, 11, 10, 11],
      [14, 11, 16, 11],
      [8, 15, 10, 15],
      [14, 15, 16, 15],
      [8, 19, 16, 19],
    ].forEach(function (coords) {
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', String(coords[0]));
      line.setAttribute('y1', String(coords[1]));
      line.setAttribute('x2', String(coords[2]));
      line.setAttribute('y2', String(coords[3]));
      svg.appendChild(line);
    });
    return svg;
  }

  function renderFeaturedCalculatorLink() {
    if (!featuredCalcLinkWrapEl) return false;
    while (featuredCalcLinkWrapEl.firstChild) {
      featuredCalcLinkWrapEl.removeChild(featuredCalcLinkWrapEl.firstChild);
    }
    var showFeatured = DATA.meta.showCalculatorLink !== false;
    var featTitle = String(
      DATA.meta.calculatorLinkTitle || 'حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية'
    ).trim();
    if (!showFeatured || !featTitle) {
      featuredCalcLinkWrapEl.classList.add('is-hidden');
      return false;
    }

    var extUrl = sanitizeExternalUrl(DATA.meta.calculatorLinkUrl);
    var featSub = String(
      DATA.meta.calculatorLinkSubtitle ||
        'الانتقال المباشر إلى حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية'
    ).trim();

    var card = document.createElement('a');
    card.className = 'featured-calc-link-card';
    if (extUrl) {
      card.href = extUrl;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
    } else {
      card.href = '#calculator-layout-wrap';
    }

    var mainWrap = document.createElement('div');
    mainWrap.className = 'featured-calc-link-main';

    var iconBox = document.createElement('div');
    iconBox.className = 'featured-calc-link-icon';
    iconBox.appendChild(createCalculatorFeaturedIcon());

    var textWrap = document.createElement('div');
    textWrap.className = 'featured-calc-link-text';
    var titleEl = document.createElement('strong');
    titleEl.className = 'featured-calc-link-title';
    titleEl.textContent = featTitle;
    textWrap.appendChild(titleEl);
    if (featSub) {
      var subEl = document.createElement('span');
      subEl.className = 'featured-calc-link-sub';
      subEl.textContent = featSub;
      textWrap.appendChild(subEl);
    }

    mainWrap.appendChild(iconBox);
    mainWrap.appendChild(textWrap);

    var arrowSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrowSvg.setAttribute('class', 'featured-calc-link-arrow');
    arrowSvg.setAttribute('viewBox', '0 0 24 24');
    arrowSvg.setAttribute('fill', 'none');
    arrowSvg.setAttribute('stroke', 'currentColor');
    arrowSvg.setAttribute('stroke-width', '2.2');
    arrowSvg.setAttribute('stroke-linecap', 'round');
    arrowSvg.setAttribute('stroke-linejoin', 'round');
    arrowSvg.setAttribute('aria-hidden', 'true');
    var ap = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    ap.setAttribute('points', '15 18 9 12 15 6');
    arrowSvg.appendChild(ap);

    card.appendChild(mainWrap);
    card.appendChild(arrowSvg);
    featuredCalcLinkWrapEl.appendChild(card);
    featuredCalcLinkWrapEl.classList.remove('is-hidden');
    return true;
  }

  function renderSocialLinksSection() {
    if (!socialLinksSectionEl || !socialLinksGridEl) return;
    var hasFeatured = renderFeaturedCalculatorLink();

    if (socialLinksHeadingEl) {
      socialLinksHeadingEl.textContent = DATA.meta.socialLinksTitle || 'صفحاتنا الرسمية والتواصل';
    }
    if (socialLinksSubtitleEl) {
      socialLinksSubtitleEl.textContent =
        DATA.meta.socialLinksSubtitle || 'تابعوا أحدث الإعلانات والإرشادات الطلابية عبر صفحاتنا الرسمية.';
    }

    while (socialLinksGridEl.firstChild) {
      socialLinksGridEl.removeChild(socialLinksGridEl.firstChild);
    }

    var links = Array.isArray(DATA.socialLinks) ? DATA.socialLinks : [];
    var validCount = 0;

    links.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var safeUrl = sanitizeExternalUrl(item.url);
      if (!safeUrl) return;
      validCount += 1;

      var card = document.createElement('a');
      card.className = 'social-link-card';
      card.href = safeUrl;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';

      var mainWrap = document.createElement('div');
      mainWrap.className = 'social-link-main';

      var mediaWrap = document.createElement('div');
      mediaWrap.className = 'social-link-media';

      var imgSrc = resolveSocialLinkImageSrc(item);
      if (imgSrc) {
        var imgBox = document.createElement('div');
        imgBox.className = 'social-link-img-box';
        var img = document.createElement('img');
        img.src = imgSrc;
        img.alt = item.title || 'شعار الصفحة';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', function () {
          imgBox.classList.add('is-hidden');
        });
        imgBox.appendChild(img);
        mediaWrap.appendChild(imgBox);
      }

      var iconBadge = document.createElement('div');
      iconBadge.className = 'social-link-icon-badge';
      iconBadge.appendChild(createPlatformSvgIcon(item.platform));
      mediaWrap.appendChild(iconBadge);

      var textWrap = document.createElement('div');
      textWrap.className = 'social-link-text';
      var titleSpan = document.createElement('span');
      titleSpan.className = 'social-link-title';
      titleSpan.textContent = item.title || 'صفحة رسمية';
      textWrap.appendChild(titleSpan);

      if (item.subtitle) {
        var subSpan = document.createElement('span');
        subSpan.className = 'social-link-sub';
        subSpan.textContent = item.subtitle;
        textWrap.appendChild(subSpan);
      }

      mainWrap.appendChild(mediaWrap);
      mainWrap.appendChild(textWrap);

      var arrowSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrowSvg.setAttribute('class', 'social-link-arrow');
      arrowSvg.setAttribute('viewBox', '0 0 24 24');
      arrowSvg.setAttribute('fill', 'none');
      arrowSvg.setAttribute('stroke', 'currentColor');
      arrowSvg.setAttribute('stroke-width', '2');
      arrowSvg.setAttribute('stroke-linecap', 'round');
      arrowSvg.setAttribute('stroke-linejoin', 'round');
      arrowSvg.setAttribute('aria-hidden', 'true');
      var ap = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      ap.setAttribute('points', '15 18 9 12 15 6');
      arrowSvg.appendChild(ap);

      card.appendChild(mainWrap);
      card.appendChild(arrowSvg);
      socialLinksGridEl.appendChild(card);
    });

    if (socialLinksHeaderEl) {
      socialLinksHeaderEl.classList.toggle('is-hidden', validCount === 0);
    }
    socialLinksGridEl.classList.toggle('is-hidden', validCount === 0);
    socialLinksSectionEl.dataset.hasLinks = hasFeatured || validCount > 0 ? 'true' : 'false';
  }

  function applySiteLayout() {
    var layout = DATA.layout || {};
    var hidden = Array.isArray(layout.hiddenSections) ? layout.hiddenSections : [];

    if (publicShellEl) {
      publicShellEl.classList.toggle('layout-header-center', layout.headerAlign === 'center');
      publicShellEl.classList.toggle('layout-width-compact', layout.containerWidth === 'compact');
      publicShellEl.classList.toggle('layout-width-wide', layout.containerWidth === 'wide');
    }

    if (siteWatermarkEl) {
      siteWatermarkEl.classList.toggle('is-hidden', layout.showWatermark === false);
    }
    if (footerLogosWrapEl) {
      footerLogosWrapEl.classList.toggle('is-hidden', layout.showFooterLogos === false);
    }

    if (calculatorLayoutEl) {
      calculatorLayoutEl.classList.toggle(
        'layout-calc-result-first',
        layout.calculatorSideOrder === 'result_first'
      );
    }

    var sectionMap = {
      disclaimer: disclaimerSectionEl,
      calculator: calculatorLayoutEl,
      eligibility: eligibilitySectionEl,
      contact_us: contactSectionEl,
      social_links: socialLinksSectionEl,
    };

    var order = Array.isArray(layout.sectionOrder)
      ? layout.sectionOrder.slice()
      : ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'];
    ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'].forEach(function (id) {
      if (order.indexOf(id) === -1) order.push(id);
    });

    if (publicMainContainer) {
      var isMaintenanceActive =
        maintenanceBannerEl && !maintenanceBannerEl.classList.contains('is-hidden');
      if (maintenanceBannerEl) {
        publicMainContainer.appendChild(maintenanceBannerEl);
      }
      order.forEach(function (secId) {
        var elNode = sectionMap[secId];
        if (!elNode) return;
        publicMainContainer.appendChild(elNode);
        var shouldHide = isMaintenanceActive || hidden.indexOf(secId) !== -1;
        if (secId === 'social_links' && elNode.dataset.hasLinks !== 'true') {
          shouldHide = true;
        }
        if (secId === 'contact_us' && DATA.meta && DATA.meta.showContactSection === false) {
          shouldHide = true;
        }
        elNode.classList.toggle('is-hidden', shouldHide);
      });
    }

    // إعادة ترتيب أسئلة الحاسبة عند التخصيص من الأدمن المخفي
    if (form) {
      var actionsEl = form.querySelector('.form-actions');
      var qOrder = Array.isArray(layout.questionOrder) ? layout.questionOrder : [];
      qOrder.forEach(function (blockId) {
        var blockEl = document.getElementById(blockId);
        if (blockEl && blockEl.parentNode === form) {
          if (actionsEl) {
            form.insertBefore(blockEl, actionsEl);
          } else {
            form.appendChild(blockEl);
          }
        }
      });
      renumberVisibleSteps();
    }
  }

  function getRadioValue(name) {
    var checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : '';
  }

  function clearRadioGroup(name) {
    var radios = form.querySelectorAll('input[name="' + name + '"]');
    radios.forEach(function (radio) {
      radio.checked = false;
    });
  }

  function roundTwoDecimals(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function formatNumber(num) {
    var rounded = roundTwoDecimals(num);
    if (Number.isInteger(rounded)) {
      return String(rounded);
    }
    return String(rounded);
  }

  /**
   * تحويل الأرقام العربية (٠-٩) والفارسية (۰-۹) والفاصلة العربية (٫) إلى صيغة رقمية قياسية
   */
  function parseArabicDecimal(raw) {
    if (typeof raw !== 'string') {
      return { valid: false, empty: true, value: null };
    }
    var trimmed = raw.trim();
    if (!trimmed) {
      return { valid: false, empty: true, value: null };
    }

    var normalized = '';
    for (var i = 0; i < trimmed.length; i++) {
      var ch = trimmed.charAt(i);
      var code = ch.charCodeAt(0);
      if (code >= 0x0660 && code <= 0x0669) {
        normalized += String(code - 0x0660);
      } else if (code >= 0x06f0 && code <= 0x06f9) {
        normalized += String(code - 0x06f0);
      } else if (ch === '\u066B' || ch === '\u060C' || ch === ',') {
        normalized += '.';
      } else {
        normalized += ch;
      }
    }

    if (!/^\d+(\.\d+)?$/.test(normalized)) {
      return { valid: false, empty: false, value: null };
    }

    var numericValue = Number(normalized);
    if (!Number.isFinite(numericValue)) {
      return { valid: false, empty: false, value: null };
    }

    return { valid: true, empty: false, value: numericValue };
  }

  function getSelectedInstitution() {
    var instId = institutionSelect.value;
    return instId ? institutionLookup[instId] || null : null;
  }

  function getSelectedBranch() {
    var inst = getSelectedInstitution();
    if (!inst) {
      return null;
    }
    if (inst.branches.length === 1) {
      return inst.branches[0];
    }
    var branchId = branchSelect.value;
    if (!branchId) {
      return null;
    }
    for (var i = 0; i < inst.branches.length; i++) {
      if (inst.branches[i].id === branchId) {
        return inst.branches[i];
      }
    }
    return null;
  }

  function getActiveAcademicFormula() {
    var institutionType = getRadioValue('institutionType');
    var studentStatus = getRadioValue('studentStatus');
    var branch = getSelectedBranch();

    if (!studentStatus) {
      return null;
    }

    if (studentStatus === 'freshman') {
      if (institutionType === 'university') {
        return {
          key: 'tawjihi_university',
          config: DATA.scoring.academic.formulas.tawjihi_university,
        };
      }
      if (institutionType === 'college') {
        return {
          key: 'tawjihi_college',
          config: DATA.scoring.academic.formulas.tawjihi_college,
        };
      }
      return null;
    }

    // غير مستجد: يعتمد على نظام العلامات المعتمد للفرع المختار
    if (!branch) {
      return null;
    }

    var formulaConfig = DATA.scoring.academic.formulas[branch.gradingSystem];
    if (!formulaConfig) {
      return null;
    }

    return {
      key: branch.gradingSystem,
      config: formulaConfig,
    };
  }

  function populateInstitutions(institutionType) {
    var previousVal = institutionSelect.value;
    institutionSelect.innerHTML = '<option value="">اختر المؤسسة التعليمية...</option>';

    if (!institutionType) {
      return;
    }

    var filtered = DATA.institutions.filter(function (inst) {
      return inst.category === institutionType;
    });

    filtered.forEach(function (inst) {
      var option = document.createElement('option');
      option.value = inst.id;
      var label = inst.name;
      if (inst.branches.length > 1) {
        label += ' (لها أكثر من فرع)';
      } else if (inst.affiliation) {
        label += ' (' + inst.affiliation + ')';
      }
      option.textContent = label;
      institutionSelect.appendChild(option);
    });

    var stillExists = filtered.some(function (inst) {
      return inst.id === previousVal;
    });
    institutionSelect.value = stillExists ? previousVal : '';
  }

  function populateBranches(inst) {
    var previousVal = branchSelect.value;
    branchSelect.innerHTML = '<option value="">اختر فرع المؤسسة...</option>';

    if (!inst || inst.branches.length <= 1) {
      return;
    }

    inst.branches.forEach(function (branch) {
      var option = document.createElement('option');
      option.value = branch.id;
      option.textContent = branch.name;
      branchSelect.appendChild(option);
    });

    var stillExists = inst.branches.some(function (b) {
      return b.id === previousVal;
    });
    branchSelect.value = stillExists ? previousVal : '';
  }

  function renumberVisibleSteps() {
    var blocks = form.querySelectorAll('.question-block');
    var stepNum = 1;
    blocks.forEach(function (block) {
      if (!block.classList.contains('is-hidden')) {
        var idxEl = block.querySelector('.step-index');
        if (idxEl) {
          idxEl.textContent = stepNum + '.';
        }
        stepNum++;
      }
    });
  }

  function setBlockVisibility(el, shouldShow) {
    if (!el) return;
    var wasHidden = el.classList.contains('is-hidden');
    if (shouldShow) {
      el.classList.remove('is-hidden');
      if (wasHidden) {
        el.classList.remove('is-revealing');
        void el.offsetWidth;
        el.classList.add('is-revealing');
      }
    } else {
      el.classList.add('is-hidden');
      el.classList.remove('is-revealing');
    }
  }

  function updateFormProgress() {
    if (!formProgressWrap || !formProgressFill || !formProgressText) return;

    var checks = [Boolean(getRadioValue('certificateType'))];

    if (blockSchoolDistrict && !blockSchoolDistrict.classList.contains('is-hidden')) {
      checks.push(Boolean(schoolDistrictSelect.value && districtLookup[schoolDistrictSelect.value]));
    }

    checks.push(Boolean(getRadioValue('institutionType')));

    if (blockInstitution && !blockInstitution.classList.contains('is-hidden')) {
      checks.push(Boolean(getSelectedInstitution()));
    }

    if (blockBranch && !blockBranch.classList.contains('is-hidden')) {
      checks.push(Boolean(getSelectedBranch()));
    }

    checks.push(Boolean(getRadioValue('studentStatus')));

    if (blockMajor && !blockMajor.classList.contains('is-hidden')) {
      checks.push(Boolean(getRadioValue('majorType')));
    }

    checks.push(Boolean(parseArabicDecimal(gpaInput.value).valid));

    var hasSiblingsVal = getRadioValue('hasSiblings');
    checks.push(Boolean(hasSiblingsVal));

    if (subblockSiblingsCount && !subblockSiblingsCount.classList.contains('is-hidden')) {
      checks.push(Boolean(siblingsCountSelect.value));
    }

    checks.push(Boolean(getRadioValue('hasAid')));

    var total = checks.length;
    var completed = checks.filter(Boolean).length;
    var ratio = total > 0 ? completed / total : 0;
    var pct = Math.round(ratio * 100);

    formProgressText.textContent = completed + ' من ' + total + ' حقول مطلوبة';
    formProgressFill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    if (formProgressBar) {
      formProgressBar.setAttribute('aria-valuenow', String(pct));
    }
    formProgressWrap.classList.toggle('is-complete', completed === total && total > 0);
  }

  function updateDynamicVisibilityAndHints() {
    var certificateType = getRadioValue('certificateType');
    var institutionType = getRadioValue('institutionType');
    var studentStatus = getRadioValue('studentStatus');
    var majorType = getRadioValue('majorType');
    var hasSiblings = getRadioValue('hasSiblings');

    // 1 و 2: نوع الشهادة واللواء المعتمد (لواء المدرسة للأردنية، أو لواء الإقامة الرسمي لغير الأردنية)
    if (certificateType === 'jordanian' || certificateType === 'non_jordanian') {
      setBlockVisibility(blockSchoolDistrict, true);
      foreignDistrictNote.classList.add('is-hidden');
      foreignDistrictNote.textContent = '';

      if (certificateType === 'non_jordanian') {
        schoolDistrictLabelText.textContent = 'لواء مكان الإقامة الرسمي للأسرة داخل الأردن';
        schoolDistrictNote.textContent =
          DATA.meta.foreignDistrictNote ||
          'يُعتمد لواء مكان الإقامة الرسمي للأسرة داخل الأردن (المسجل في الأحوال المدنية/دفتر العائلة).';
      } else {
        schoolDistrictLabelText.textContent = 'لواء مدرسة الثانوية';
        schoolDistrictNote.textContent = DATA.meta.schoolDistrictNote;
      }

      var selectedDistrict = districtLookup[schoolDistrictSelect.value];
      if (selectedDistrict) {
        schoolDistrictMeta.textContent =
          'محافظة ' + selectedDistrict.governorate + ' · ' + selectedDistrict.region;
        schoolDistrictMeta.classList.remove('is-hidden');
      } else {
        schoolDistrictMeta.textContent = '';
        schoolDistrictMeta.classList.add('is-hidden');
      }
    } else {
      setBlockVisibility(blockSchoolDistrict, false);
      foreignDistrictNote.classList.add('is-hidden');
      schoolDistrictMeta.classList.add('is-hidden');
    }

    // 3 و 4 و 5: المؤسسة والفرع
    if (institutionType) {
      setBlockVisibility(blockInstitution, true);
    } else {
      setBlockVisibility(blockInstitution, false);
      institutionSelect.value = '';
    }

    var inst = getSelectedInstitution();
    if (institutionType === 'university') {
      if (inst && inst.branches.length > 1) {
        institutionMultiBranchNote.textContent = DATA.meta.multiBranchSelectedNote;
      } else {
        institutionMultiBranchNote.textContent = DATA.meta.multiBranchGeneralNote;
      }
      institutionMultiBranchNote.classList.remove('is-hidden');
    } else {
      institutionMultiBranchNote.textContent = '';
      institutionMultiBranchNote.classList.add('is-hidden');
    }

    if (inst && inst.branches.length > 1) {
      setBlockVisibility(blockBranch, true);
      institutionAutoBranchMeta.classList.add('is-hidden');
      institutionAutoBranchMeta.textContent = '';

      var selectedBranch = getSelectedBranch();
      if (selectedBranch) {
        branchMeta.textContent =
          'الموقع: لواء ' +
          selectedBranch.district +
          ' · محافظة ' +
          selectedBranch.governorate +
          ' · ' +
          selectedBranch.region +
          ' · ' +
          selectedBranch.gradingLabel;
        branchMeta.classList.remove('is-hidden');
      } else {
        branchMeta.textContent = '';
        branchMeta.classList.add('is-hidden');
      }
    } else if (inst && inst.branches.length === 1) {
      setBlockVisibility(blockBranch, false);
      branchSelect.value = '';
      branchMeta.classList.add('is-hidden');
      var onlyBranch = inst.branches[0];
      institutionAutoBranchMeta.textContent =
        'الفرع المختار تلقائياً: ' +
        onlyBranch.name +
        ' · لواء ' +
        onlyBranch.district +
        ' (' +
        onlyBranch.governorate +
        ' - ' +
        onlyBranch.region +
        ') · ' +
        onlyBranch.gradingLabel;
      institutionAutoBranchMeta.classList.remove('is-hidden');
    } else {
      setBlockVisibility(blockBranch, false);
      branchSelect.value = '';
      branchMeta.classList.add('is-hidden');
      institutionAutoBranchMeta.classList.add('is-hidden');
    }

    // 6 و 7: حالة الطالب والتخصص
    if (studentStatus === 'continuing' && institutionType === 'university') {
      setBlockVisibility(blockMajor, true);
    } else {
      setBlockVisibility(blockMajor, false);
      clearRadioGroup('majorType');
      majorType = '';
    }

    // 8: عنوان حقل المعدل والنطاق المسموح
    if (studentStatus === 'freshman') {
      gpaFieldTitle.textContent =
        certificateType === 'non_jordanian'
          ? 'معدل الثانوية العامة (بعد المعادلة)'
          : 'معدل الثانوية العامة';
      gpaInput.placeholder = 'مثال: 80 أو ٨٠٫٥';
    } else if (studentStatus === 'continuing') {
      if (institutionType === 'university' && majorType === 'medicine_dentistry') {
        gpaFieldTitle.textContent = 'المعدل السنوي';
      } else {
        gpaFieldTitle.textContent = 'المعدل التراكمي';
      }
      var activeBranchForPlaceholder = getSelectedBranch();
      if (activeBranchForPlaceholder && activeBranchForPlaceholder.gradingSystem === 'scale_100') {
        gpaInput.placeholder = 'مثال: 76 أو ٧٦٫٥';
      } else {
        gpaInput.placeholder = 'مثال: 3.2 أو ٣٫٢';
      }
    } else {
      gpaFieldTitle.textContent = 'كم المعدل؟';
      gpaInput.placeholder = 'مثال: 80 أو 3.2 أو ٣٫٢';
    }

    var activeFormula = getActiveAcademicFormula();
    if (activeFormula) {
      gpaRangeHint.textContent =
        activeFormula.config.rangeText +
        ' (يقبل الأرقام العربية ٠-٩ والفاصلة العربية ٫).';
    } else if (studentStatus === 'freshman') {
      gpaRangeHint.textContent =
        'اختر نوع المؤسسة لعرض النطاق المسموح لمعدل الثانوية العامة.';
    } else if (studentStatus === 'continuing') {
      gpaRangeHint.textContent =
        'اختر المؤسسة التعليمية والفرع لعرض النطاق المسموح للمعدل.';
    } else {
      gpaRangeHint.textContent =
        'اختر نوع المؤسسة وحالة الطالب لعرض النطاق المسموح للمعدل.';
    }

    if (certificateType === 'non_jordanian') {
      if (studentStatus === 'continuing') {
        gpaForeignNote.textContent =
          'ملاحظة: للطالب غير المستجد يُدخل المعدل الجامعي أو الكلية المعتمد، بينما للشهادة الأجنبية عند المستجدين يُعتمد المعدل بعد معادلة الشهادة الأجنبية.';
      } else {
        gpaForeignNote.textContent =
          DATA.meta.foreignGpaEquivalencyNote ||
          'ملاحظة للشهادة غير الأردنية: يُدخل المعدل المئوي بعد معادلة الشهادة الأجنبية لدى وزارة التربية والتعليم (من 60 إلى 100).';
      }
      gpaForeignNote.classList.remove('is-hidden');
    } else {
      gpaForeignNote.textContent = '';
      gpaForeignNote.classList.add('is-hidden');
    }

    // 9: الإخوة الدارسون
    if (hasSiblings === 'yes') {
      setBlockVisibility(subblockSiblingsCount, true);
    } else {
      setBlockVisibility(subblockSiblingsCount, false);
      siblingsCountSelect.value = '';
    }

    renumberVisibleSteps();
    updateFormProgress();
  }

  function clearFieldErrors() {
    Object.keys(errorEls).forEach(function (key) {
      var el = errorEls[key];
      if (el) {
        el.textContent = '';
        el.classList.add('is-hidden');
      }
    });

    var invalidControls = form.querySelectorAll('.is-invalid');
    invalidControls.forEach(function (ctrl) {
      ctrl.classList.remove('is-invalid');
    });
  }

  function setFieldError(key, message, controlEl) {
    var el = errorEls[key];
    if (el) {
      el.textContent = message;
      el.classList.remove('is-hidden');
    }
    if (controlEl) {
      controlEl.classList.add('is-invalid');
    }
  }

  function validateAndCollectInputs() {
    var errors = [];
    clearFieldErrors();

    var certificateType = getRadioValue('certificateType');
    if (!certificateType) {
      var msgCert = 'يرجى اختيار نوع شهادة الثانوية العامة.';
      setFieldError('certificateType', msgCert);
      errors.push({ msg: msgCert, focusEl: form.querySelector('input[name="certificateType"]') });
    }

    var schoolDistrictObj = null;
    if (certificateType === 'jordanian' || certificateType === 'non_jordanian') {
      var districtName = schoolDistrictSelect.value;
      if (!districtName || !districtLookup[districtName]) {
        var msgDist =
          certificateType === 'non_jordanian'
            ? 'يرجى اختيار لواء مكان الإقامة الرسمي للأسرة داخل الأردن.'
            : 'يرجى اختيار لواء مدرسة الثانوية.';
        setFieldError('schoolDistrict', msgDist, schoolDistrictSelect);
        errors.push({ msg: msgDist, focusEl: schoolDistrictSelect });
      } else {
        schoolDistrictObj = districtLookup[districtName];
      }
    }

    var institutionType = getRadioValue('institutionType');
    if (!institutionType) {
      var msgInstType = 'يرجى اختيار نوع المؤسسة التعليمية.';
      setFieldError('institutionType', msgInstType);
      errors.push({ msg: msgInstType, focusEl: form.querySelector('input[name="institutionType"]') });
    }

    var inst = getSelectedInstitution();
    if (institutionType && !inst) {
      var msgInst = 'يرجى اختيار المؤسسة التعليمية.';
      setFieldError('institutionId', msgInst, institutionSelect);
      errors.push({ msg: msgInst, focusEl: institutionSelect });
    }

    var branch = getSelectedBranch();
    if (inst && inst.branches.length > 1 && !branch) {
      var msgBranch = 'يرجى اختيار فرع المؤسسة التعليمية.';
      setFieldError('branchId', msgBranch, branchSelect);
      errors.push({ msg: msgBranch, focusEl: branchSelect });
    }

    var studentStatus = getRadioValue('studentStatus');
    if (!studentStatus) {
      var msgStatus = 'يرجى اختيار حالة الطالب (مستجد أو غير مستجد).';
      setFieldError('studentStatus', msgStatus);
      errors.push({ msg: msgStatus, focusEl: form.querySelector('input[name="studentStatus"]') });
    }

    var majorType = getRadioValue('majorType');
    if (studentStatus === 'continuing' && institutionType === 'university' && !majorType) {
      var msgMajor = 'يرجى اختيار التخصص.';
      setFieldError('majorType', msgMajor);
      errors.push({ msg: msgMajor, focusEl: form.querySelector('input[name="majorType"]') });
    }

    // التحقق من المعدل
    var parsedGpa = parseArabicDecimal(gpaInput.value);
    var activeFormula = getActiveAcademicFormula();
    var validGpa = null;

    if (parsedGpa.empty) {
      var msgGpaEmpty = 'يرجى إدخال ' + gpaFieldTitle.textContent + '.';
      setFieldError('gpa', msgGpaEmpty, gpaInput);
      errors.push({ msg: msgGpaEmpty, focusEl: gpaInput });
    } else if (!parsedGpa.valid) {
      var msgGpaFormat = 'صيغة المعدل غير صحيحة. يرجى إدخال رقم صحيح أو عشري باستخدام الأرقام العربية أو الإنجليزية فقط.';
      setFieldError('gpa', msgGpaFormat, gpaInput);
      errors.push({ msg: msgGpaFormat, focusEl: gpaInput });
    } else if (activeFormula) {
      var minVal = activeFormula.config.min;
      var maxVal = activeFormula.config.max;
      if (parsedGpa.value < minVal) {
        var msgGpaLow =
          'المعدل المدخل (' +
          formatNumber(parsedGpa.value) +
          ') أقل من الحد الأدنى المسموح (' +
          minVal +
          ').';
        setFieldError('gpa', msgGpaLow, gpaInput);
        errors.push({ msg: msgGpaLow, focusEl: gpaInput });
      } else if (parsedGpa.value > maxVal) {
        var msgGpaHigh =
          'المعدل المدخل (' +
          formatNumber(parsedGpa.value) +
          ') أكبر من الحد الأقصى المسموح (' +
          maxVal +
          ').';
        setFieldError('gpa', msgGpaHigh, gpaInput);
        errors.push({ msg: msgGpaHigh, focusEl: gpaInput });
      } else {
        validGpa = parsedGpa.value;
      }
    }

    var hasSiblings = getRadioValue('hasSiblings');
    var siblingsOption = null;
    if (!hasSiblings) {
      var msgSib = 'يرجى تحديد ما إذا كان لديك إخوة على مقاعد الدراسة.';
      setFieldError('hasSiblings', msgSib);
      errors.push({ msg: msgSib, focusEl: form.querySelector('input[name="hasSiblings"]') });
    } else if (hasSiblings === 'yes') {
      var sibVal = siblingsCountSelect.value;
      if (!sibVal) {
        var msgSibCount = 'يرجى اختيار عدد الإخوة الدارسين.';
        setFieldError('siblingsCount', msgSibCount, siblingsCountSelect);
        errors.push({ msg: msgSibCount, focusEl: siblingsCountSelect });
      } else {
        DATA.scoring.siblings.options.forEach(function (opt) {
          if (opt.value === sibVal) {
            siblingsOption = opt;
          }
        });
      }
    }

    var hasAid = getRadioValue('hasAid');
    if (!hasAid) {
      var msgAid = 'يرجى تحديد حالة الاستفادة من المعونة الوطنية أو الدعم التكميلي.';
      setFieldError('hasAid', msgAid);
      errors.push({ msg: msgAid, focusEl: form.querySelector('input[name="hasAid"]') });
    }

    var humanitarianId = humanitarianSelect.value || 'none';
    var humanitarianObj = DATA.scoring.humanitarian.cases[0];
    DATA.scoring.humanitarian.cases.forEach(function (c) {
      if (c.id === humanitarianId) {
        humanitarianObj = c;
      }
    });

    return {
      isValid: errors.length === 0,
      errors: errors,
      data: {
        certificateType: certificateType,
        schoolDistrictObj: schoolDistrictObj,
        institutionType: institutionType,
        institution: inst,
        branch: branch,
        studentStatus: studentStatus,
        majorType: majorType,
        gpaLabel: gpaFieldTitle.textContent,
        gpa: validGpa,
        activeFormula: activeFormula,
        hasSiblings: hasSiblings,
        siblingsOption: siblingsOption,
        hasAid: hasAid,
        humanitarian: humanitarianObj,
      },
    };
  }

  function calculatePoints(input) {
    // 1) التحصيل الأكاديمي (من 300)
    var formulaKey = input.activeFormula.key;
    var formula = input.activeFormula.config;
    var rawAcademicPoints = 0;
    var academicNote = formula.label + ' — المعدل المدخل: ' + formatNumber(input.gpa);

    if (formulaKey === 'scale_4_2') {
      var effectiveGpa = Math.min(input.gpa, 4);
      var maxAcademicPoints =
        typeof DATA.scoring.academic.maxPoints === 'number'
          ? DATA.scoring.academic.maxPoints
          : 300;
      rawAcademicPoints = Math.min(
        maxAcademicPoints,
        formula.basePoints + formula.factor * (effectiveGpa - formula.min)
      );
      if (input.gpa > 4) {
        academicNote +=
          ' (يُعتمد كما هو بحد أقصى ' + formatNumber(maxAcademicPoints) + ' نقطة ضمن نظام 4)';
      } else {
        academicNote += ' (يُعتمد كما هو: ' + formatNumber(input.gpa) + ' من 4 بدون تحويل)';
      }
    } else {
      rawAcademicPoints = formula.basePoints + formula.factor * (input.gpa - formula.min);
    }

    var academicPoints = roundTwoDecimals(rawAcademicPoints);

    // 2) الإخوة (من 200)
    var siblingsPoints = 0;
    var siblingsDetail = 'لا يوجد إخوة على مقاعد الدراسة';
    if (input.hasSiblings === 'yes' && input.siblingsOption) {
      siblingsPoints = input.siblingsOption.points;
      siblingsDetail =
        input.siblingsOption.label +
        ' (المحتسب: ' +
        input.siblingsOption.counted +
        ' × ' +
        DATA.scoring.siblings.pointsPerSibling +
        ')';
    }

    // 3) المعونة الوطنية أو الدعم التكميلي (400)
    var aidPoints =
      input.hasAid === 'yes'
        ? DATA.scoring.aid.pointsIfBeneficiary
        : DATA.scoring.aid.pointsIfNot;
    var aidDetail =
      input.hasAid === 'yes'
        ? 'مستفيد من المعونة الوطنية أو الدعم التكميلي'
        : 'غير مستفيد';

    // 4) الموقع الجغرافي (من 100) — يعتمد على لواء مدرسة الثانوية أو لواء الإقامة الرسمي للشهادات غير الأردنية
    var geoPoints = null;
    var geoDetail = '';
    var school = input.schoolDistrictObj;
    var branch = input.branch;
    var geoRules = DATA.scoring.geographic.rules;
    var geoSourcePrefix =
      input.certificateType === 'non_jordanian' ? 'لواء الإقامة الرسمي: ' : 'لواء ';

    if (school.district === branch.district) {
      geoPoints = geoRules.sameDistrict.points;
      geoDetail =
        geoRules.sameDistrict.label +
        ' (' +
        geoSourcePrefix +
        school.district +
        ' ← لواء ' +
        branch.district +
        ')';
    } else if (school.governorate === branch.governorate) {
      geoPoints = geoRules.sameGovernorate.points;
      geoDetail =
        geoRules.sameGovernorate.label +
        ' (' +
        geoSourcePrefix +
        school.district +
        ' ← لواء ' +
        branch.district +
        '، محافظة ' +
        branch.governorate +
        ')';
    } else if (school.region === branch.region) {
      geoPoints = geoRules.sameRegion.points;
      geoDetail =
        geoRules.sameRegion.label +
        ' (محافظة ' +
        school.governorate +
        ' ← محافظة ' +
        branch.governorate +
        '، ' +
        branch.region +
        ')';
    } else {
      geoPoints = geoRules.differentRegion.points;
      geoDetail =
        geoRules.differentRegion.label +
        ' (' +
        school.region +
        ' ← ' +
        branch.region +
        ')';
    }

    // 5) الحالة الإنسانية (+100 اختيارية)
    var humanitarianPoints = input.humanitarian.points;
    var humanitarianDetail =
      humanitarianPoints > 0
        ? input.humanitarian.label + ' (تتطلب اعتماداً رسمياً من اللجنة المختصة)'
        : 'لا يوجد';

    var hasHumanitarian = humanitarianPoints > 0;
    var isGeoMissing = geoPoints === null;

    var baseTotal = null;
    var grandTotal = null;
    var knownSubtotal = roundTwoDecimals(
      academicPoints + siblingsPoints + aidPoints + humanitarianPoints
    );

    if (!isGeoMissing) {
      baseTotal = roundTwoDecimals(academicPoints + siblingsPoints + aidPoints + geoPoints);
      grandTotal = roundTwoDecimals(baseTotal + humanitarianPoints);
    }

    return {
      academic: {
        title: 'التحصيل الأكاديمي (' + input.gpaLabel + ')',
        detail: academicNote,
        points: academicPoints,
        max: DATA.scoring.academic.maxPoints,
      },
      siblings: {
        title: 'الإخوة على مقاعد الدراسة',
        detail: siblingsDetail,
        points: siblingsPoints,
        max: DATA.scoring.siblings.maxPoints,
      },
      aid: {
        title: 'المعونة الوطنية أو الدعم التكميلي',
        detail: aidDetail,
        points: aidPoints,
        max: DATA.scoring.aid.maxPoints,
      },
      geographic: {
        title: 'الموقع الجغرافي',
        detail: geoDetail,
        points: geoPoints,
        max: DATA.scoring.geographic.maxPoints,
      },
      humanitarian: {
        title: 'الحالة الإنسانية (اختيارية)',
        detail: humanitarianDetail,
        points: humanitarianPoints,
        max: DATA.scoring.humanitarian.pointsIfSelected,
      },
      hasHumanitarian: hasHumanitarian,
      isGeoMissing: isGeoMissing,
      baseTotal: baseTotal,
      grandTotal: grandTotal,
      knownSubtotal: knownSubtotal,
    };
  }

  function renderErrors(errors) {
    lastRenderedInput = null;
    lastRenderedResult = null;
    printFallbackNote.classList.add('is-hidden');
    printFallbackNote.textContent = '';
    resultEmpty.classList.add('is-hidden');
    resultOutput.classList.add('is-hidden');
    resultErrorList.innerHTML = '';

    errors.forEach(function (err) {
      var li = document.createElement('li');
      li.textContent = err.msg;
      resultErrorList.appendChild(li);
    });

    resultErrorBanner.classList.remove('is-hidden');
  }

  function createBreakdownSvgIcon(categoryKey) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    function addPath(d) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    function addCircle(cx, cy, r) {
      var c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', String(r));
      svg.appendChild(c);
    }

    if (categoryKey === 'academic') {
      addPath('M22 10v6');
      addPath('M2 10l10-5 10 5-10 5z');
      addPath('M6 12v5c3 3 9 3 12 0v-5');
    } else if (categoryKey === 'siblings') {
      addPath('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2');
      addCircle(9, 7, 4);
      addPath('M22 21v-2a4 4 0 0 0-3-3.87');
      addPath('M16 3.13a4 4 0 0 1 0 7.75');
    } else if (categoryKey === 'aid') {
      addPath('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z');
      addPath('M9 12l2 2 4-4');
    } else if (categoryKey === 'geographic') {
      addPath('M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z');
      addCircle(12, 10, 3);
    } else {
      addPath('M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z');
    }
    return svg;
  }

  function animateHeroScore(targetVal, scaleText, shouldAnimate) {
    if (scoreAnimRafId) {
      window.cancelAnimationFrame(scoreAnimRafId);
      scoreAnimRafId = 0;
    }

    function applyScoreDom(numVal) {
      resultTotalValue.textContent = formatNumber(numVal) + ' ';
      var span = document.createElement('span');
      span.className = 'result-hero-scale';
      span.textContent = scaleText;
      resultTotalValue.appendChild(span);
    }

    var prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!shouldAnimate || prefersReduced || !Number.isFinite(targetVal) || targetVal <= 0) {
      applyScoreDom(targetVal);
      return;
    }

    var duration = 560;
    var startTime = 0;
    var hasDecimal = !Number.isInteger(roundTwoDecimals(targetVal));

    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      var elapsed = timestamp - startTime;
      var progress = Math.min(1, elapsed / duration);
      var eased = progress >= 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      var current = targetVal * eased;
      if (!hasDecimal && progress < 1) {
        current = Math.round(current);
      }
      applyScoreDom(progress >= 1 ? targetVal : current);
      if (progress < 1) {
        scoreAnimRafId = window.requestAnimationFrame(step);
      } else {
        scoreAnimRafId = 0;
      }
    }

    applyScoreDom(0);
    scoreAnimRafId = window.requestAnimationFrame(step);
  }

  function renderResult(input, result, shouldAnimate) {
    lastRenderedInput = input;
    lastRenderedResult = result;
    printFallbackNote.classList.add('is-hidden');
    printFallbackNote.textContent = '';
    resultEmpty.classList.add('is-hidden');
    resultErrorBanner.classList.add('is-hidden');
    resultOutput.classList.remove('is-hidden');

    if (shouldAnimate) {
      resultOutput.classList.remove('is-revealing');
      void resultOutput.offsetWidth;
      resultOutput.classList.add('is-revealing');
    } else {
      resultOutput.classList.remove('is-revealing');
    }

    var heroTargetScore = 0;
    var heroScaleText = '';
    var heroMaxDenominator = DATA.scoring.baseMaxTotal || 1000;

    if (result.isGeoMissing) {
      resultTotalLabel.textContent = 'المجموع الجزئي للبنود المحتسبة';
      heroTargetScore = result.knownSubtotal;
      heroScaleText = 'نقطة (دون الموقع الجغرافي)';
      heroMaxDenominator = DATA.scoring.baseMaxTotal || 1000;
      resultBaseSeparate.classList.add('is-hidden');
      resultIncompleteAlert.textContent = DATA.foreignIncompleteMessage;
      resultIncompleteAlert.classList.remove('is-hidden');
    } else {
      resultIncompleteAlert.classList.add('is-hidden');
      resultIncompleteAlert.textContent = '';

      if (result.hasHumanitarian) {
        resultTotalLabel.textContent = 'المجموع الكلي التقديري (مع الحالة الإنسانية)';
        heroTargetScore = result.grandTotal;
        heroScaleText = 'من ' + DATA.scoring.withHumanitarianMaxTotal;
        heroMaxDenominator = DATA.scoring.withHumanitarianMaxTotal || 1100;
        resultBaseValue.textContent =
          formatNumber(result.baseTotal) + ' من ' + DATA.scoring.baseMaxTotal;
        resultBaseSeparate.classList.remove('is-hidden');
      } else {
        resultTotalLabel.textContent = 'المجموع الأساسي التقديري';
        heroTargetScore = result.baseTotal;
        heroScaleText = 'من ' + DATA.scoring.baseMaxTotal;
        heroMaxDenominator = DATA.scoring.baseMaxTotal || 1000;
        resultBaseSeparate.classList.add('is-hidden');
      }
    }

    animateHeroScore(heroTargetScore, heroScaleText, shouldAnimate);

    if (resultScoreMeterFill) {
      var meterRatio = Math.min(1, Math.max(0, heroTargetScore / heroMaxDenominator));
      if (shouldAnimate) {
        resultScoreMeterFill.style.transform = 'scaleX(0)';
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            resultScoreMeterFill.style.transform = 'scaleX(' + meterRatio.toFixed(4) + ')';
          });
        });
      } else {
        resultScoreMeterFill.style.transform = 'scaleX(' + meterRatio.toFixed(4) + ')';
      }
    }

    // تفصيل كل بند
    var items = [
      { key: 'academic', item: result.academic },
      { key: 'siblings', item: result.siblings },
      { key: 'aid', item: result.aid },
      { key: 'geographic', item: result.geographic },
      { key: 'humanitarian', item: result.humanitarian },
    ];

    breakdownList.innerHTML = '';
    items.forEach(function (entry, idx) {
      var item = entry.item;
      var li = document.createElement('li');
      li.className = 'breakdown-item';
      if (shouldAnimate) {
        li.style.animationDelay = idx * 55 + 'ms';
      }

      var mainDiv = document.createElement('div');
      mainDiv.className = 'breakdown-main';

      var iconSpan = document.createElement('span');
      iconSpan.className = 'breakdown-icon';
      iconSpan.setAttribute('aria-hidden', 'true');
      iconSpan.appendChild(createBreakdownSvgIcon(entry.key));

      var infoDiv = document.createElement('div');
      infoDiv.className = 'breakdown-info';

      var titleSpan = document.createElement('span');
      titleSpan.className = 'breakdown-title';
      titleSpan.textContent = item.title;

      var detailSpan = document.createElement('span');
      detailSpan.className = 'breakdown-detail';
      detailSpan.textContent = item.detail;

      infoDiv.appendChild(titleSpan);
      infoDiv.appendChild(detailSpan);
      mainDiv.appendChild(iconSpan);
      mainDiv.appendChild(infoDiv);

      var pointsDiv = document.createElement('div');
      pointsDiv.className = 'breakdown-points tabular-nums';

      var maxSpan = document.createElement('span');
      maxSpan.className = 'breakdown-max';

      if (item.points === null) {
        pointsDiv.textContent = 'غير محدد ';
        maxSpan.textContent = '/ ' + item.max;
      } else {
        pointsDiv.textContent = formatNumber(item.points) + ' ';
        maxSpan.textContent = 'من ' + item.max;
      }
      pointsDiv.appendChild(maxSpan);

      li.appendChild(mainDiv);
      li.appendChild(pointsDiv);
      breakdownList.appendChild(li);
    });

    // ملخص اختيارات الطالب للطباعة والمراجعة
    var certLabel =
      input.certificateType === 'jordanian'
        ? 'أردنية (لواء المدرسة: ' +
          input.schoolDistrictObj.district +
          ' · محافظة ' +
          input.schoolDistrictObj.governorate +
          ' · ' +
          input.schoolDistrictObj.region +
          ')'
        : 'غير أردنية — بعد المعادلة (لواء الإقامة الرسمي: ' +
          input.schoolDistrictObj.district +
          ' · محافظة ' +
          input.schoolDistrictObj.governorate +
          ' · ' +
          input.schoolDistrictObj.region +
          ')';
    var statusLabel = input.studentStatus === 'freshman' ? 'مستجد' : 'غير مستجد';
    var instTypeLabel = input.institutionType === 'university' ? 'جامعة حكومية' : 'كلية حكومية';

    resultMetaSummary.innerHTML = '';
    var metaLines = [
      'الشهادة الثانوية: ' + certLabel,
      'المؤسسة: ' + input.institution.name + ' (' + instTypeLabel + ')',
      'الفرع: ' + input.branch.name + ' — لواء ' + input.branch.district,
      'حالة الطالب: ' + statusLabel,
    ];
    if (input.studentStatus === 'continuing' && input.institutionType === 'university') {
      metaLines.push(
        'التخصص: ' +
          (input.majorType === 'medicine_dentistry' ? 'طب بشري أو طب أسنان' : 'تخصص آخر')
      );
    }

    metaLines.forEach(function (text) {
      var row = document.createElement('div');
      row.textContent = text;
      resultMetaSummary.appendChild(row);
    });
  }

  function runCalculation(shouldScroll, recordAnalytics) {
    var validation = validateAndCollectInputs();
    if (!validation.isValid) {
      if (recordAnalytics && window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackCalculateError();
      }
      renderErrors(validation.errors);
      if (shouldScroll) {
        if (validation.errors[0] && validation.errors[0].focusEl) {
          validation.errors[0].focusEl.focus({ preventScroll: false });
        }
        resultErrorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }

    var result = calculatePoints(validation.data);
    renderResult(validation.data, result, Boolean(shouldScroll));

    if (recordAnalytics && window.GRANTS_ANALYTICS) {
      window.GRANTS_ANALYTICS.trackCalculateSuccess(validation.data, result);
    }

    if (shouldScroll && window.innerWidth < 960) {
      resultOutput.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var LOGO_PATHS = {
    eng: '/assets/aistudio/1795908643005_0afe5ae3.png',
    tasharak: '/assets/aistudio/___________-__________-01_dbef3ec4.png',
  };

  var logoDataUrlCache = {
    eng: '',
    tasharak: '',
  };

  function preloadLogoAsDataUrl(key, path) {
    if (typeof fetch !== 'function' || typeof FileReader !== 'function') {
      return Promise.resolve('');
    }
    return fetch(path)
      .then(function (res) {
        if (!res.ok) return '';
        return res.blob();
      })
      .then(function (blob) {
        if (!blob) return '';
        return new Promise(function (resolve) {
          var reader = new FileReader();
          reader.onloadend = function () {
            if (typeof reader.result === 'string') {
              logoDataUrlCache[key] = reader.result;
              resolve(reader.result);
            } else {
              resolve('');
            }
          };
          reader.onerror = function () {
            resolve('');
          };
          reader.readAsDataURL(blob);
        });
      })
      .catch(function () {
        return '';
      });
  }

  function ensureLogosPreloaded() {
    return Promise.all([
      logoDataUrlCache.eng ? Promise.resolve(logoDataUrlCache.eng) : preloadLogoAsDataUrl('eng', LOGO_PATHS.eng),
      logoDataUrlCache.tasharak
        ? Promise.resolve(logoDataUrlCache.tasharak)
        : preloadLogoAsDataUrl('tasharak', LOGO_PATHS.tasharak),
    ]);
  }

  function getCertificateLogoSrc(key) {
    if (logoDataUrlCache[key]) {
      return logoDataUrlCache[key];
    }
    var origin = window.location && window.location.origin ? window.location.origin : '';
    return origin + LOGO_PATHS[key];
  }

  ensureLogosPreloaded();

  function downloadPrintableReport() {
    if (!lastRenderedInput || !lastRenderedResult) {
      return;
    }

    ensureLogosPreloaded().then(function () {
      var input = lastRenderedInput;
      var result = lastRenderedResult;
      if (!input || !result) {
        return;
      }

      var items = [
        result.academic,
        result.siblings,
        result.aid,
        result.geographic,
        result.humanitarian,
      ];

      var rowsHtml = items
        .map(function (item) {
          var ptsText =
            item.points === null
              ? 'غير محدد / ' + item.max
              : formatNumber(item.points) + ' من ' + item.max;
          return (
            '<tr>' +
            '<td><strong>' + escapeHtml(item.title) + '</strong><div class="sub">' + escapeHtml(item.detail) + '</div></td>' +
            '<td class="num">' + escapeHtml(ptsText) + '</td>' +
            '</tr>'
          );
        })
        .join('');

      var totalLine = '';
      if (result.isGeoMissing) {
        totalLine =
          '<p class="total">' + escapeHtml(DATA.foreignIncompleteMessage) + '</p>' +
          '<p>المجموع الجزئي للبنود المحتسبة: <strong>' + escapeHtml(formatNumber(result.knownSubtotal)) + '</strong></p>';
      } else if (result.hasHumanitarian) {
        totalLine =
          '<p class="total">المجموع الكلي التقديري: <strong>' + escapeHtml(formatNumber(result.grandTotal)) + ' من ' + DATA.scoring.withHumanitarianMaxTotal + '</strong></p>' +
          '<p>المجموع الأساسي (بدون الحالة الإنسانية): <strong>' + escapeHtml(formatNumber(result.baseTotal)) + ' من ' + DATA.scoring.baseMaxTotal + '</strong></p>';
      } else {
        totalLine =
          '<p class="total">المجموع الأساسي التقديري: <strong>' + escapeHtml(formatNumber(result.baseTotal)) + ' من ' + DATA.scoring.baseMaxTotal + '</strong></p>';
      }

      var certLabel =
        input.certificateType === 'jordanian'
          ? 'أردنية (لواء المدرسة: ' +
            input.schoolDistrictObj.district +
            ' · محافظة ' +
            input.schoolDistrictObj.governorate +
            ' · ' +
            input.schoolDistrictObj.region +
            ')'
          : 'غير أردنية — بعد المعادلة (لواء الإقامة الرسمي: ' +
            input.schoolDistrictObj.district +
            ' · محافظة ' +
            input.schoolDistrictObj.governorate +
            ' · ' +
            input.schoolDistrictObj.region +
            ')';
      var statusLabel = input.studentStatus === 'freshman' ? 'مستجد' : 'غير مستجد';

      var engLogoSrc = escapeHtml(getCertificateLogoSrc('eng'));
      var tasharakLogoSrc = escapeHtml(getCertificateLogoSrc('tasharak'));
      var watermarkLabel = escapeHtml(
        DATA.meta.engineeringCommitteeName + ' • ' + DATA.meta.tasharakName
      );

      var htmlDoc =
        '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8" />' +
        '<title>' + escapeHtml(DATA.meta.siteTitle) + '</title>' +
        '<style>' +
        '*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
        'body{font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;background:#FFF9EF;color:#23080B;margin:24px;line-height:1.7;}' +
        '.card{position:relative;overflow:hidden;max-width:780px;margin:0 auto;background:#fff;border:2px solid #960112;border-radius:14px;padding:28px;}' +
        '.cert-watermark{position:absolute;inset:0;z-index:0;pointer-events:none;user-select:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:64px;transform:rotate(-18deg);opacity:0.085;}' +
        '.cert-wm-stamp{display:flex;flex-direction:column;align-items:center;gap:8px;}' +
        '.cert-wm-logos{display:flex;align-items:center;justify-content:center;gap:24px;}' +
        '.cert-wm-logos img{height:68px;width:auto;max-width:130px;object-fit:contain;background:#FFFFFF;border-radius:8px;padding:3px;}' +
        '.cert-wm-text{font-size:13px;font-weight:bold;color:#5E000B;white-space:nowrap;}' +
        '.cert-body{position:relative;z-index:1;}' +
        '.cert-header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding-bottom:16px;margin-bottom:16px;border-bottom:3px solid #FFA800;}' +
        '.cert-header img{height:62px;width:auto;max-width:140px;object-fit:contain;background:#FFFFFF;border-radius:8px;padding:3px;}' +
        '.cert-title-box{text-align:center;flex:1;}' +
        'h1{margin:0 0 4px;color:#5E000B;font-size:21px;}' +
        '.cert-sub{font-size:13px;color:#5C3A3E;margin:0;}' +
        '.note{background:rgba(253,245,230,0.9);border:1px solid #FFA800;padding:12px;border-radius:8px;font-size:13px;margin:14px 0;}' +
        '.hero{background:linear-gradient(135deg,#5E000B 0%,#960112 100%);color:#fff;padding:16px 18px;border-radius:10px;border-bottom:3px solid #FFA800;margin:16px 0;}' +
        '.total{font-size:20px;margin:0 0 6px;}' +
        'table{width:100%;border-collapse:collapse;margin-top:12px;background:transparent;}' +
        'td{padding:10px 8px;border-bottom:1px solid rgba(94,0,11,0.14);vertical-align:top;}' +
        'td.num{text-align:left;white-space:nowrap;font-weight:bold;color:#5E000B;}' +
        '.sub{font-size:12px;color:#5C3A3E;margin-top:2px;}' +
        '.meta{font-size:13px;color:#5C3A3E;margin-top:14px;background:rgba(253,245,230,0.78);border:1px solid rgba(94,0,11,0.14);padding:10px 12px;border-radius:8px;}' +
        '.footer{margin-top:20px;padding-top:14px;border-top:1px solid rgba(94,0,11,0.14);display:flex;flex-direction:column;align-items:center;gap:10px;font-size:12px;color:#5C3A3E;text-align:center;}' +
        '.footer-logos{display:flex;align-items:center;justify-content:center;gap:22px;}' +
        '.footer-logos img{height:48px;width:auto;max-width:120px;object-fit:contain;background:#FFFFFF;border-radius:8px;padding:3px;}' +
        '.print-trigger{margin-top:16px;padding:10px 20px;background:#960112;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:bold;}' +
        '@media print{body{background:#fff;margin:0;}.card{border:2px solid #960112;box-shadow:none;}.print-trigger{display:none;}.cert-watermark{opacity:0.1;}}' +
        '</style></head><body><div class="card">' +
        '<div class="cert-watermark" aria-hidden="true">' +
        '<div class="cert-wm-stamp"><div class="cert-wm-logos"><img src="' + engLogoSrc + '" alt="" /><img src="' + tasharakLogoSrc + '" alt="" /></div><span class="cert-wm-text">' + watermarkLabel + '</span></div>' +
        '<div class="cert-wm-stamp"><div class="cert-wm-logos"><img src="' + engLogoSrc + '" alt="" /><img src="' + tasharakLogoSrc + '" alt="" /></div><span class="cert-wm-text">' + watermarkLabel + '</span></div>' +
        '</div>' +
        '<div class="cert-body">' +
        '<div class="cert-header">' +
        '<img src="' + engLogoSrc + '" alt="' + escapeHtml(DATA.meta.engineeringCommitteeName) + '" />' +
        '<div class="cert-title-box"><h1>' + escapeHtml(DATA.meta.siteTitle) + '</h1><p class="cert-sub">شهادة تقدير النقاط التقديرية للطلبة</p></div>' +
        '<img src="' + tasharakLogoSrc + '" alt="' + escapeHtml(DATA.meta.tasharakName) + '" />' +
        '</div>' +
        '<div class="note"><strong>' + escapeHtml(DATA.meta.disclaimerTitle) + ':</strong> ' + escapeHtml(DATA.meta.disclaimerText) + '</div>' +
        '<div class="hero">' + totalLine + '</div>' +
        '<table>' + rowsHtml + '</table>' +
        '<div class="meta">' +
        '<div>الشهادة الثانوية: ' + escapeHtml(certLabel) + '</div>' +
        '<div>المؤسسة: ' + escapeHtml(input.institution.name) + ' — الفرع: ' + escapeHtml(input.branch.name) + ' (لواء ' + escapeHtml(input.branch.district) + ')</div>' +
        '<div>حالة الطالب: ' + escapeHtml(statusLabel) + '</div>' +
        '</div>' +
        '<button class="print-trigger" onclick="window.print()">طباعة الشهادة</button>' +
        '<div class="footer">' +
        '<div class="footer-logos"><img src="' + engLogoSrc + '" alt="" /><img src="' + tasharakLogoSrc + '" alt="" /></div>' +
        '<div>' + escapeHtml(DATA.meta.footerLine) + '</div>' +
        '</div>' +
        '</div>' +
        '</div></body></html>';

      var blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'نتيجة-حاسبة-المنح-والقروض.html';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    });
  }

  function handlePrint() {
    printFallbackNote.classList.add('is-hidden');
    printFallbackNote.textContent = '';

    var printTriggered = false;
    function onBeforePrint() {
      printTriggered = true;
    }

    window.addEventListener('beforeprint', onBeforePrint, { once: true });

    try {
      window.print();
    } catch (e) {
      printTriggered = false;
    }

    setTimeout(function () {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!printTriggered) {
        printFallbackNote.textContent =
          'تعذر فتح نافذة الطباعة من داخل هذا المتصفح أو نافذة المعاينة؛ استخدم زر «تنزيل نسخة للطباعة» لحفظ النتيجة وطباعتها.';
        printFallbackNote.classList.remove('is-hidden');
      }
    }, 350);
  }

  function resetAll() {
    if (scoreAnimRafId) {
      window.cancelAnimationFrame(scoreAnimRafId);
      scoreAnimRafId = 0;
    }
    hasAttemptedSubmit = false;
    lastRenderedInput = null;
    lastRenderedResult = null;
    form.reset();
    populateInstitutions('');
    populateBranches(null);
    clearFieldErrors();
    updateDynamicVisibilityAndHints();

    if (resultScoreMeterFill) {
      resultScoreMeterFill.style.transform = 'scaleX(0)';
    }
    printFallbackNote.classList.add('is-hidden');
    printFallbackNote.textContent = '';
    resultErrorBanner.classList.add('is-hidden');
    resultOutput.classList.remove('is-revealing');
    resultOutput.classList.add('is-hidden');
    resultEmpty.classList.remove('is-hidden');
  }

  function bindEvents() {
    // عند تغيير نوع المؤسسة نعيد تعبئة المؤسسات
    var instTypeRadios = form.querySelectorAll('input[name="institutionType"]');
    instTypeRadios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        populateInstitutions(radio.value);
        populateBranches(null);
        updateDynamicVisibilityAndHints();
        if (hasAttemptedSubmit) {
          runCalculation(false);
        }
      });
    });

    // عند تغيير المؤسسة نعيد تعبئة الفروع إذا كان لها أكثر من فرع
    institutionSelect.addEventListener('change', function () {
      var inst = getSelectedInstitution();
      populateBranches(inst);
      updateDynamicVisibilityAndHints();
      if (hasAttemptedSubmit) {
        runCalculation(false);
      }
    });

    // باقي التغييرات في النموذج
    form.addEventListener('change', function (e) {
      if (e.target.name === 'institutionType' || e.target === institutionSelect) {
        return;
      }
      updateDynamicVisibilityAndHints();
      if (hasAttemptedSubmit) {
        runCalculation(false);
      }
    });

    gpaInput.addEventListener('input', function () {
      updateFormProgress();
      if (hasAttemptedSubmit) {
        runCalculation(false);
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hasAttemptedSubmit = true;
      if (window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackCalculateStart();
      }
      runCalculation(true, true);
    });

    resetBtn.addEventListener('click', function () {
      if (window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackAction('reset');
      }
      resetAll();
    });
    resultResetBtn.addEventListener('click', function () {
      if (window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackAction('reset');
      }
      resetAll();
    });
    printBtn.addEventListener('click', function () {
      if (window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackAction('print');
      }
      handlePrint();
    });
    downloadReportBtn.addEventListener('click', function () {
      if (window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackAction('download');
      }
      downloadPrintableReport();
    });

    eligibilityToggle.addEventListener('click', function () {
      var isExpanded = eligibilityToggle.getAttribute('aria-expanded') === 'true';
      eligibilityToggle.setAttribute('aria-expanded', isExpanded ? 'false' : 'true');
      eligibilityContent.classList.toggle('is-open', !isExpanded);
      eligibilityContent.setAttribute('aria-hidden', isExpanded ? 'true' : 'false');
      if (!isExpanded && window.GRANTS_ANALYTICS) {
        window.GRANTS_ANALYTICS.trackAction('eligibility');
      }
    });

    if (contactFormEl) {
      contactFormEl.addEventListener('submit', function (e) {
        e.preventDefault();
        handleContactSubmit();
      });
    }
    if (contactNameIn) contactNameIn.addEventListener('input', refreshContactMailtoHref);
    if (contactReplyIn) contactReplyIn.addEventListener('input', refreshContactMailtoHref);
    if (contactSubjectIn) contactSubjectIn.addEventListener('input', refreshContactMailtoHref);
    if (contactMessageIn) contactMessageIn.addEventListener('input', refreshContactMailtoHref);
  }

  function getSanitizedTargetContactEmail() {
    var raw = DATA && DATA.meta && DATA.meta.contactEmail ? String(DATA.meta.contactEmail).trim() : '';
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : '';
  }

  function getContactSourceTag() {
    var tag =
      DATA && DATA.meta && DATA.meta.contactSourceTag
        ? String(DATA.meta.contactSourceTag).trim()
        : '';
    return tag || 'حاسبة نقاط القروض والمنح';
  }

  function buildContactMailtoUrl(email, senderName, senderContact, subject, message) {
    var sourceTag = getContactSourceTag();
    var mailSubj = '[' + sourceTag + '] ' + (subject || 'رسالة من زائر');
    var bodyLines = [
      'المصدر: ' + sourceTag,
      'الاسم: ' + (senderName || '-'),
      'وسيلة التواصل: ' + (senderContact || '-'),
      '--------------------------------',
      message || '',
    ];
    return (
      'mailto:' +
      encodeURIComponent(email) +
      '?subject=' +
      encodeURIComponent(mailSubj) +
      '&body=' +
      encodeURIComponent(bodyLines.join('\n'))
    );
  }

  function refreshContactMailtoHref() {
    if (!contactMailtoBtn) return;
    var email = getSanitizedTargetContactEmail();
    if (!email) {
      contactMailtoBtn.classList.add('is-hidden');
      return;
    }
    contactMailtoBtn.classList.remove('is-hidden');
    contactMailtoBtn.href = buildContactMailtoUrl(
      email,
      contactNameIn ? contactNameIn.value.trim() : '',
      contactReplyIn ? contactReplyIn.value.trim() : '',
      contactSubjectIn ? contactSubjectIn.value.trim() : '',
      contactMessageIn ? contactMessageIn.value.trim() : ''
    );
  }

  function renderContactSection() {
    if (!contactSectionEl) return;
    if (contactHeadingEl) {
      contactHeadingEl.textContent = (DATA.meta && DATA.meta.contactTitle) || 'راسلنا وأرسل استفسارك';
    }
    if (contactSubtitleEl) {
      contactSubtitleEl.textContent =
        (DATA.meta && DATA.meta.contactSubtitle) ||
        'هل لديك استفسار أو ملاحظة؟ أرسل لنا رسالتك مباشرة مع تحديد وسيلة التواصل للرد عليك.';
    }
    refreshContactMailtoHref();
  }

  function showContactStatus(msg, isError) {
    if (!contactStatusEl) return;
    contactStatusEl.textContent = msg;
    contactStatusEl.className = 'contact-status ' + (isError ? 'is-error' : 'is-success');
  }

  async function handleContactSubmit() {
    if (!contactFormEl || !contactNameIn || !contactMessageIn) return;
    var senderName = contactNameIn.value.trim();
    var senderContact = contactReplyIn ? contactReplyIn.value.trim() : '';
    var subject = contactSubjectIn ? contactSubjectIn.value.trim() : '';
    var message = contactMessageIn.value.trim();

    if (senderName.length < 2) {
      showContactStatus('يرجى كتابة الاسم الكامل (حرفان على الأقل).', true);
      contactNameIn.focus();
      return;
    }
    if (message.length < 3) {
      showContactStatus('يرجى كتابة نص الرسالة بشكل واضح قبل الإرسال.', true);
      contactMessageIn.focus();
      return;
    }

    var cooldownKey = 'gc_contact_last_sent_v1';
    try {
      var lastTs = Number(sessionStorage.getItem(cooldownKey) || '0');
      if (lastTs && Date.now() - lastTs < 25000) {
        showContactStatus('يرجى الانتظار بضع ثوانٍ قبل إرسال رسالة أخرى.', true);
        return;
      }
    } catch (e) {}

    var targetEmail = getSanitizedTargetContactEmail();
    var sourceTag = getContactSourceTag();
    var deviceType = window.innerWidth && window.innerWidth < 768 ? 'mobile' : 'desktop';

    if (contactSubmitBtn) contactSubmitBtn.disabled = true;
    showContactStatus('جارٍ إرسال رسالتك...', false);

    var dbSaved = false;
    var emailDispatched = false;

    if (window.GRANTS_FIREBASE && typeof window.GRANTS_FIREBASE.submitContactMessage === 'function') {
      try {
        await window.GRANTS_FIREBASE.submitContactMessage({
          senderName: senderName,
          senderContact: senderContact,
          subject: subject,
          message: message,
          sourceTag: sourceTag,
          targetEmail: targetEmail,
          device: deviceType,
        });
        dbSaved = true;
      } catch (e) {}
    }

    if (targetEmail) {
      try {
        var emailPayload = {
          _subject: '📩 [' + sourceTag + '] ' + (subject || 'رسالة جديدة من زائر'),
          المصدر: sourceTag + ' (الموقع الإلكتروني)',
          تنبيه_المصدر: 'هذه الرسالة واردة من نموذج التواصل في موقع ' + sourceTag,
          اسم_المرسل: senderName,
          وسيلة_التواصل_أو_البريد: senderContact || 'لم يُحدد',
          الموضوع: subject || 'استفسار عام',
          نص_الرسالة: message,
          رابط_الموقع: window.location.origin,
          _template: 'table',
          _captcha: 'false',
        };
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderContact)) {
          emailPayload._replyto = senderContact;
        }
        var resp = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(targetEmail), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(emailPayload),
        });
        if (resp.ok) {
          var resJson = await resp.json().catch(function () {
            return {};
          });
          if (resJson && (resJson.success === 'true' || resJson.success === true)) {
            emailDispatched = true;
          }
        }
      } catch (e) {}
    }

    if (contactSubmitBtn) contactSubmitBtn.disabled = false;

    if (emailDispatched || dbSaved) {
      try {
        sessionStorage.setItem(cooldownKey, String(Date.now()));
      } catch (e) {}
      if (emailDispatched) {
        showContactStatus(
          'تم إرسال رسالتك بنجاح إلى البريد المخصص لـ (' + sourceTag + '). شكراً لتواصلك معنا!',
          false
        );
      } else if (targetEmail) {
        refreshContactMailtoHref();
        showContactStatus(
          'تم استلام وحفظ رسالتك بنجاح. يمكنك أيضاً إرسال نسخة مباشرة عبر زر «إرسال عبر تطبيق البريد» بجانب زر الإرسال.',
          false
        );
      } else {
        showContactStatus('تم استلام رسالتك وحفظها لدى إدارة الموقع بنجاح. شكراً لتواصلك!', false);
      }
      if (contactMessageIn) contactMessageIn.value = '';
      if (contactSubjectIn) contactSubjectIn.value = '';
    } else if (targetEmail) {
      refreshContactMailtoHref();
      showContactStatus(
        'تعذر الإرسال التلقائي من المتصفح حالياً؛ يرجى الضغط على زر «إرسال عبر تطبيق البريد» لإرسال رسالتك مباشرة.',
        true
      );
    } else {
      showContactStatus('تعذر إرسال الرسالة حالياً. يرجى المحاولة لاحقاً.', true);
    }
  }

  window.REBUILD_CALCULATOR_UI = function () {
    buildLookups();
    populateStaticTextsAndLists();
    populateInstitutions(getRadioValue('institutionType'));
    populateBranches(getSelectedInstitution());
    updateDynamicVisibilityAndHints();
    if (hasAttemptedSubmit) {
      runCalculation(false, false);
    }
  };

  buildLookups();
  populateStaticTextsAndLists();
  updateDynamicVisibilityAndHints();
  bindEvents();

  if (
    window.GRANTS_ANALYTICS &&
    window.location.hash !== '#' + ['/sys', 'ctrl', '9x4k7m2q', 'j0rd4n'].join('-') &&
    window.location.hash !== '#' + ['/root', 'vault', '8z3p6w9n', 'master'].join('-')
  ) {
    window.GRANTS_ANALYTICS.trackVisit();
  }
})();
