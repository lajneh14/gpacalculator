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
  BookOpen,
} from 'lucide-react';
import { BRAND_LOGOS, CalculatorSiteConfig, QuestionStepKey } from '../data/defaultConfig';
import {
  JORDAN_GOVERNORATES,
  JORDAN_PUBLIC_UNIVERSITIES,
  UniversityProfile,
} from '../data/universities';
import {
  CalculationMode,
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
      // easeOutExpo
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
      inputFormat: nextUni.supportsLetterInput ? 'letter' : 'percentage',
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
        <div key="university" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm sm:text-base font-bold text-[#5E000B] flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#960112] text-white text-xs tabular-nums-strict">
                {numStr}
              </span>
              اختر الجامعة الحكومية
            </label>
            <span className="text-xs text-[#5C3A3E]">
              {university.name} · سلم{' '}
              {university.scaleType === 'percentage'
                ? '100%'
                : toArabicDigits(university.maxScale.toFixed(2))}
            </span>
          </div>

          {/* Horizontal scrollable tabs on mobile, clean grid on tablet/desktop */}
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {JORDAN_PUBLIC_UNIVERSITIES.map((uni) => {
              const active = uni.id === state.universityId;
              return (
                <button
                  key={uni.id}
                  type="button"
                  onClick={() => handleUniversitySelect(uni.id)}
                  className={`eng-choice-card shrink-0 sm:shrink min-h-[46px] px-3.5 py-2.5 eng-btn-radius border text-right cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'eng-choice-card-active bg-[#960112] text-white border-[#5E000B] shadow-sm'
                      : 'bg-white text-[#23080B] border-[rgba(94,0,11,0.14)] hover:border-[rgba(94,0,11,0.28)] hover:bg-[#FDF5E6]'
                  }`}
                >
                  <span className="text-xs sm:text-sm font-bold whitespace-nowrap sm:whitespace-normal leading-snug">
                    {uni.shortName}
                  </span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums-strict whitespace-nowrap shrink-0 ${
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

          {/* Governorate selector for accurate regional analytics */}
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <label htmlFor="gov-select" className="text-xs font-semibold text-[#5C3A3E]">
              المحافظة (اختياري):
            </label>
            <select
              id="gov-select"
              value={state.governorate}
              onChange={(e) =>
                onChangeState((prev) => ({ ...prev, governorate: e.target.value }))
              }
              className="min-h-[40px] px-3 py-1.5 text-xs sm:text-sm bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-[#23080B] focus:outline-none focus:border-[#960112]"
            >
              <option value="غير محدد">اختر المحافظة...</option>
              {JORDAN_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>
      );
    }

    if (stepKey === 'mode') {
      const modes: { id: CalculationMode; title: string; sub: string }[] = [
        {
          id: 'cumulative_and_semester',
          title: 'الفصلي والتراكمي معاً',
          sub: 'حساب فصلك الحالي وتحديث التراكمي مع المواد المعادة',
        },
        {
          id: 'semester_only',
          title: 'المعدل الفصلي فقط',
          sub: 'لطلبة السنة الأولى أو لحساب فصل واحد مستقل',
        },
        {
          id: 'target_planner',
          title: 'حاسبة المعدل المستهدف',
          sub: 'اعرف المعدل الفصلي اللازم للوصول لهدفك التراكمي',
        },
      ];

      return (
        <div key="mode" className="space-y-3 pt-4 border-t border-[rgba(94,0,11,0.1)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm sm:text-base font-bold text-[#5E000B] flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#960112] text-white text-xs tabular-nums-strict">
                {numStr}
              </span>
              طريقة ونوع الحساب
            </label>

            {university.supportsLetterInput && university.supportsPercentInput && (
              <div className="inline-flex items-center gap-1 p-1 bg-[#FDF5E6] border border-[rgba(94,0,11,0.14)] eng-btn-radius">
                <button
                  type="button"
                  onClick={() =>
                    onChangeState((prev) => ({ ...prev, inputFormat: 'letter' }))
                  }
                  className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    state.inputFormat === 'letter'
                      ? 'bg-[#960112] text-white'
                      : 'text-[#5C3A3E] hover:text-[#23080B]'
                  }`}
                >
                  رموز (A+ .. F)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeState((prev) => ({ ...prev, inputFormat: 'percentage' }))
                  }
                  className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    state.inputFormat === 'percentage'
                      ? 'bg-[#960112] text-white'
                      : 'text-[#5C3A3E] hover:text-[#23080B]'
                  }`}
                >
                  علامة مئوية (%)
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {modes.map((m) => {
              const active = state.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeState((prev) => ({ ...prev, mode: m.id }))}
                  className={`eng-choice-card min-h-[56px] p-3 eng-btn-radius border text-right cursor-pointer ${
                    active
                      ? 'eng-choice-card-active bg-[#FFF1D6] border-[#FFA800] text-[#5E000B]'
                      : 'bg-white border-[rgba(94,0,11,0.14)] text-[#23080B] hover:bg-[#FDF5E6]'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold">{m.title}</div>
                  <div className="text-[11px] text-[#5C3A3E] mt-0.5 leading-snug">{m.sub}</div>
                </button>
              );
            })}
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
          className="eng-reveal space-y-3 pt-4 border-t border-[rgba(94,0,11,0.1)]"
        >
          <label className="text-sm sm:text-base font-bold text-[#5E000B] flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#960112] text-white text-xs tabular-nums-strict">
              {numStr}
            </span>
            السجل التراكمي السابق
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prev-gpa"
                className="block text-xs font-semibold text-[#5C3A3E] mb-1.5"
              >
                المعدل التراكمي السابق (من{' '}
                {university.scaleType === 'percentage'
                  ? '100%'
                  : toArabicDigits(university.maxScale.toFixed(2))}
                )
              </label>
              <input
                id="prev-gpa"
                type="text"
                inputMode="decimal"
                placeholder={university.scaleType === 'percentage' ? 'مثال: 76.5' : 'مثال: 3.25'}
                value={state.previousGpa}
                onChange={(e) =>
                  onChangeState((prev) => ({ ...prev, previousGpa: e.target.value }))
                }
                className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              />
            </div>

            <div>
              <label
                htmlFor="prev-hours"
                className="block text-xs font-semibold text-[#5C3A3E] mb-1.5"
              >
                الساعات المعتمدة المحتسبة سابقاً
              </label>
              <input
                id="prev-hours"
                type="text"
                inputMode="numeric"
                placeholder="مثال: 48"
                value={state.previousHours}
                onChange={(e) =>
                  onChangeState((prev) => ({ ...prev, previousHours: e.target.value }))
                }
                className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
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
          className="eng-reveal space-y-3 pt-4 border-t border-[rgba(94,0,11,0.1)]"
        >
          <label className="text-sm sm:text-base font-bold text-[#5E000B] flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#960112] text-white text-xs tabular-nums-strict">
              {numStr}
            </span>
            بيانات الهدف المطلوب
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="target-gpa"
                className="block text-xs font-semibold text-[#5C3A3E] mb-1.5"
              >
                المعدل التراكمي المستهدف
              </label>
              <input
                id="target-gpa"
                type="text"
                inputMode="decimal"
                placeholder={university.scaleType === 'percentage' ? 'مثال: 80' : 'مثال: 3.50'}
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
                className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              />
            </div>

            <div>
              <label
                htmlFor="planned-credits"
                className="block text-xs font-semibold text-[#5C3A3E] mb-1.5"
              >
                ساعات الفصل القادم المسجلة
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
                className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
              >
                {Array.from({ length: 21 }, (_, idx) => idx + 1).map((hr) => (
                  <option key={hr} value={hr}>
                    {toArabicDigits(hr)} ساعة معتمدة
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      );
    }

    const usePercentageField =
      university.scaleType === 'percentage' ||
      (university.supportsPercentInput && state.inputFormat === 'percentage');

    return (
      <div key="courses" className="space-y-3 pt-4 border-t border-[rgba(94,0,11,0.1)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm sm:text-base font-bold text-[#5E000B] flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#960112] text-white text-xs tabular-nums-strict">
              {numStr}
            </span>
            مساقات الفصل الحالي ({toArabicDigits(state.courses.length)})
          </label>

          <button
            type="button"
            onClick={handleAddCourse}
            className="min-h-[40px] px-3.5 py-1.5 bg-[#960112] hover:bg-[#5E000B] text-white text-xs sm:text-sm font-bold eng-btn-radius inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            إضافة مساق
          </button>
        </div>

        <div className="space-y-3">
          {state.courses.map((course, idx) => (
            <div
              key={course.id}
              className="eng-reveal rounded-xl border border-[rgba(94,0,11,0.14)] bg-[#FDF5E6]/65 p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                {/* Course Name */}
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-[#5C3A3E] mb-1">
                    اسم المساق {toArabicDigits(idx + 1)} (اختياري)
                  </label>
                  <input
                    type="text"
                    placeholder={`مساق ${toArabicDigits(idx + 1)} (مثال: تفاضل 1)`}
                    value={course.name}
                    onChange={(e) =>
                      handleCoursePatch(course.id, { name: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 py-2 bg-white border border-[rgba(94,0,11,0.18)] eng-btn-radius text-sm text-[#23080B] focus:outline-none focus:border-[#960112]"
                  />
                </div>

                {/* Credits */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#5C3A3E] mb-1">
                    الساعات
                  </label>
                  <select
                    value={course.credits}
                    onChange={(e) =>
                      handleCoursePatch(course.id, { credits: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-2.5 py-2 bg-white border border-[rgba(94,0,11,0.18)] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((h) => (
                      <option key={h} value={h}>
                        {toArabicDigits(h)} س
                      </option>
                    ))}
                  </select>
                </div>

                {/* Grade */}
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[#5C3A3E] mb-1">
                    {usePercentageField ? 'العلامة (%)' : 'التقدير'}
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
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-[rgba(94,0,11,0.18)] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
                    />
                  ) : (
                    <select
                      value={course.gradeSymbol}
                      onChange={(e) =>
                        handleCoursePatch(course.id, { gradeSymbol: e.target.value })
                      }
                      className="w-full min-h-[44px] px-2.5 py-2 bg-white border border-[rgba(94,0,11,0.18)] eng-btn-radius text-sm font-bold text-[#5E000B] focus:outline-none focus:border-[#960112]"
                    >
                      {university.grades.map((g) => (
                        <option key={g.symbol} value={g.symbol}>
                          {g.symbol} ({toArabicDigits(g.points.toFixed(2))})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Retake + Delete */}
                <div className="sm:col-span-3 flex items-center gap-2">
                  {state.mode === 'cumulative_and_semester' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCoursePatch(course.id, { isRetake: !course.isRetake })
                      }
                      className={`flex-1 min-h-[44px] px-2.5 py-2 eng-btn-radius border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                        course.isRetake
                          ? 'bg-[#FFF1D6] border-[#FFA800] text-[#5E000B]'
                          : 'bg-white border-[rgba(94,0,11,0.18)] text-[#5C3A3E] hover:bg-[#FFF9EF]'
                      }`}
                    >
                      {course.isRetake ? 'معادة ✓' : 'مادة جديدة'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveCourse(course.id)}
                    disabled={state.courses.length <= 1}
                    aria-label="حذف المساق"
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center eng-btn-radius border border-[rgba(94,0,11,0.16)] bg-white text-[#B40014] hover:bg-[#FFF0F1] disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Conditional Retake Old Grade input */}
              {course.isRetake && state.mode === 'cumulative_and_semester' && (
                <div className="eng-reveal pt-2.5 border-t border-[rgba(94,0,11,0.1)] flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-[#960112]">
                    التقدير السابق للمساق المعاد (سيتم استبداله):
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
                      className="w-36 min-h-[40px] px-3 py-1.5 bg-white border border-[#FFA800] eng-btn-radius text-sm font-bold tabular-nums-strict text-[#23080B] focus:outline-none focus:border-[#960112]"
                    />
                  ) : (
                    <select
                      value={course.oldGradeSymbol}
                      onChange={(e) =>
                        handleCoursePatch(course.id, { oldGradeSymbol: e.target.value })
                      }
                      className="w-40 min-h-[40px] px-3 py-1.5 bg-white border border-[#FFA800] eng-btn-radius text-sm font-bold text-[#5E000B] focus:outline-none focus:border-[#960112]"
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
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Build ordered active steps so numbering never skips when `previous` is hidden in semester_only
  let visibleStepIndex = 0;
  const formPanel = (
    <div className="eng-card-lg p-5 sm:p-6 space-y-5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#5E000B]">
            {config.sections.calculatorTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C3A3E]">
            أدخل بياناتك ليتم الحساب مباشرة وبشكل فوري
          </p>
        </div>

        <button
          type="button"
          onClick={onResetForm}
          className="min-h-[40px] px-3 py-1.5 eng-btn-radius border border-[rgba(94,0,11,0.18)] bg-white text-xs font-bold text-[#5C3A3E] hover:text-[#960112] hover:bg-[#FDF5E6] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          إعادة تعيين
        </button>
      </div>

      {/* Progress Bar */}
      <div className="eng-progress-wrapper space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-[#5C3A3E]">
          <span>اكتمال بيانات الحساب</span>
          <span className="tabular-nums-strict font-bold text-[#5E000B]">
            {toArabicDigits(Math.round(result.completionRatio * 100))}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#FDF5E6] border border-[rgba(94,0,11,0.12)] overflow-hidden">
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

      {/* Dynamic Questions */}
      <div className="space-y-5">
        {questionOrder.map((key) => {
          if (key === 'previous' && state.mode === 'semester_only') {
            return null;
          }
          visibleStepIndex += 1;
          return renderQuestionBlock(key, visibleStepIndex);
        })}
      </div>
    </div>
  );

  const resultPanel = (
    <div className="lg:sticky lg:top-5 space-y-4">
      <div className="eng-card-lg p-5 sm:p-6 relative overflow-hidden">
        {/* Card Watermark */}
        {config.layout.showWatermark && (
          <div className="eng-card-watermark" aria-hidden="true">
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="flex items-center gap-3">
                <img
                  src={BRAND_LOGOS.engineering}
                  alt=""
                  className="h-16 w-16 object-contain"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={BRAND_LOGOS.tasharak}
                  alt=""
                  className="h-12 w-auto object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="text-sm font-bold text-[#5E000B]">
                لجنة كلية الهندسة • التجمع الشبابي تشارك
              </span>
            </div>
          </div>
        )}

        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#5E000B] flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-[#960112]" />
              {config.sections.resultTitle}
            </h2>
            <span className="text-xs font-bold text-[#5C3A3E]">
              {university.shortName}
            </span>
          </div>

          {/* Primary Score Box */}
          <div className="rounded-2xl bg-gradient-to-br from-[#5E000B] via-[#960112] to-[#78010F] p-5 text-white border-b-4 border-[#FFA800]">
            <div className="text-xs text-[#FFF1D6]/90 font-semibold">
              {result.mode === 'semester_only'
                ? 'المعدل الفصلي المحسوب'
                : result.mode === 'target_planner'
                ? 'المعدل الفصلي المطلوب للهدف'
                : 'المعدل التراكمي الجديد'}
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-3">
              <div className="text-4xl sm:text-5xl font-extrabold tabular-nums-strict text-[#FFA800]">
                {result.isValid
                  ? formatGpaArabic(animatedPrimary, university.scaleType)
                  : '—'}
              </div>
              <div className="text-left">
                <div className="text-xs text-white/80">التقدير العام</div>
                <div className="text-sm sm:text-base font-bold text-white">
                  {result.standingLabel}
                </div>
              </div>
            </div>

            {/* Gold Meter Gauge */}
            <div className="mt-4 space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-black/25 overflow-hidden">
                <div
                  className="h-full w-full eng-gauge-fill rounded-full bg-gradient-to-l from-[#FFA800] to-[#FFD26A]"
                  style={{
                    transform: `scaleX(${result.isValid ? Math.max(0.03, result.scalePercent / 100) : 0})`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-white/80 tabular-nums-strict">
                <span>{toArabicDigits(0)}</span>
                <span>
                  الحد الأعلى:{' '}
                  {university.scaleType === 'percentage'
                    ? '100%'
                    : toArabicDigits(university.maxScale.toFixed(2))}
                </span>
              </div>
            </div>
          </div>

          {/* Validation Errors */}
          {!result.isValid && result.errors.length > 0 && (
            <div className="rounded-xl bg-[#FFF0F1] border border-[#B40014]/25 p-3.5 space-y-1.5 text-xs text-[#B40014]">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                يرجى مراجعة الحقول التالية لإظهار النتيجة:
              </div>
              <ul className="list-disc pr-5 space-y-1">
                {result.errors.slice(0, 4).map((err, i) => (
                  <li key={i}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Warnings */}
          {result.isValid && result.warnings.length > 0 && (
            <div className="rounded-xl bg-[#FFF1D6] border border-[#FFA800]/50 p-3.5 space-y-1 text-xs text-[#5E000B]">
              {result.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#960112] mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Breakdown KPIs with SVG icons & 55ms staggered reveal */}
          {result.isValid && (
            <div className="space-y-2">
              {[
                {
                  icon: <TrendingUp className="h-4 w-4 text-[#960112]" />,
                  label: 'المعدل الفصلي',
                  value:
                    result.mode === 'target_planner'
                      ? formatGpaArabic(result.targetRequiredSemesterGpa ?? 0, university.scaleType)
                      : formatGpaArabic(result.semesterGpa, university.scaleType),
                },
                {
                  icon: <Award className="h-4 w-4 text-[#FFA800]" />,
                  label: 'المعدل التراكمي',
                  value: formatGpaArabic(result.cumulativeGpa, university.scaleType),
                },
                {
                  icon: <Layers className="h-4 w-4 text-[#5E000B]" />,
                  label: 'ساعات الفصل / الإجمالي',
                  value: `${toArabicDigits(result.semesterCredits)} / ${toArabicDigits(result.totalCumulativeCredits)} ساعة`,
                },
                ...(result.gpaDelta !== null
                  ? [
                      {
                        icon: <RefreshCw className="h-4 w-4 text-[#174E2B]" />,
                        label: 'مقدار التغير عن التراكمي السابق',
                        value: `${result.gpaDelta >= 0 ? '+' : ''}${toArabicDigits(result.gpaDelta.toFixed(2))}`,
                      },
                    ]
                  : []),
              ].map((row, idx) => (
                <div
                  key={row.label}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  className="eng-breakdown-row flex items-center justify-between gap-3 rounded-xl border border-[rgba(94,0,11,0.12)] bg-white/90 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5C3A3E]">
                    {row.icon}
                    <span>{row.label}</span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold tabular-nums-strict text-[#5E000B]">
                    {row.value}
                  </span>
                </div>
              ))}

              {/* Target achievable badge */}
              {result.mode === 'target_planner' && result.targetAchievable !== null && (
                <div
                  className={`rounded-xl p-3 text-xs font-bold flex items-center gap-2 ${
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

              {/* Per-course breakdown summary */}
              {result.breakdown.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-xs font-bold text-[#5C3A3E] flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-[#960112]" />
                    تفصيل نقاط المساقات
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pl-1">
                    {result.breakdown.map((item, idx) => (
                      <div
                        key={item.id}
                        style={{ animationDelay: `${(idx + 4) * 55}ms` }}
                        className="eng-breakdown-row flex items-center justify-between gap-2 rounded-lg bg-[#FDF5E6]/80 border border-[rgba(94,0,11,0.1)] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#23080B] truncate">
                            {item.name}{' '}
                            {item.isRetake && (
                              <span className="text-[#960112] font-semibold">(معادة)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5C3A3E]">
                            {toArabicDigits(item.credits)} س · {item.gradeLabel}
                            {item.note ? ` · ${item.note}` : ''}
                          </div>
                        </div>
                        <div className="shrink-0 font-extrabold tabular-nums-strict text-[#5E000B]">
                          {toArabicDigits(item.weightedPoints.toFixed(2))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Print & Offline Export Buttons */}
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5 no-print">
            <button
              type="button"
              onClick={onPrintCertificate}
              disabled={!result.isValid}
              className="min-h-[46px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] disabled:opacity-45 text-white text-xs sm:text-sm font-bold eng-btn-radius inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              طباعة شهادة النتيجة
            </button>

            <button
              type="button"
              onClick={onDownloadOfflineHtml}
              disabled={!result.isValid}
              className="min-h-[46px] px-4 py-2.5 bg-[#FFF1D6] hover:bg-[#FFA800]/30 disabled:opacity-45 text-[#5E000B] border border-[#FFA800] text-xs sm:text-sm font-bold eng-btn-radius inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              تنزيل نسخة للطباعة
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <section
      className={`grid grid-cols-1 gap-6 items-start ${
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
