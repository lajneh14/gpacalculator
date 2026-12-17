export interface OfficialLinkItem {
  id: string;
  title: string;
  description: string;
  url: string;
  platform: 'website' | 'facebook' | 'instagram' | 'telegram' | 'whatsapp' | 'youtube' | 'linkedin';
  logoUrl: string;
  order: number;
}

export type PageSectionKey = 'disclaimer' | 'calculator' | 'eligibility' | 'links';
export type QuestionStepKey = 'university' | 'mode' | 'previous' | 'courses';

export interface SiteLayoutConfig {
  sectionOrder: PageSectionKey[];
  hiddenSections: PageSectionKey[];
  questionOrder: QuestionStepKey[];
  headerAlign: 'right' | 'center' | 'between';
  containerWidth: 'compact' | 'standard' | 'wide';
  swapColumns: boolean;
  showWatermark: boolean;
  showFooterLogos: boolean;
}

export type DigitalPortalDisplayMode =
  | 'banner_bottom_cta'
  | 'banner_side_cta'
  | 'soft_card'
  | 'minimal_strip';

export type DigitalPortalPlacement =
  | 'bottom_of_page'
  | 'below_eligibility'
  | 'with_links'
  | 'above_calculator';

export type DigitalPortalLogoMode = 'engineering' | 'tasharak' | 'icon';

export interface DigitalPortalConfig {
  enabled: boolean;
  title: string;
  description: string;
  url: string;
  buttonText: string;
  displayMode: DigitalPortalDisplayMode;
  placement: DigitalPortalPlacement;
  logoMode: DigitalPortalLogoMode;
}

export interface SiteSectionsConfig {
  heroTitle: string;
  calculatorTitle: string;
  resultTitle: string;
  eligibilityTitle: string;
  linksTitle: string;
  eligibilityItems: string[];
  digitalPortal: DigitalPortalConfig;
}

export interface CalculatorSiteConfig {
  siteName: string;
  subtitle: string;
  disclaimerTitle: string;
  disclaimerText: string;
  footerText: string;
  sections: SiteSectionsConfig;
  officialLinks: OfficialLinkItem[];
  layout: SiteLayoutConfig;
  updatedAt?: unknown;
  updatedBy?: string;
}

export const BRAND_LOGOS = {
  engineering: '/assets/engineering-logo.png',
  tasharak: '/assets/tasharak-logo.png',
};

export function normalizeBrandLogoUrl(url?: string): string {
  if (!url) return '';
  if (
    url.includes('tasharak-logo-color') ||
    url.includes('WhatsApp_Image_2026-12-14') ||
    url.includes('dbef3ec4') ||
    url.includes('tasharak-logo')
  ) {
    return BRAND_LOGOS.tasharak;
  }
  if (
    url.includes('1bda1157') ||
    url.includes('engineering-logo')
  ) {
    return BRAND_LOGOS.engineering;
  }
  return url;
}

export const DEFAULT_DIGITAL_PORTAL_CONFIG: DigitalPortalConfig = {
  enabled: true,
  title: 'البوابة الرقمية للجنة كلية الهندسة',
  description:
    'منصة موحدة تضم الروابط الطلابية، الدوسيات، الخدمات الأكاديمية، ومصادر لجنة كلية الهندسة في مكان واحد',
  url: 'https://ourlink-lajneh2.vercel.app/',
  buttonText: 'افتح البوابة الرقمية',
  displayMode: 'banner_bottom_cta',
  placement: 'bottom_of_page',
  logoMode: 'engineering',
};

export const DEFAULT_CALCULATOR_CONFIG: CalculatorSiteConfig = {
  siteName: 'حاسبة المعدل الجامعي الشاملة',
  subtitle: 'لجنة كلية الهندسة • التجمع الشبابي تشارك — لطلبة الكليات والجامعات الحكومية الأردنية',
  disclaimerTitle: 'تنويه: هذا موقع غير رسمي',
  disclaimerText:
    'تم تطوير هذه الحاسبة كأداة طلابية مساعدة من لجنة كلية الهندسة والتجمع الشبابي تشارك لتقدير المعدل الفصلي والتراكمي بدقة وفق أنظمة الكليات والجامعات الأردنية الحكومية (بما فيها سلم 4.20 لجامعة العلوم والتكنولوجيا الأردنية). يُرجى دائماً اعتماد كشف العلامات الرسمي الصادر عن وحدة القبول والتسجيل في جامعتك.',
  footerText: 'صُمم لخدمة طلبة الكليات والجامعات الحكومية الأردنية • لجنة كلية الهندسة والتجمع الشبابي تشارك',
  sections: {
    heroTitle: 'احسب معدلك الفصلي والتراكمي بدقة فورية',
    calculatorTitle: 'بيانات الحساب والمساقات',
    resultTitle: 'نتيجة المعدل الأكاديمي',
    eligibilityTitle: 'تعليمات الحساب وشروط الأهلية للجامعة المختارة',
    linksTitle: 'الصفحات الرسمية',
    eligibilityItems: [
      'يُحسب المعدل الفصلي بقسمة مجموع (ساعات كل مساق × نقاطه أو علامته) على مجموع ساعات الفصل المسجلة.',
      'عند اختيار مساق «معاد» يتم استبدال العلامة القديمة بالعلامة الجديدة في المعدل التراكمي دون مضاعفة الساعات.',
      'تُعرض جميع النتائج بأرقام واضحة ومحاذاة جدولية، مع إمكانية طباعة شهادة نتيجة أو تنزيل نسخة للعمل دون إنترنت.',
    ],
    digitalPortal: DEFAULT_DIGITAL_PORTAL_CONFIG,
  },
  officialLinks: [
    {
      id: 'link-eng-fb',
      title: 'لجنة كلية الهندسة',
      description: 'الأخبار الأكاديمية، الدوسيات، وشروحات المساقات الهندسية',
      url: 'https://www.facebook.com/',
      platform: 'facebook',
      logoUrl: BRAND_LOGOS.engineering,
      order: 1,
    },
    {
      id: 'link-tasharak',
      title: 'التجمع الشبابي تشارك',
      description: 'مبادرات طلابية وخدمات أكاديمية لطلبة الجامعات الأردنية',
      url: 'https://www.instagram.com/',
      platform: 'instagram',
      logoUrl: BRAND_LOGOS.tasharak,
      order: 2,
    },
    {
      id: 'link-just-reg',
      title: 'بوابة التسجيل والقبول',
      description: 'مرجع الأنظمة والتعليمات الرسمية للجامعات الحكومية الأردنية',
      url: 'https://www.just.edu.jo/',
      platform: 'website',
      logoUrl: BRAND_LOGOS.engineering,
      order: 3,
    },
  ],
  layout: {
    sectionOrder: ['disclaimer', 'calculator', 'eligibility', 'links'],
    hiddenSections: [],
    questionOrder: ['university', 'mode', 'previous', 'courses'],
    headerAlign: 'between',
    containerWidth: 'standard',
    swapColumns: false,
    showWatermark: true,
    showFooterLogos: true,
  },
};
