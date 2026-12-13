export interface GradeOption {
  symbol: string;
  label: string;
  points: number;
  minPercent?: number;
  maxPercent?: number;
  isPassing: boolean;
}

export interface StandingBand {
  label: string;
  min: number;
  max: number;
  tone: 'excellent' | 'very_good' | 'good' | 'fair' | 'warning';
}

export interface UniversityProfile {
  id: string;
  shortName: string;
  name: string;
  city: string;
  scaleType: 'points' | 'percentage';
  maxScale: number;
  minScale: number;
  passThreshold: number;
  warningThreshold: number;
  supportsLetterInput: boolean;
  supportsPercentInput: boolean;
  retakePolicyNote: string;
  grades: GradeOption[];
  standings: StandingBand[];
  eligibilityRules: string[];
}

export const JORDAN_GOVERNORATES = [
  'إربد',
  'عمّان',
  'الزرقاء',
  'البلقاء',
  'المفرق',
  'جرش',
  'عجلون',
  'مادبا',
  'الكرك',
  'الطفيلة',
  'معان',
  'العقبة',
];

export const JORDAN_PUBLIC_UNIVERSITIES: UniversityProfile[] = [
  {
    id: 'just',
    shortName: 'جامعة العلوم والتكنولوجيا الأردنية',
    name: 'جامعة العلوم والتكنولوجيا الأردنية',
    city: 'إربد - الرمثا',
    scaleType: 'points',
    maxScale: 4.2,
    minScale: 0.5,
    passThreshold: 2.0,
    warningThreshold: 2.0,
    supportsLetterInput: true,
    supportsPercentInput: false,
    retakePolicyNote:
      'في جامعة العلوم والتكنولوجيا الأردنية (سلم 4.20)، عند إعادة المادة تُستبدل العلامة القديمة بالعلامة الجديدة في حساب المعدل التراكمي ولا تُحتسب ساعات المادة مرتين.',
    grades: [
      { symbol: 'A+', label: 'ممتاز مرتفع (95 - 100%)', points: 4.2, minPercent: 95, maxPercent: 100, isPassing: true },
      { symbol: 'A', label: 'ممتاز (85 - 94%)', points: 4.0, minPercent: 85, maxPercent: 94, isPassing: true },
      { symbol: 'A-', label: 'ممتاز منخفض (80 - 84%)', points: 3.75, minPercent: 80, maxPercent: 84, isPassing: true },
      { symbol: 'B+', label: 'جيد جداً مرتفع (77 - 79%)', points: 3.5, minPercent: 77, maxPercent: 79, isPassing: true },
      { symbol: 'B', label: 'جيد جداً (73 - 76%)', points: 3.25, minPercent: 73, maxPercent: 76, isPassing: true },
      { symbol: 'B-', label: 'جيد جداً منخفض (70 - 72%)', points: 3.0, minPercent: 70, maxPercent: 72, isPassing: true },
      { symbol: 'C+', label: 'جيد مرتفع (67 - 69%)', points: 2.75, minPercent: 67, maxPercent: 69, isPassing: true },
      { symbol: 'C', label: 'جيد (63 - 66%)', points: 2.5, minPercent: 63, maxPercent: 66, isPassing: true },
      { symbol: 'C-', label: 'جيد منخفض (60 - 62%)', points: 2.25, minPercent: 60, maxPercent: 62, isPassing: true },
      { symbol: 'D+', label: 'مقبول مرتفع (57 - 59%)', points: 2.0, minPercent: 57, maxPercent: 59, isPassing: true },
      { symbol: 'D', label: 'مقبول (53 - 56%)', points: 1.75, minPercent: 53, maxPercent: 56, isPassing: true },
      { symbol: 'D-', label: 'مقبول منخفض (50 - 52%)', points: 1.5, minPercent: 50, maxPercent: 52, isPassing: true },
      { symbol: 'F', label: 'راسب (أقل من 50%)', points: 0.5, minPercent: 0, maxPercent: 49, isPassing: false },
    ],
    standings: [
      { label: 'ممتاز', min: 3.5, max: 4.2, tone: 'excellent' },
      { label: 'جيد جداً', min: 3.0, max: 3.499, tone: 'very_good' },
      { label: 'جيد', min: 2.5, max: 2.999, tone: 'good' },
      { label: 'مقبول', min: 2.0, max: 2.499, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 1.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'أعلى علامة في سلم جامعة العلوم والتكنولوجيا الأردنية هي (A+) وتعادل 4.20 نقطة.',
      'الحد الأدنى للمعدل التراكمي للتخرج وتفادي الإنذار الأكاديمي لطلبة البكالوريوس هو 2.00 من 4.20.',
      'تُحسب نقاط كل مساق بضرب عدد الساعات المعتمدة في وزن التقدير المعتمد في الجامعة.',
      'عند إعادة مساقٍ ما، تُلغى علامته القديمة من مجموع النقاط التراكمية وتُعتمد العلامة الأحدث في الحساب.',
      'النجاح الأدنى في المساق يكون بتقدير (D-) ووزنه 1.50 نقطة، وقد تتطلب بعض متطلبات التخصص الهندسي تقديراً أعلى للاستكمال.',
    ],
  },
  {
    id: 'ju',
    shortName: 'الجامعة الأردنية',
    name: 'الجامعة الأردنية',
    city: 'عمّان',
    scaleType: 'points',
    maxScale: 4.0,
    minScale: 0.5,
    passThreshold: 2.0,
    warningThreshold: 2.0,
    supportsLetterInput: true,
    supportsPercentInput: false,
    retakePolicyNote:
      'في الجامعة الأردنية (سلم 4.00)، تحل العلامة الأحدث محل العلامة القديمة للمساق المعاد في المعدل التراكمي.',
    grades: [
      { symbol: 'A', label: 'ممتاز (4.00)', points: 4.0, isPassing: true },
      { symbol: 'A-', label: 'ممتاز منخفض (3.75)', points: 3.75, isPassing: true },
      { symbol: 'B+', label: 'جيد جداً مرتفع (3.50)', points: 3.5, isPassing: true },
      { symbol: 'B', label: 'جيد جداً (3.00)', points: 3.0, isPassing: true },
      { symbol: 'B-', label: 'جيد جداً منخفض (2.75)', points: 2.75, isPassing: true },
      { symbol: 'C+', label: 'جيد مرتفع (2.50)', points: 2.5, isPassing: true },
      { symbol: 'C', label: 'جيد (2.00)', points: 2.0, isPassing: true },
      { symbol: 'C-', label: 'جيد منخفض (1.75)', points: 1.75, isPassing: true },
      { symbol: 'D+', label: 'مقبول مرتفع (1.50)', points: 1.5, isPassing: true },
      { symbol: 'D', label: 'مقبول (1.25)', points: 1.25, isPassing: true },
      { symbol: 'D-', label: 'مقبول منخفض (1.00)', points: 1.0, isPassing: false },
      { symbol: 'F', label: 'راسب (0.50)', points: 0.5, isPassing: false },
    ],
    standings: [
      { label: 'ممتاز', min: 3.65, max: 4.0, tone: 'excellent' },
      { label: 'جيد جداً', min: 3.0, max: 3.649, tone: 'very_good' },
      { label: 'جيد', min: 2.5, max: 2.999, tone: 'good' },
      { label: 'مقبول', min: 2.0, max: 2.499, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 1.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد الجامعة الأردنية سلم النقاط من 4.00 بأعلى تقدير (A) = 4.00 نقطة.',
      'تقدير ممتاز يبدأ من 3.65 فأعلى، وجيد جداً من 3.00 إلى 3.64.',
      'الحد الأدنى للمعدل التراكمي للبقاء خارج الإنذار الأكاديمي والتخرج هو 2.00.',
      'علامة (D-) بوزن 1.00 نقطة تُعامل كرسوب في عدد من كليات الجامعة الأردنية ومنها الهندسة.',
    ],
  },
  {
    id: 'hu',
    shortName: 'الجامعة الهاشمية',
    name: 'الجامعة الهاشمية',
    city: 'الزرقاء',
    scaleType: 'points',
    maxScale: 4.0,
    minScale: 0.0,
    passThreshold: 2.0,
    warningThreshold: 2.0,
    supportsLetterInput: true,
    supportsPercentInput: false,
    retakePolicyNote:
      'في الجامعة الهاشمية (سلم 4.00)، عند إعادة المادة يُلغى احتساب التقدير السابق ويُعتمد التقدير الجديد في المعدل التراكمي.',
    grades: [
      { symbol: 'A+', label: 'ممتاز مرتفع (4.00)', points: 4.0, isPassing: true },
      { symbol: 'A', label: 'ممتاز (3.75)', points: 3.75, isPassing: true },
      { symbol: 'A-', label: 'ممتاز منخفض (3.50)', points: 3.5, isPassing: true },
      { symbol: 'B+', label: 'جيد جداً مرتفع (3.25)', points: 3.25, isPassing: true },
      { symbol: 'B', label: 'جيد جداً (3.00)', points: 3.0, isPassing: true },
      { symbol: 'B-', label: 'جيد جداً منخفض (2.75)', points: 2.75, isPassing: true },
      { symbol: 'C+', label: 'جيد مرتفع (2.50)', points: 2.5, isPassing: true },
      { symbol: 'C', label: 'جيد (2.25)', points: 2.25, isPassing: true },
      { symbol: 'C-', label: 'جيد منخفض (2.00)', points: 2.0, isPassing: true },
      { symbol: 'D+', label: 'مقبول مرتفع (1.75)', points: 1.75, isPassing: true },
      { symbol: 'D', label: 'مقبول (1.50)', points: 1.5, isPassing: true },
      { symbol: 'D-', label: 'مقبول منخفض (1.25)', points: 1.25, isPassing: true },
      { symbol: 'F', label: 'راسب (0.00)', points: 0.0, isPassing: false },
    ],
    standings: [
      { label: 'ممتاز', min: 3.5, max: 4.0, tone: 'excellent' },
      { label: 'جيد جداً', min: 3.0, max: 3.499, tone: 'very_good' },
      { label: 'جيد', min: 2.5, max: 2.999, tone: 'good' },
      { label: 'مقبول', min: 2.0, max: 2.499, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 1.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد الجامعة الهاشمية نظام النقاط من 4.00 بتدرج ربع نقطة لكل رمز.',
      'علامة (F) تساوي 0.00 نقطة في حساب المعدل.',
      'الحد الأدنى للمعدل التراكمي للتخرج هو 2.00 من 4.00.',
    ],
  },
  {
    id: 'bau',
    shortName: 'جامعة البلقاء التطبيقية',
    name: 'جامعة البلقاء التطبيقية',
    city: 'السلط',
    scaleType: 'points',
    maxScale: 4.0,
    minScale: 0.5,
    passThreshold: 2.0,
    warningThreshold: 2.0,
    supportsLetterInput: true,
    supportsPercentInput: false,
    retakePolicyNote:
      'في جامعة البلقاء التطبيقية (سلم 4.00)، تستبدل المادة المعادة علامتها القديمة بالجديدة في التراكمي وفق التعليمات المعتمدة.',
    grades: [
      { symbol: 'A', label: 'ممتاز (4.00)', points: 4.0, isPassing: true },
      { symbol: 'A-', label: 'ممتاز منخفض (3.75)', points: 3.75, isPassing: true },
      { symbol: 'B+', label: 'جيد جداً مرتفع (3.50)', points: 3.5, isPassing: true },
      { symbol: 'B', label: 'جيد جداً (3.25)', points: 3.25, isPassing: true },
      { symbol: 'B-', label: 'جيد جداً منخفض (3.00)', points: 3.0, isPassing: true },
      { symbol: 'C+', label: 'جيد مرتفع (2.75)', points: 2.75, isPassing: true },
      { symbol: 'C', label: 'جيد (2.50)', points: 2.5, isPassing: true },
      { symbol: 'C-', label: 'جيد منخفض (2.25)', points: 2.25, isPassing: true },
      { symbol: 'D+', label: 'مقبول مرتفع (2.00)', points: 2.0, isPassing: true },
      { symbol: 'D', label: 'مقبول (1.75)', points: 1.75, isPassing: true },
      { symbol: 'D-', label: 'مقبول منخفض (1.50)', points: 1.5, isPassing: true },
      { symbol: 'F', label: 'راسب (0.50)', points: 0.5, isPassing: false },
    ],
    standings: [
      { label: 'ممتاز', min: 3.5, max: 4.0, tone: 'excellent' },
      { label: 'جيد جداً', min: 3.0, max: 3.499, tone: 'very_good' },
      { label: 'جيد', min: 2.5, max: 2.999, tone: 'good' },
      { label: 'مقبول', min: 2.0, max: 2.499, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 1.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد جامعة البلقاء التطبيقية نظام النقاط من 4.00 بالتعديلات الحديثة للرموز والأوزان.',
      'الحد الأدنى للبقاء خارج الإنذار الأكاديمي والتخرج لدرجة البكالوريوس هو 2.00.',
    ],
  },
  {
    id: 'yu',
    shortName: 'جامعة اليرموك',
    name: 'جامعة اليرموك',
    city: 'إربد',
    scaleType: 'percentage',
    maxScale: 100,
    minScale: 35,
    passThreshold: 60,
    warningThreshold: 60,
    supportsLetterInput: false,
    supportsPercentInput: true,
    retakePolicyNote:
      'في جامعة اليرموك (نظام النسبة المئوية 100%)، تُلغى العلامة السابقة للمساق المعاد وتُحسب العلامة الجديدة في المعدل التراكمي.',
    grades: [],
    standings: [
      { label: 'ممتاز', min: 84, max: 100, tone: 'excellent' },
      { label: 'جيد جداً', min: 76, max: 83.999, tone: 'very_good' },
      { label: 'جيد', min: 68, max: 75.999, tone: 'good' },
      { label: 'مقبول', min: 60, max: 67.999, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 59.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد جامعة اليرموك نظام النسبة المئوية (من 100%) في رصد علامات المساقات واحتساب المعدل.',
      'أدنى علامة مرصودة للمساق هي 35%، والحد الأدنى للنجاح في المساق 50%.',
      'الحد الأدنى للمعدل التراكمي للتخرج وتفادي الإنذار الأكاديمي هو 60%.',
    ],
  },
  {
    id: 'mu',
    shortName: 'جامعة مؤتة',
    name: 'جامعة مؤتة',
    city: 'الكرك',
    scaleType: 'percentage',
    maxScale: 100,
    minScale: 35,
    passThreshold: 60,
    warningThreshold: 60,
    supportsLetterInput: false,
    supportsPercentInput: true,
    retakePolicyNote:
      'في جامعة مؤتة (نظام النسبة المئوية 100%)، تحل العلامة الأحدث للمساق المعاد محل القديمة في المعدل التراكمي.',
    grades: [],
    standings: [
      { label: 'ممتاز', min: 84, max: 100, tone: 'excellent' },
      { label: 'جيد جداً', min: 76, max: 83.999, tone: 'very_good' },
      { label: 'جيد', min: 68, max: 75.999, tone: 'good' },
      { label: 'مقبول', min: 60, max: 67.999, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 59.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد جامعة مؤتة نظام النسبة المئوية (من 100%) في الجناح المدني وكليات الهندسة والعلوم.',
      'أدنى علامة نجاح في المساق 50%، وأدنى معدل تراكمي للتخرج 60%.',
    ],
  },
  {
    id: 'aabu',
    shortName: 'جامعة آل البيت',
    name: 'جامعة آل البيت',
    city: 'المفرق',
    scaleType: 'percentage',
    maxScale: 100,
    minScale: 35,
    passThreshold: 60,
    warningThreshold: 60,
    supportsLetterInput: false,
    supportsPercentInput: true,
    retakePolicyNote:
      'في جامعة آل البيت (نظام النسبة المئوية 100%)، تحل العلامة الجديدة للمادة المعادة محل العلامة القديمة.',
    grades: [],
    standings: [
      { label: 'ممتاز', min: 84, max: 100, tone: 'excellent' },
      { label: 'جيد جداً', min: 76, max: 83.999, tone: 'very_good' },
      { label: 'جيد', min: 68, max: 75.999, tone: 'good' },
      { label: 'مقبول', min: 60, max: 67.999, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 59.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد جامعة آل البيت نظام النسبة المئوية (100%) لحساب المعدل الفصلي والتراكمي.',
      'الحد الأدنى للمعدل التراكمي للتخرج وتفادي الإنذار هو 60%.',
    ],
  },
  {
    id: 'ttu',
    shortName: 'جامعة الطفيلة التقنية',
    name: 'جامعة الطفيلة التقنية',
    city: 'الطفيلة',
    scaleType: 'percentage',
    maxScale: 100,
    minScale: 35,
    passThreshold: 60,
    warningThreshold: 60,
    supportsLetterInput: false,
    supportsPercentInput: true,
    retakePolicyNote:
      'في جامعة الطفيلة التقنية (نظام 100%)، عند إعادة مادة تُستبدل العلامة السابقة بالعلامة الجديدة في المعدل التراكمي.',
    grades: [],
    standings: [
      { label: 'ممتاز', min: 84, max: 100, tone: 'excellent' },
      { label: 'جيد جداً', min: 76, max: 83.999, tone: 'very_good' },
      { label: 'جيد', min: 68, max: 75.999, tone: 'good' },
      { label: 'مقبول', min: 60, max: 67.999, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 59.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد جامعة الطفيلة التقنية نظام النسبة المئوية من 100%.',
      'أدنى علامة نجاح في المادة 50% وأدنى معدل تراكمي للتخرج 60%.',
    ],
  },
  {
    id: 'ahu',
    shortName: 'جامعة الحسين بن طلال',
    name: 'جامعة الحسين بن طلال',
    city: 'معان',
    scaleType: 'percentage',
    maxScale: 100,
    minScale: 35,
    passThreshold: 60,
    warningThreshold: 60,
    supportsLetterInput: false,
    supportsPercentInput: true,
    retakePolicyNote:
      'في جامعة الحسين بن طلال (نظام 100%)، تُحتسب العلامة الأحدث للمساق المعاد في المعدل التراكمي.',
    grades: [],
    standings: [
      { label: 'ممتاز', min: 84, max: 100, tone: 'excellent' },
      { label: 'جيد جداً', min: 76, max: 83.999, tone: 'very_good' },
      { label: 'جيد', min: 68, max: 75.999, tone: 'good' },
      { label: 'مقبول', min: 60, max: 67.999, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 59.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد جامعة الحسين بن طلال نظام النسبة المئوية من 100%.',
      'أدنى معدل تراكمي للنجاح والتخرج 60%.',
    ],
  },
  {
    id: 'gju',
    shortName: 'الجامعة الألمانية الأردنية',
    name: 'الجامعة الألمانية الأردنية',
    city: 'مادبا - المشقر',
    scaleType: 'percentage',
    maxScale: 100,
    minScale: 35,
    passThreshold: 60,
    warningThreshold: 60,
    supportsLetterInput: false,
    supportsPercentInput: true,
    retakePolicyNote:
      'في الجامعة الألمانية الأردنية (نظام 100%)، تُستبدل العلامة القديمة بالعلامة الجديدة في المعدل التراكمي وتُعرض النتيجة مع المكافئ التقريبي.',
    grades: [],
    standings: [
      { label: 'ممتاز', min: 84, max: 100, tone: 'excellent' },
      { label: 'جيد جداً', min: 76, max: 83.999, tone: 'very_good' },
      { label: 'جيد', min: 68, max: 75.999, tone: 'good' },
      { label: 'مقبول', min: 60, max: 67.999, tone: 'fair' },
      { label: 'ضعيف / إنذار أكاديمي', min: 0, max: 59.999, tone: 'warning' },
    ],
    eligibilityRules: [
      'تعتمد الجامعة الألمانية الأردنية نظام النسبة المئوية من 100% لاحتساب المعدل المحلي.',
      'الحد الأدنى للمعدل التراكمي للتخرج وتفادي الإنذار الأكاديمي هو 60%.',
    ],
  },
];

export function getUniversityById(id: string): UniversityProfile {
  return JORDAN_PUBLIC_UNIVERSITIES.find((u) => u.id === id) ?? JORDAN_PUBLIC_UNIVERSITIES[0];
}
