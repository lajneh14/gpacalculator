import { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  RotateCcw,
  Printer,
  Download,
  GraduationCap,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Layers,
  Award,
  RefreshCw,
} from 'lucide-react';
import { BRAND_LOGOS, CalculatorSiteConfig, QuestionStepKey } from '../data/defaultConfig';
import {
  JORDAN_PUBLIC_UNIVERSITIES,
  UniversityProfile,
} from '../data/universities';
import {
  CalculatorState,
  CourseInput,
  GpaCalculationResult,
} from '../engine/gpaCalculator';
import { formatGpaArabic, toArabicDigits } from '../utils/arabicNumbers';

interface CalculatorWorkspaceProps {
  config: CalculatorSiteConfig;
  state: CalculatorState;
  university: UniversityProfile;
  result: GpaCalculationResult;
  onChangeState: (updater: (prev: CalculatorState) => CalculatorState) => void;
  onPrintCertificate: () => void;
  onDownloadOfflineHtml: () => void;
  onResetForm: () => void;
}

function useAnimatedCounter(target: number, enabled: boolean, duration = 560) {
  const [display, setDisplay] = useState(target);
  const rafRef = useRef<number | null>(null);
  const prevRef = useRef(target);

  useEffect(() => {
    if (!enabled) {
      setDisplay(0);
      prevRef.current = 0;
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }

    const startVal = prevRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.0001) {
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const current = startVal + diff * eased;
      setDisplay(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, enabled, duration]);

  return display;
}

export function CalculatorWorkspace({
  config,
  state,
  university,
  result,
  onChangeState,
  onPrintCertificate,
  onDownloadOfflineHtml,
  onResetForm,
}: CalculatorWorkspaceProps) {
  const targetPrimaryScore = !result.isValid
    ? 0
    : result.mode === 'semester_only'
    ? result.semesterGpa
    : result.mode === 'target_planner'
    ? Math.max(0, result.targetRequiredSemesterGpa ?? 0)
    : result.cumulativeGpa;

  const animatedPrimary = useAnimatedCounter(targetPrimaryScore, result.isValid);
  const isComplete = result.completionRatio >= 0.999 && result.isValid;

  const questionOrder: QuestionStepKey[] =
    config.layout.questionOrder?.length === 4
      ? config.layout.questionOrder
      : ['university', 'mode', 'previous', 'courses'];

  const handleUniversitySelect = (uniId: string) => {
    const nextUni = JORDAN_PUBLIC_UNIVERSITIES.find((u) => u.id === uniId) ?? university;
    onChangeState((prev) => ({
      ...prev,
      universityId: uniId,
      inputFormat: nextUni.scaleType === 'percentage' ? 'percentage' : 'letter',
      courses: prev.courses.map((c) => ({
        ...c,
        gradeSymbol: nextUni.grades[0]?.symbol ?? '',
        oldGradeSymbol: nextUni.grades[nextUni.grades.length - 1]?.symbol ?? '',
      })),
    }));
  };

  const handleAddCourse = () => {
    const nextId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const defaultSymbol = university.grades[2]?.symbol ?? university.grades[0]?.symbol ?? '';
    const defaultOldSymbol = university.grades[university.grades.length - 1]?.symbol ?? '';
    const newCourse: CourseInput = {
      id: nextId,
      name: '',
      credits: 3,
      gradeSymbol: defaultSymbol,
      percentValue: university.scaleType === 'percentage' ? '78' : '',
      isRetake: false,
      oldGradeSymbol: defaultOldSymbol,
      oldPercentValue: university.scaleType === 'percentage' ? '45' : '',
    };
    onChangeState((prev) => ({
      ...prev,
      courses: [...prev.courses, newCourse],
    }));
  };

  const handleRemoveCourse = (courseId: string) => {
    onChangeState((prev) => ({
      ...prev,
      courses: prev.courses.length > 1 ? prev.courses.filter((c) => c.id !== courseId) : prev.courses,
    }));
  };

  const handleCoursePatch = (courseId: string, patch: Partial<CourseInput>) => {
    onChangeState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
    }));
  };

  const renderQuestionBlock = (stepKey: QuestionStepKey, stepNumber: number) => {
    const numStr = toArabicDigits(stepNumber);

    if (stepKey === 'university') {
      return (
        <div key="university" className="space-y-2 sm:space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <label className="text-xs sm:text-base font-bold text-[#5E000B] flex items-center gap-1.5 sm:gap-2">
              <span className="inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-[#960112] text-white text-[11px] sm:text-xs tabular-nums-strict">
                {numStr}
              </span>
              اختر الجامعة الحكومية
            </label>
            <span className="text-[11px] sm:text-xs font-semibold text-[#5C3A3E]">
              {university.shortName} · سلم{' '}
              {university.scaleType === 'percentage'
                ? '100%'
                : toArabicDigits(university.maxScale.toFixed(2))}
            </span>
          </div>

          {/* Dropdown select on mobile, grid cards on tablet/desktop */}
          <div className="block sm:hidden">
            <select
              aria-label="اختر الجامعة الحكومية"
              value={state.universityId}
              onChange={(e) => handleUniversitySelect(e.target.value)}
              className="w-full h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.24)] eng-btn-radius text-xs font-bold text-[#5E000B] focus:outline-none focus:border-[#960112]"
            >
              {JORDAN_PUBLIC_UNIVERSITIES.map((uni) => (
                <option key={uni.id} value={uni.id}>
                  {uni.name} ({uni.scaleType === 'percentage' ? '100%' : toArabicDigits(uni.maxScale.toFixed(1))})
                </option>
              ))}
            </select>
          </div>

          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {JORDAN_PUBLIC_UNIVERSITIES.map((uni) => {
              const active = uni.id === state.universityId;
              return (
                <button
                  key={uni.id}
                  type="button"
                  onClick={() => handleUniversitySelect(uni.id)}
                  className={`eng-choice-card min-h-[44px] px-3.5 py-2 eng-btn-radius border text-right cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'eng-choice-card-active bg-[#960112] text-white border-[#5E000B] shadow-sm'
                      : 'bg-[#FFFDF9] text-[#23080B] border-[rgba(94,0,11,0.18)] hover:border-[#960112] hover:bg-[#FDF3EA]'
                  }`}
                >
                  <span className="text-sm font-bold leading-snug">
                    {uni.shortName}
                  </span>
                  <span
                    className={`text-[11px] font-bold tabular-nums-strict whitespace-nowrap shrink-0 ${
                      active ? 'text-[#FFA800]' : 'text-[#5C3A3E]'
                    }`}
                  >
                    {uni.scaleType === 'percentage'
                      ? '100%'
                      : toArabicDigits(uni.maxScale.toFixed(1))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (stepKey === 'mode') {
      const includeCumulative = state.mode === 'cumulative_and_semester';

      return (
        <div key="mode" className="space-y-2 sm:space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <label className="text-xs sm:text-base font-bold text-[#5E000B] flex items-center gap-1.5 sm:gap-2">
              <span className="inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-[#960112] text-white text-[11px] sm:text-xs tabular-nums-strict">
                {numStr}
              </span>
              نوع الحساب
            </label>

            <span className="text-[11px] sm:text-xs font-semibold text-[#5C3A3E]">
              {university.scaleType === 'percentage'
                ? 'نظام العلامات: مئوي (100%)'
                : `نظام العلامات: رموز (${toArabicDigits(university.maxScale.toFixed(2))})`}
            </span>
          </div>

          <div className="rounded-xl border border-[rgba(94,0,11,0.14)] bg-[#FAF3F2] p-2.5 sm:p-3.5 space-y-2">
            <div className="text-[11px] sm:text-sm font-bold text-[#5E000B]">
              الحساب الرسمي المعتمد: المعدل الفصلي
            </div>

            <label
              className={`flex items-start gap-2.5 p-2.5 sm:p-3 eng-btn-radius border cursor-pointer transition-colors ${
                includeCumulative
                  ? 'bg-[#960112]/10 border-[#960112] text-[#5E000B]'
                  : 'bg-white border-[rgba(94,0,11,0.18)] text-[#23080B] hover:bg-[#FFF9EF]'
              }`}
            >
              <input
                type="checkbox"
                checked={includeCumulative}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    mode: e.target.checked ? 'cumulative_and_semester' : 'semester_only',
                  }))
                }
                className="mt-0.5 h-4 w-4 sm:h-5 sm:w-5 accent-[#960112] rounded cursor-pointer shrink-0"
              />
              <div className="space-y-0.5">
                <div className="text-xs sm:text-sm font-bold text-[#5E000B]">
                  أرغب بحساب المعدل التراكمي أيضاً
                </div>
                <div className="text-[11px] text-[#5C3A3E] leading-snug">
                  ضع علامة صح لإظهار خانات المعدل والساعات السابقة مع احتساب المواد المعادة
                </div>
              </div>
            </label>
          </div>
        </div>
      );
    }

    if (stepKey === 'previous') {
      if (state.mode === 'semester_only') {
        return null;
      }

      return (
        <div
          key="previous"
          className="eng-reveal space-y-2 sm:space-y-3"
        >
          <label className="text-xs sm:text-base font-bold text-[#5E000B] flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-[#960112] text-white text-[11px] sm:text-xs tabular-nums-strict">
              {numStr}
            </span>
            السجل التراكمي السابق
          </label>

          {/* Always side-by-side (2 columns even on phone) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div>
              <label
                htmlFor="prev-gpa"
                className="block text-[11px] sm:text-xs font-semibold text-[#5C3A3E] mb-1 truncate"
              >
                المعدل السابق (من{' '}
                {university.scaleType === 'percentage'
                  ? '100%'
                  : toArabicDigits(university.maxScale.toFixed(2))}
                )
              </label>
              <input
                id="prev-gpa"
                type="text"
                inputMode="decimal"
                placeholder={university.scaleType === 'percentage' ? '76.5' : '3.25'}
                value={state.previousGpa}
                onChange={(e) =>
                  onChangeState((prev) => ({ ...prev, previousGpa: e.target.value }))
                }
                className="w-full h-[38px] sm:h-[44px] px-2.5 sm:px-3.5 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              />
            </div>

            <div>
              <label
                htmlFor="prev-hours"
                className="block text-[11px] sm:text-xs font-semibold text-[#5C3A3E] mb-1 truncate"
              >
                الساعات المقطوعة سابقاً
              </label>
              <input
                id="prev-hours"
                type="text"
                inputMode="numeric"
                placeholder="48"
                value={state.previousHours}
                onChange={(e) =>
                  onChangeState((prev) => ({ ...prev, previousHours: e.target.value }))
                }
                className="w-full h-[38px] sm:h-[44px] px-2.5 sm:px-3.5 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              />
            </div>
          </div>
        </div>
      );
    }

    // stepKey === 'courses'
    if (state.mode === 'target_planner') {
      return (
        <div
          key="target"
          className="eng-reveal space-y-2 sm:space-y-3"
        >
          <label className="text-xs sm:text-base font-bold text-[#5E000B] flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-[#960112] text-white text-[11px] sm:text-xs tabular-nums-strict">
              {numStr}
            </span>
            بيانات الهدف المطلوب
          </label>

          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div>
              <label
                htmlFor="target-gpa"
                className="block text-[11px] sm:text-xs font-semibold text-[#5C3A3E] mb-1"
              >
                المعدل المستهدف
              </label>
              <input
                id="target-gpa"
                type="text"
                inputMode="decimal"
                placeholder={university.scaleType === 'percentage' ? '80' : '3.50'}
                value={state.targetPlanner.targetCumulativeGpa}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    targetPlanner: {
                      ...prev.targetPlanner,
                      targetCumulativeGpa: e.target.value,
                    },
                  }))
                }
                className="w-full h-[38px] sm:h-[44px] px-2.5 sm:px-3.5 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              />
            </div>

            <div>
              <label
                htmlFor="planned-credits"
                className="block text-[11px] sm:text-xs font-semibold text-[#5C3A3E] mb-1"
              >
                الساعات القادمة
              </label>
              <select
                id="planned-credits"
                value={state.targetPlanner.plannedSemesterCredits}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    targetPlanner: {
                      ...prev.targetPlanner,
                      plannedSemesterCredits: Number(e.target.value),
                    },
                  }))
                }
                className="w-full h-[38px] sm:h-[44px] px-2.5 sm:px-3.5 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              >
                {Array.from({ length: 21 }, (_, idx) => idx + 1).map((hr) => (
                  <option key={hr} value={hr}>
                    {toArabicDigits(hr)} ساعة
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      );
    }

    const usePercentageField = university.scaleType === 'percentage';

    return (
      <div key="courses" className="space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs sm:text-base font-bold text-[#5E000B] flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-[#960112] text-white text-[11px] sm:text-xs tabular-nums-strict">
              {numStr}
            </span>
            مساقات الفصل ({toArabicDigits(state.courses.length)})
          </label>

          <button
            type="button"
            onClick={handleAddCourse}
            className="h-[34px] sm:h-[40px] px-2.5 sm:px-3.5 bg-[#960112] hover:bg-[#5E000B] text-white text-xs sm:text-sm font-bold eng-btn-radius inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            إضافة مساق
          </button>
        </div>

        <div className="space-y-2.5 sm:space-y-3">
          {state.courses.map((course, idx) => (
            <div
              key={course.id}
              className={`eng-reveal rounded-xl border p-2.5 sm:p-3.5 space-y-2 shadow-xs transition-colors ${
                course.isRetake
                  ? 'border-[#960112]/50 bg-gradient-to-br from-[#F4DCDE] to-[#EAD0D2] ring-1 ring-[#FFA800]/55'
                  : 'border-[rgba(94,0,11,0.22)] bg-gradient-to-br from-[#F3E5E4] to-[#EBD8D7]'
              }`}
            >
              {/* Row 1: Course Name + Compact Retake Toggle right next to it + Delete */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <input
                  type="text"
                  placeholder={`مساق ${toArabicDigits(idx + 1)} (مثال: تفاضل 1)`}
                  value={course.name}
                  onChange={(e) =>
                    handleCoursePatch(course.id, { name: e.target.value })
                  }
                  aria-label={`اسم المساق ${toArabicDigits(idx + 1)}`}
                  className="flex-1 min-w-0 h-[36px] sm:h-[40px] px-2.5 sm:px-3 bg-white border border-[rgba(94,0,11,0.28)] eng-btn-radius text-xs sm:text-sm font-semibold text-[#23080B] focus:outline-none focus:border-[#960112]"
                />

                <button
                  type="button"
                  onClick={() =>
                    handleCoursePatch(course.id, { isRetake: !course.isRetake })
                  }
                  aria-pressed={course.isRetake}
                  title="تفعيل أو إلغاء احتساب المادة كمعادة"
                  className={`h-[36px] sm:h-[40px] px-2 sm:px-2.5 shrink-0 eng-btn-radius border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                    course.isRetake
                      ? 'bg-[#960112] text-white border-[#5E000B] shadow-xs'
                      : 'bg-white text-[#5E000B] border-[rgba(94,0,11,0.28)] hover:bg-[#FFF1D6]'
                  }`}
                >
                  <RefreshCw className="h-3 w-3 shrink-0" />
                  <span>إعادة</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRemoveCourse(course.id)}
                  disabled={state.courses.length <= 1}
                  aria-label="حذف المساق"
                  className="h-[36px] w-[36px] sm:h-[40px] sm:w-[40px] shrink-0 inline-flex items-center justify-center eng-btn-radius border border-[rgba(94,0,11,0.26)] bg-white text-[#B40014] hover:bg-[#FFF0F1] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </button>
              </div>

              {/* Row 2: Grade/Mark & Credits always side-by-side */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] sm:text-[11px] font-bold text-[#4A0810] mb-0.5">
                    {usePercentageField ? 'العلامة (%)' : 'المعدل / التقدير'}
                  </label>
                  {usePercentageField ? (
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="35 - 100"
                      value={course.percentValue}
                      onChange={(e) =>
                        handleCoursePatch(course.id, { percentValue: e.target.value })
                      }
                      className="w-full h-[36px] sm:h-[40px] px-2.5 sm:px-3 bg-white border border-[rgba(94,0,11,0.28)] eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
                    />
                  ) : (
                    <select
                      value={course.gradeSymbol}
                      onChange={(e) =>
                        handleCoursePatch(course.id, { gradeSymbol: e.target.value })
                      }
                      className="w-full h-[36px] sm:h-[40px] px-2 sm:px-2.5 bg-white border border-[rgba(94,0,11,0.28)] eng-btn-radius text-xs sm:text-sm font-bold text-[#5E000B] focus:outline-none focus:border-[#960112]"
                    >
                      {university.grades.map((g) => (
                        <option key={g.symbol} value={g.symbol}>
                          {g.symbol} ({toArabicDigits(g.points.toFixed(2))})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] sm:text-[11px] font-bold text-[#4A0810] mb-0.5">
                    عدد الساعات
                  </label>
                  <select
                    value={course.credits}
                    onChange={(e) =>
                      handleCoursePatch(course.id, { credits: Number(e.target.value) })
                    }
                    className="w-full h-[36px] sm:h-[40px] px-2 sm:px-2.5 bg-white border border-[rgba(94,0,11,0.28)] eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((h) => (
                      <option key={h} value={h}>
                        {toArabicDigits(h)} ساعات
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conditional Retake Old Grade input or semester note */}
              {course.isRetake && state.mode === 'cumulative_and_semester' && (
                <div className="eng-reveal pt-2 border-t border-[rgba(94,0,11,0.18)] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] sm:text-xs font-bold text-[#5E000B]">
                    التقدير السابق المستبدل:
                  </span>
                  {usePercentageField ? (
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="العلامة السابقة (%)"
                      value={course.oldPercentValue}
                      onChange={(e) =>
                        handleCoursePatch(course.id, { oldPercentValue: e.target.value })
                      }
                      className="w-28 sm:w-36 h-[34px] sm:h-[38px] px-2.5 bg-white border border-[#960112]/45 eng-btn-radius text-xs sm:text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
                    />
                  ) : (
                    <select
                      value={course.oldGradeSymbol}
                      onChange={(e) =>
                        handleCoursePatch(course.id, { oldGradeSymbol: e.target.value })
                      }
                      className="w-32 sm:w-40 h-[34px] sm:h-[38px] px-2 bg-white border border-[#960112]/45 eng-btn-radius text-xs sm:text-sm font-bold text-[#5E000B] focus:outline-none focus:border-[#960112]"
                    >
                      {university.grades.map((g) => (
                        <option key={g.symbol} value={g.symbol}>
                          {g.symbol} ({toArabicDigits(g.points.toFixed(2))})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {course.isRetake && state.mode === 'semester_only' && (
                <div className="eng-reveal pt-1.5 border-t border-[rgba(94,0,11,0.18)] text-[11px] font-bold text-[#4A0810]">
                  لحساب استبدال علامتها في التراكمي فعّل «أرغب بحساب المعدل التراكمي أيضاً» أعلاه.
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Build ordered active steps so numbering never skips when `previous` is hidden in semester_only
  let visibleStepIndex = 0;
  const formPanel = (
    <div className="eng-card-lg overflow-hidden no-print">
      {/* Maroon Section Header Bar */}
      <div className="eng-section-bar px-3.5 py-2.5 sm:px-5 sm:py-3.5 text-white flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-lg font-extrabold text-white truncate">
            {config.sections.calculatorTitle}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#FFF1D6]/90 truncate">
            أدخل بياناتك ليتم الحساب مباشرة وبشكل فوري
          </p>
        </div>

        <button
          type="button"
          onClick={onResetForm}
          className="h-[32px] sm:h-[36px] px-2.5 sm:px-3 eng-btn-radius border border-[#FFA800]/60 bg-black/25 hover:bg-black/40 text-[11px] sm:text-xs font-bold text-[#FFF1D6] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          إعادة تعيين
        </button>
      </div>

      <div className="p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        {/* Progress Bar */}
        <div className="eng-progress-wrapper space-y-1">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#5C3A3E]">
            <span>اكتمال بيانات الحساب</span>
            <span className="tabular-nums-strict font-bold text-[#5E000B]">
              {toArabicDigits(Math.round(result.completionRatio * 100))}%
            </span>
          </div>
          <div className="h-2 sm:h-2.5 w-full rounded-full bg-[#F5EAE8] border border-[rgba(94,0,11,0.14)] overflow-hidden">
            <div
              className="h-full w-full eng-progress-fill rounded-full"
              style={{
                transform: `scaleX(${Math.max(0.04, result.completionRatio)})`,
                background: isComplete
                  ? '#174E2B'
                  : 'linear-gradient(90deg, #960112 0%, #FFA800 100%)',
              }}
            />
          </div>
        </div>

        {/* Dynamic Questions separated by clear maroon horizontal lines */}
        <div>
          {questionOrder.map((key) => {
            if (key === 'previous' && state.mode === 'semester_only') {
              return null;
            }
            visibleStepIndex += 1;
            const showMaroonDivider = visibleStepIndex > 1;
            return (
              <div
                key={`wrap-${key}`}
                className={
                  showMaroonDivider
                    ? 'mt-4 pt-4 sm:mt-5 sm:pt-5 border-t-2 border-[#960112]/75'
                    : ''
                }
              >
                {renderQuestionBlock(key, visibleStepIndex)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const resultPanel = (
    <div className="lg:sticky lg:top-5 space-y-4">
      <div className="eng-card-lg overflow-hidden relative">
        {/* Maroon Section Header Bar */}
        <div className="eng-section-bar px-3.5 py-2.5 sm:px-5 sm:py-3.5 text-white flex items-center justify-between gap-2 relative z-10">
          <h2 className="text-sm sm:text-lg font-extrabold text-white flex items-center gap-2">
            <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 text-[#FFA800]" />
            {config.sections.resultTitle}
          </h2>
          <span className="text-[11px] sm:text-xs font-bold text-[#FFF1D6] bg-black/25 px-2 py-0.5 rounded-md">
            {university.shortName}
          </span>
        </div>

        {/* Card Watermark */}
        {config.layout.showWatermark && (
          <div className="eng-card-watermark" aria-hidden="true">
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="flex items-center gap-3">
                <img
                  src={BRAND_LOGOS.engineering}
                  alt=""
                  className="h-14 w-14 object-contain rounded-lg bg-white p-1"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={BRAND_LOGOS.tasharak}
                  alt=""
                  className="h-14 w-14 object-contain rounded-lg bg-white p-1"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="text-xs sm:text-sm font-bold text-[#5E000B]">
                لجنة كلية الهندسة • التجمع الشبابي تشارك
              </span>
            </div>
          </div>
        )}

        <div className="relative z-10 p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
          {/* Redesigned Primary Score Showcase: Radial Academic Dial + Standing Summary */}
          {(() => {
            const pct = result.isValid
              ? Math.max(0, Math.min(100, result.scalePercent))
              : 0;
            const radius = 48;
            const circumference = 2 * Math.PI * radius;
            const dashOffset = circumference - (pct / 100) * circumference;
            const maxScaleLabel =
              university.scaleType === 'percentage'
                ? '١٠٠٪'
                : toArabicDigits(university.maxScale.toFixed(2));
            const scoreTitle =
              result.mode === 'semester_only'
                ? 'المعدل الفصلي المحسوب'
                : result.mode === 'target_planner'
                ? 'المعدل الفصلي المطلوب للهدف'
                : 'المعدل التراكمي الجديد';

            return (
              <div className="rounded-2xl bg-gradient-to-bl from-[#FFFDF9] via-[#FAF2EF] to-[#F3E1E2] border border-[#960112]/25 p-3.5 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#960112]/20 text-[11px] sm:text-xs font-bold text-[#5C3A3E]">
                  <span className="text-[#5E000B] font-extrabold">{scoreTitle}</span>
                  <span className="tabular-nums-strict">
                    {university.shortName} · من {maxScaleLabel}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 sm:gap-5">
                  {/* Radial Circular Progress Ring */}
                  <div className="relative h-[108px] w-[108px] sm:h-[124px] sm:w-[124px] shrink-0 flex items-center justify-center">
                    <svg
                      viewBox="0 0 120 120"
                      className="h-full w-full -rotate-90"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="gpaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#960112" />
                          <stop offset="100%" stopColor="#FFA800" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke="rgba(94, 0, 11, 0.13)"
                        strokeWidth="10"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke="url(#gpaRingGrad)"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        style={{
                          transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                      />
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-xl sm:text-2xl font-extrabold tabular-nums-strict text-[#5E000B] leading-none">
                        {result.isValid
                          ? formatGpaArabic(animatedPrimary, university.scaleType)
                          : '—'}
                      </span>
                      <span className="mt-1 text-[10px] sm:text-[11px] font-bold text-[#5C3A3E] tabular-nums-strict">
                        من {maxScaleLabel}
                      </span>
                    </div>
                  </div>

                  {/* Standing & Achievement Summary */}
                  <div className="min-w-0 flex-1 space-y-2 text-right">
                    <div>
                      <div className="text-[11px] sm:text-xs font-semibold text-[#5C3A3E]">
                        التقدير العام
                      </div>
                      <div className="text-lg sm:text-2xl font-extrabold text-[#960112] leading-tight mt-0.5">
                        {result.isValid ? result.standingLabel : 'بانتظار إكمال البيانات'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-bold text-[#4A0810] tabular-nums-strict">
                      <span>نسبة التحصيل: {toArabicDigits(Math.round(pct))}٪</span>
                      {result.isValid && result.gpaDelta !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              result.gpaDelta >= 0 ? 'text-[#174E2B]' : 'text-[#B40014]'
                            }
                          >
                            التغير: {result.gpaDelta >= 0 ? '+' : ''}
                            {toArabicDigits(result.gpaDelta.toFixed(2))}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Validation Errors */}
          {!result.isValid && result.errors.length > 0 && (
            <div className="rounded-xl bg-[#FFF0F1] border border-[#B40014]/25 p-3 space-y-1 text-xs text-[#B40014]">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                يرجى مراجعة الحقول التالية لإظهار النتيجة:
              </div>
              <ul className="list-disc pr-5 space-y-0.5">
                {result.errors.slice(0, 4).map((err, i) => (
                  <li key={i}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Warnings */}
          {result.isValid && result.warnings.length > 0 && (
            <div className="rounded-xl bg-[#FFF1D6] border border-[#FFA800]/50 p-3 space-y-1 text-xs text-[#5E000B]">
              {result.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#960112] mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Breakdown KPIs: Semester GPA & Registered Hours ALWAYS Side-by-Side */}
          {result.isValid && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <div className="eng-breakdown-row rounded-xl border border-[rgba(94,0,11,0.16)] bg-[#FAF3F2] px-3 py-2.5 sm:px-3.5 sm:py-3">
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#5C3A3E]">
                    <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#960112] shrink-0" />
                    <span className="truncate">المعدل الفصلي</span>
                  </div>
                  <div className="mt-1 text-base sm:text-xl font-extrabold tabular-nums-strict text-[#5E000B]">
                    {result.mode === 'target_planner'
                      ? formatGpaArabic(result.targetRequiredSemesterGpa ?? 0, university.scaleType)
                      : formatGpaArabic(result.semesterGpa, university.scaleType)}
                  </div>
                </div>

                <div className="eng-breakdown-row rounded-xl border border-[rgba(94,0,11,0.16)] bg-[#FAF3F2] px-3 py-2.5 sm:px-3.5 sm:py-3">
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#5C3A3E]">
                    <Layers className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#960112] shrink-0" />
                    <span className="truncate">الساعات المسجلة</span>
                  </div>
                  <div className="mt-1 text-base sm:text-xl font-extrabold tabular-nums-strict text-[#5E000B]">
                    {toArabicDigits(result.semesterCredits)} ساعة
                  </div>
                </div>
              </div>

              {result.mode !== 'semester_only' && (
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  <div className="eng-breakdown-row rounded-xl border border-[rgba(94,0,11,0.16)] bg-[#FFF9ED] px-3 py-2.5 sm:px-3.5 sm:py-3">
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#5C3A3E]">
                      <Award className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#FFA800] shrink-0" />
                      <span className="truncate">المعدل التراكمي</span>
                    </div>
                    <div className="mt-1 text-base sm:text-xl font-extrabold tabular-nums-strict text-[#5E000B]">
                      {formatGpaArabic(result.cumulativeGpa, university.scaleType)}
                    </div>
                  </div>

                  <div className="eng-breakdown-row rounded-xl border border-[rgba(94,0,11,0.16)] bg-[#FFF9ED] px-3 py-2.5 sm:px-3.5 sm:py-3">
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#5C3A3E]">
                      <RefreshCw className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#5E000B] shrink-0" />
                      <span className="truncate">إجمالي الساعات</span>
                    </div>
                    <div className="mt-1 text-base sm:text-xl font-extrabold tabular-nums-strict text-[#5E000B]">
                      {toArabicDigits(result.totalCumulativeCredits)} ساعة
                    </div>
                  </div>
                </div>
              )}

              {/* Target achievable badge */}
              {result.mode === 'target_planner' && result.targetAchievable !== null && (
                <div
                  className={`rounded-xl p-2.5 sm:p-3 text-xs font-bold flex items-center gap-2 ${
                    result.targetAchievable
                      ? 'bg-[#EDF8F1] text-[#174E2B] border border-[#174E2B]/20'
                      : 'bg-[#FFF0F1] text-[#B40014] border border-[#B40014]/20'
                  }`}
                >
                  {result.targetAchievable ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>الهدف قابل للتحقيق ضمن سقف {university.shortName}.</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>الهدف يتجاوز سقف الفصل الواحد الأقصى في هذه الجامعة.</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Print & Offline Export Buttons */}
          <div className="pt-1 grid grid-cols-2 gap-2 no-print">
            <button
              type="button"
              onClick={onPrintCertificate}
              disabled={!result.isValid}
              className="min-h-[40px] sm:min-h-[46px] px-2.5 sm:px-4 py-2 bg-[#960112] hover:bg-[#5E000B] disabled:opacity-45 text-white text-[11px] sm:text-sm font-bold eng-btn-radius inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              طباعة الشهادة
            </button>

            <button
              type="button"
              onClick={onDownloadOfflineHtml}
              disabled={!result.isValid}
              className="min-h-[40px] sm:min-h-[46px] px-2.5 sm:px-4 py-2 bg-[#FFF1D6] hover:bg-[#FFA800]/30 disabled:opacity-45 text-[#5E000B] border border-[#FFA800] text-[11px] sm:text-sm font-bold eng-btn-radius inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              تنزيل للطباعة
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <section
      className={`grid grid-cols-1 gap-4 sm:gap-6 items-start ${
        config.layout.swapColumns
          ? 'lg:grid-cols-[0.95fr_1.25fr]'
          : 'lg:grid-cols-[1.25fr_0.95fr]'
      }`}
    >
      {config.layout.swapColumns ? (
        <>
          {resultPanel}
          {formPanel}
        </>
      ) : (
        <>
          {formPanel}
          {resultPanel}
        </>
      )}
    </section>
  );
}
