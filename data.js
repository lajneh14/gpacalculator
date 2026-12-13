/**
 * ملف البيانات المركزي لحاسبة نقاط المنح والقروض الداخلية - الأردن
 * يحتوي على جميع الأسماء والنقاط والمعادلات والشروط لتسهيل تعديلها مستقبلاً من مكان واحد.
 */
window.GRANTS_CALCULATOR_DATA = {
  meta: {
    siteTitle: 'حاسبة نقاط المنح والقروض الداخلية',
    siteSubtitle: 'لطلبة الجامعات والكليات الحكومية في الأردن',
    disclaimerTitle: 'تنويه: هذا موقع غير رسمي',
    disclaimerText:
      'هذه الحاسبة أداة تقديرية وتوعوية مستقلة، ولا تتبع وزارة التعليم العالي والبحث العلمي أو مديرية البعثات. النتائج المعروضة تقديرية ولا تمثل قراراً رسمياً، ولا تضمن ترشيح الطالب أو حصوله على منحة أو قرض. يتحمل الطالب مسؤولية التأكد من شروط وتعليمات التقديم الرسمية.',
    footerLine:
      'صُمم لخدمة طلبة الكليات والجامعات الحكومية الأردنية • لجنة كلية الهندسة والتجمع الشبابي تشارك',
    engineeringCommitteeName: 'لجنة كلية الهندسة',
    tasharakName: 'التجمع الشبابي تشارك',
    schoolDistrictNote:
      'ملاحظة: اللواء المطلوب هو لواء مدرسة الثانوية (المكتوب على شهادة الثانوية العامة).',
    foreignDistrictNote:
      'الشهادة الصادرة من خارج الأردن: يتم ربط طلب المنح والقروض إلكترونياً ببيانات دائرة الأحوال المدنية والجوازات، فيُعتمد لواء مكان الإقامة الرسمي للأسرة داخل الأردن (المسجل في الأحوال المدنية/دفتر العائلة) لتحديد اللواء الذي ينافس عليه الطالب وقياس بُعده عن الجامعة.',
    foreignGpaEquivalencyNote:
      'ملاحظة للشهادة غير الأردنية: يُدخل المعدل المئوي بعد معادلة الشهادة الأجنبية لدى وزارة التربية والتعليم (من 60 إلى 100).',
    multiBranchGeneralNote:
      'تنويه: تتوفر أكثر من فرع لكل من الجامعة الأردنية والجامعة الألمانية الأردنية، وسيظهر اختيار الفرع عند تحديدهما.',
    multiBranchSelectedNote:
      'تنويه: لهذه الجامعة أكثر من فرع، يرجى تحديد الفرع في السؤال التالي.',
    socialLinksTitle: 'صفحاتنا الرسمية والتواصل',
    socialLinksSubtitle: 'تابعوا أحدث الإعلانات والإرشادات الطلابية عبر صفحاتنا الرسمية.',
    calculatorLinkTitle: 'حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية',
    calculatorLinkSubtitle: 'الانتقال المباشر إلى حاسبة المعدل الأكاديمي لطلبة الجامعات الحكومية',
    calculatorLinkUrl: '',
    showCalculatorLink: true,
    eligibilityTitle: 'شروط أهلية الطالب',
    contactEmail: '',
    showContactSection: true,
    contactTitle: 'راسلنا وأرسل استفسارك',
    contactSubtitle:
      'هل لديك استفسار أو ملاحظة؟ أرسل لنا رسالتك مباشرة مع تحديد وسيلة التواصل للرد عليك.',
    contactSourceTag: 'حاسبة نقاط القروض والمنح',
  },

  // قيمة الموقع الجغرافي للشهادة غير الأردنية (لم تُعتمد قاعدة نقاط موقع بعد)
  foreignGeoPoints: null,
  foreignVirtualDistrict: {
    id: 'foreign-virtual-district',
    name: 'لواء اعتباري (شهادة ثانوية غير أردنية)',
    governorate: null,
    region: null,
  },
  foreignIncompleteMessage: 'المجموع غير مكتمل: لا يشمل نقاط الموقع الجغرافي',

  // الأقاليم والمحافظات والألوية (اللواء ← المحافظة ← الإقليم)
  regions: [
    {
      id: 'middle',
      name: 'إقليم الوسط',
      governorates: [
        {
          id: 'amman',
          name: 'العاصمة',
          districts: [
            'قصبة عمان',
            'ماركا',
            'القويسمة',
            'الجامعة',
            'وادي السير',
            'ناعور',
            'سحاب',
            'الجيزة',
            'الموقر',
          ],
        },
        {
          id: 'balqa',
          name: 'البلقاء',
          districts: [
            'قصبة السلط',
            'الشونة الجنوبية',
            'دير علا',
            'عين الباشا',
            'ماحص والفحيص',
          ],
        },
        {
          id: 'zarqa',
          name: 'الزرقاء',
          districts: [
            'قصبة الزرقاء',
            'الرصيفة',
            'الهاشمية',
          ],
        },
        {
          id: 'madaba',
          name: 'مادبا',
          districts: [
            'قصبة مادبا',
            'ذيبان',
          ],
        },
      ],
    },
    {
      id: 'north',
      name: 'إقليم الشمال',
      governorates: [
        {
          id: 'irbid',
          name: 'إربد',
          districts: [
            'قصبة إربد',
            'الرمثا',
            'الكورة',
            'بني كنانة',
            'الأغوار الشمالية',
            'بني عبيد',
            'المزار الشمالي',
            'الطيبة',
            'غرب إربد',
            'الوسطية',
          ],
        },
        {
          id: 'mafraq',
          name: 'المفرق',
          districts: [
            'قصبة المفرق',
            'البادية الشمالية',
            'البادية الشمالية الغربية',
            'الرويشد',
            'بلعما',
          ],
        },
        {
          id: 'jerash',
          name: 'جرش',
          districts: [
            'قصبة جرش',
            'المعراض',
          ],
        },
        {
          id: 'ajloun',
          name: 'عجلون',
          districts: [
            'قصبة عجلون',
            'كفرنجة',
          ],
        },
      ],
    },
    {
      id: 'south',
      name: 'إقليم الجنوب',
      governorates: [
        {
          id: 'karak',
          name: 'الكرك',
          districts: [
            'قصبة الكرك',
            'المزار الجنوبي',
            'القصر',
            'الأغوار الجنوبية',
            'عي',
            'فقوع',
            'القطرانة',
            'غور المزرعة',
            'مؤاب',
          ],
        },
        {
          id: 'maan',
          name: 'معان',
          districts: [
            'قصبة معان',
            'البتراء',
            'الشوبك',
            'الحسينية',
          ],
        },
        {
          id: 'tafilah',
          name: 'الطفيلة',
          districts: [
            'قصبة الطفيلة',
            'بصيرا',
            'الحسا',
          ],
        },
        {
          id: 'aqaba',
          name: 'العقبة',
          districts: [
            'قصبة العقبة',
            'القويرة',
          ],
        },
      ],
    },
  ],

  // المؤسسات التعليمية الحكومية وفروعها
  // category: 'university' للجامعات الحكومية، 'college' للكليات الحكومية والكليات التقنية المتوسطة والأكاديمية
  institutions: [
    // أولاً: الجامعات الحكومية (10)
    {
      id: 'ju',
      name: 'الجامعة الأردنية',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'ju-main',
          name: 'الحرم الرئيسي للجامعة الأردنية',
          district: 'ناعور',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
        {
          id: 'ju-aqaba',
          name: 'فرع الجامعة الأردنية في العقبة',
          district: 'قصبة العقبة',
          governorate: 'العقبة',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'yu',
      name: 'جامعة اليرموك',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'yu-main',
          name: 'الحرم الرئيسي لجامعة اليرموك',
          district: 'قصبة إربد',
          governorate: 'إربد',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },
    {
      id: 'mutah',
      name: 'جامعة مؤتة',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'mutah-main',
          name: 'الحرم الرئيسي لجامعة مؤتة',
          district: 'المزار الجنوبي',
          governorate: 'الكرك',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },
    {
      id: 'just',
      name: 'جامعة العلوم والتكنولوجيا الأردنية',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'just-main',
          name: 'الحرم الرئيسي لجامعة العلوم والتكنولوجيا الأردنية',
          district: 'الرمثا',
          governorate: 'إربد',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4_2',
          gradingLabel: 'نظام 4.2 نقطة (2 إلى 4.2)',
        },
      ],
    },
    {
      id: 'hu',
      name: 'الجامعة الهاشمية',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'hu-main',
          name: 'الحرم الرئيسي للجامعة الهاشمية',
          district: 'الهاشمية',
          governorate: 'الزرقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'aabu',
      name: 'جامعة آل البيت',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'aabu-main',
          name: 'الحرم الرئيسي لجامعة آل البيت',
          district: 'قصبة المفرق',
          governorate: 'المفرق',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'bau',
      name: 'جامعة البلقاء التطبيقية',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'bau-main',
          name: 'الحرم الرئيسي لجامعة البلقاء التطبيقية',
          district: 'قصبة السلط',
          governorate: 'البلقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'ahu',
      name: 'جامعة الحسين بن طلال',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'ahu-main',
          name: 'الحرم الرئيسي لجامعة الحسين بن طلال',
          district: 'قصبة معان',
          governorate: 'معان',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },
    {
      id: 'ttu',
      name: 'جامعة الطفيلة التقنية',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'ttu-main',
          name: 'الحرم الرئيسي لجامعة الطفيلة التقنية',
          district: 'قصبة الطفيلة',
          governorate: 'الطفيلة',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },
    {
      id: 'gju',
      name: 'الجامعة الألمانية الأردنية',
      category: 'university',
      subCategoryLabel: 'جامعة حكومية',
      affiliation: '',
      branches: [
        {
          id: 'gju-arch',
          name: 'كلية هندسة العمارة والبيئة المبنية في جبل عمّان',
          district: 'قصبة عمان',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
        {
          id: 'gju-main',
          name: 'الحرم الرئيسي للجامعة الألمانية الأردنية',
          district: 'ناعور',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },

    // ثانياً: الكليات الحكومية (18)
    {
      id: 'irbid-college',
      name: 'كلية إربد الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'irbid-college-main',
          name: 'كلية إربد الجامعية',
          district: 'قصبة إربد',
          governorate: 'إربد',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'princess-alia',
      name: 'كلية الأميرة عالية الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'princess-alia-main',
          name: 'كلية الأميرة عالية الجامعية',
          district: 'قصبة عمان',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'princess-rahma',
      name: 'كلية الأميرة رحمة الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'princess-rahma-main',
          name: 'كلية الأميرة رحمة الجامعية',
          district: 'قصبة السلط',
          governorate: 'البلقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'nursing-college',
      name: 'كلية التمريض',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'nursing-college-main',
          name: 'كلية التمريض',
          district: 'قصبة السلط',
          governorate: 'البلقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'huson-college',
      name: 'كلية الحصن الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'huson-college-main',
          name: 'كلية الحصن الجامعية',
          district: 'بني عبيد',
          governorate: 'إربد',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'agri-tech-college',
      name: 'كلية الزراعة التكنولوجية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'agri-tech-college-main',
          name: 'كلية الزراعة التكنولوجية',
          district: 'قصبة السلط',
          governorate: 'البلقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'zarqa-college',
      name: 'كلية الزرقاء الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'zarqa-college-main',
          name: 'كلية الزرقاء الجامعية',
          district: 'قصبة الزرقاء',
          governorate: 'الزرقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'salt-tech-college',
      name: 'كلية السلط التقنية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'salt-tech-college-main',
          name: 'كلية السلط التقنية',
          district: 'قصبة السلط',
          governorate: 'البلقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'salt-humanities-college',
      name: 'كلية السلط للعلوم الإنسانية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'salt-humanities-college-main',
          name: 'كلية السلط للعلوم الإنسانية',
          district: 'قصبة السلط',
          governorate: 'البلقاء',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'shoubak-college',
      name: 'كلية الشوبك الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'shoubak-college-main',
          name: 'كلية الشوبك الجامعية',
          district: 'الشوبك',
          governorate: 'معان',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'aqaba-college',
      name: 'كلية العقبة الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'aqaba-college-main',
          name: 'كلية العقبة الجامعية',
          district: 'قصبة العقبة',
          governorate: 'العقبة',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'karak-college',
      name: 'كلية الكرك الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'karak-college-main',
          name: 'كلية الكرك الجامعية',
          district: 'قصبة الكرك',
          governorate: 'الكرك',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'fet-college',
      name: 'كلية الهندسة التكنولوجية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'fet-college-main',
          name: 'كلية الهندسة التكنولوجية',
          district: 'ماركا',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'ajloun-college',
      name: 'كلية عجلون الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'ajloun-college-main',
          name: 'كلية عجلون الجامعية',
          district: 'قصبة عجلون',
          governorate: 'عجلون',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'amman-finance-college',
      name: 'كلية عمّان الجامعية للعلوم المالية والإدارية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'amman-finance-college-main',
          name: 'كلية عمّان الجامعية للعلوم المالية والإدارية',
          district: 'الجامعة',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'maan-college',
      name: 'كلية معان الجامعية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'maan-college-main',
          name: 'كلية معان الجامعية',
          district: 'قصبة معان',
          governorate: 'معان',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'jerash-tech-college',
      name: 'كلية جرش الجامعية التقنية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: 'تتبع: جامعة البلقاء التطبيقية',
      branches: [
        {
          id: 'jerash-tech-college-main',
          name: 'كلية جرش الجامعية التقنية',
          district: 'قصبة جرش',
          governorate: 'جرش',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'rjgc-college',
      name: 'كلية المركز الجغرافي الملكي الأردني للعلوم المساحية والجيومكانية',
      category: 'college',
      subCategoryLabel: 'كلية حكومية',
      affiliation: '',
      branches: [
        {
          id: 'rjgc-college-main',
          name: 'كلية المركز الجغرافي الملكي الأردني للعلوم المساحية والجيومكانية',
          district: 'الجامعة',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },

    // ثالثاً: الكليات التقنية المتوسطة التابعة لجامعات (2)
    {
      id: 'aabu-tech-college',
      name: 'الكلية التقنية المتوسطة - جامعة آل البيت',
      category: 'college',
      subCategoryLabel: 'كلية تقنية متوسطة',
      affiliation: 'تتبع: جامعة آل البيت',
      branches: [
        {
          id: 'aabu-tech-college-main',
          name: 'الكلية التقنية المتوسطة - جامعة آل البيت',
          district: 'قصبة المفرق',
          governorate: 'المفرق',
          region: 'إقليم الشمال',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
    {
      id: 'ttu-tech-college',
      name: 'الكلية التقنية المتوسطة - جامعة الطفيلة التقنية',
      category: 'college',
      subCategoryLabel: 'كلية تقنية متوسطة',
      affiliation: 'تتبع: جامعة الطفيلة التقنية',
      branches: [
        {
          id: 'ttu-tech-college-main',
          name: 'الكلية التقنية المتوسطة - جامعة الطفيلة التقنية',
          district: 'قصبة الطفيلة',
          governorate: 'الطفيلة',
          region: 'إقليم الجنوب',
          gradingSystem: 'scale_100',
          gradingLabel: 'نظام المئة (60 إلى 100)',
        },
      ],
    },

    // رابعاً: الأكاديميات (1)
    {
      id: 'civil-defense-academy',
      name: 'أكاديمية الأمير الحسين بن عبدالله الثاني للحماية المدنية',
      category: 'college',
      subCategoryLabel: 'أكاديمية',
      affiliation: '',
      branches: [
        {
          id: 'civil-defense-academy-main',
          name: 'أكاديمية الأمير الحسين بن عبدالله الثاني للحماية المدنية',
          district: 'الموقر',
          governorate: 'العاصمة',
          region: 'إقليم الوسط',
          gradingSystem: 'scale_4',
          gradingLabel: 'نظام 4 نقاط (2 إلى 4)',
        },
      ],
    },
  ],

  // قواعد ونقاط الحساب
  scoring: {
    baseMaxTotal: 1000,
    withHumanitarianMaxTotal: 1100,

    // 1) التحصيل الأكاديمي (من 300)
    academic: {
      maxPoints: 300,
      minPoints: 48,
      formulas: {
        tawjihi_university: {
          label: 'معدل الثانوية العامة (مستجد في جامعة حكومية)',
          min: 65,
          max: 100,
          basePoints: 48,
          factor: 7.2,
          rangeText: 'النطاق المسموح: من 65 إلى 100',
        },
        tawjihi_college: {
          label: 'معدل الثانوية العامة (مستجد في كلية حكومية)',
          min: 50,
          max: 100,
          basePoints: 48,
          factor: 5.04,
          rangeText: 'النطاق المسموح: من 50 إلى 100',
        },
        scale_100: {
          label: 'المعدل الجامعي المئوي',
          min: 60,
          max: 100,
          basePoints: 48,
          factor: 6.3,
          rangeText: 'النطاق المسموح: من 60 إلى 100',
        },
        scale_4: {
          label: 'المعدل الجامعي بنظام الأربع نقاط',
          min: 2,
          max: 4,
          basePoints: 48,
          factor: 126,
          rangeText: 'النطاق المسموح: من 2 إلى 4',
        },
        scale_4_2: {
          label: 'المعدل الجامعي بنظام 4.2 نقطة (يُعتمد المعدل كما هو ضمن نظام 4 نقاط)',
          min: 2,
          max: 4.2,
          basePoints: 48,
          factor: 126,
          rangeText: 'النطاق المسموح: من 2 إلى 4.2',
        },
      },
    },

    // 2) الإخوة على مقاعد الدراسة (من 200)
    siblings: {
      maxPoints: 200,
      pointsPerSibling: 100,
      maxCounted: 2,
      noteText:
        'يشمل الدارسين في الجامعات أو الكليات الحكومية أو الخاصة، داخل الأردن أو خارجه. 100 نقطة لكل أخ وبحد أقصى أخوين.',
      options: [
        { value: '1', label: 'أخ واحد', counted: 1, points: 100 },
        { value: '2', label: 'أخوان', counted: 2, points: 200 },
        { value: '3plus', label: 'ثلاثة إخوة أو أكثر', counted: 2, points: 200 },
      ],
    },

    // 3) المعونة الوطنية أو الدعم التكميلي (400 نقطة كحد أقصى)
    aid: {
      maxPoints: 400,
      pointsIfBeneficiary: 400,
      pointsIfNot: 0,
    },

    // 4) الموقع الجغرافي (من 100)
    geographic: {
      maxPoints: 100,
      rules: {
        sameDistrict: {
          points: 25,
          label: 'نفس اللواء',
          description: 'لواء مدرسة الثانوية هو نفسه لواء فرع المؤسسة التعليمية',
        },
        sameGovernorate: {
          points: 50,
          label: 'لواء آخر في نفس المحافظة',
          description: 'اللواء مختلف ولكن المحافظة نفسها',
        },
        sameRegion: {
          points: 75,
          label: 'محافظة أخرى في نفس الإقليم',
          description: 'المحافظة مختلفة ولكن الإقليم نفسه',
        },
        differentRegion: {
          points: 100,
          label: 'إقليم آخر',
          description: 'إقليم مدرسة الثانوية مختلف عن إقليم المؤسسة التعليمية',
        },
      },
    },

    // 5) الحالات الإنسانية (+100 نقطة)
    humanitarian: {
      pointsIfSelected: 100,
      noteText:
        'تتطلب تحققاً واعتماداً رسمياً من اللجنة المختصة، وتُضاف 100 نقطة تقديرية. يُحتسب أي حالة واحدة فقط.',
      cases: [
        { id: 'none', label: 'لا يوجد', points: 0 },
        {
          id: 'residence_change',
          label: 'تغيير مكان الإقامة لظروف خارجة عن الإرادة',
          points: 100,
        },
        {
          id: 'both_parents_deceased',
          label: 'وفاة كلا الوالدين',
          points: 100,
        },
        {
          id: 'divorce_or_widow',
          label: 'طلاق الطالبة أو وفاة زوجها',
          points: 100,
        },
        {
          id: 'breadwinner_disability',
          label: 'قصور طويل الأمد لرب الأسرة',
          points: 100,
        },
      ],
    },
  },

  // شروط أهلية الطالب (10 شروط)
  eligibilityConditions: [
    'أن يكون الطالب حاملاً للجنسية الأردنية',
    'أن يكون الطالب ملتحقاً بإحدى مؤسسات التعليم الرسمية المشمولة بالتعليمات ضمن برامج البكالوريوس أو الدبلوم المتوسط',
    'أن يكون الطالب ملتحقاً بالبرنامج العادي وعلى نفقته الخاصة وفق الضوابط المعتمدة',
    'ألا يكون الطالب مستفيداً من منحة كاملة أو خصم رسوم يمنع الجمع بينه وبين المنحة أو القرض وفق التعليمات',
    'ألا يقل معدل الطالب في الفصل الدراسي السابق عن 2 من 4 أو 60 بالمئة أو ما يعادلهما وفق نظام العلامات المعتمد',
    'ألا يكون الطالب واقعاً تحت عقوبة تأديبية سارية تمنع الاستفادة وفق التعليمات',
    'ألا يكون الطالب قد التحق بمرحلة البكالوريوس أو الدبلوم المتوسط للمرة الثانية وفق الضوابط المعتمدة',
    'يجوز للمستفيد من منحة جزئية أو قرض التقدم مجدداً وفق الشروط والتعليمات المعتمدة',
    'تُراعى أحكام وتعليمات الطلبة الذين أجلوا الفصل الدراسي الأول عند تحديد شروط التقدم',
    'تخضع أهلية الطالب النهائية للتعليمات والقرارات الرسمية الصادرة عن الجهة المختصة',
  ],

  // روابط الصفحات الرسمية (تُدار من لوحة السوبر أدمن والأدمن المخفي)
  socialLinks: [],

  // ترتيب وتخصيص عرض الموقع (يُدار من لوحة الأدمن المخفي)
  layout: {
    sectionOrder: ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'],
    hiddenSections: [],
    calculatorSideOrder: 'form_first',
    questionOrder: [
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
    ],
    headerAlign: 'right',
    containerWidth: 'standard',
    showWatermark: true,
    showFooterLogos: true,
  },
};
