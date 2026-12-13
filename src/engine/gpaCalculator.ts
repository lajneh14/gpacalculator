import { UniversityProfile } from '../data/universities';
import { parseFlexibleNumber, toArabicDigits } from '../utils/arabicNumbers';

export type CalculationMode = 'cumulative_and_semester' | 'semester_only' | 'target_planner';
export type InputFormat = 'letter' | 'percentage';

export interface CourseInput {
  id: string;
  name: string;
  credits: number;
  gradeSymbol: string;
  percentValue: string;
  isRetake: boolean;
  oldGradeSymbol: string;
  oldPercentValue: string;
}

export interface TargetPlannerInput {
  targetCumulativeGpa: string;
  plannedSemesterCredits: number;
}

export interface CalculatorState {
  universityId: string;
  governorate: string;
  mode: CalculationMode;
  inputFormat: InputFormat;
  previousGpa: string;
  previousHours: string;
  courses: CourseInput[];
  targetPlanner: TargetPlannerInput;
}

export interface CourseBreakdownItem {
  id: string;
  name: string;
  credits: number;
  gradeLabel: string;
  numericValue: number;
  weightedPoints: number;
  isRetake: boolean;
  oldGradeLabel?: string;
  oldNumericValue?: number;
  netPointsDelta: number;
  isPassing: boolean;
  note?: string;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface GpaCalculationResult {
  isValid: boolean;
  errors: ValidationIssue[];
  warnings: string[];
  mode: CalculationMode;
  semesterGpa: number;
  cumulativeGpa: number;
  semesterCredits: number;
  totalCumulativeCredits: number;
  semesterPoints: number;
  totalCumulativePoints: number;
  gpaDelta: number | null;
  standingLabel: string;
  standingTone: 'excellent' | 'very_good' | 'good' | 'fair' | 'warning';
  scalePercent: number;
  breakdown: CourseBreakdownItem[];
  targetRequiredSemesterGpa: number | null;
  targetAchievable: boolean | null;
  completionRatio: number;
}

/**
 * Maps a percentage score (0-100) to the closest JUST letter grade points when user switches to percentage input on JUST.
 */
export function mapPercentToUniversityPoints(university: UniversityProfile, percent: number): { points: number; symbol: string; isPassing: boolean } {
  if (university.scaleType === 'percentage') {
    return {
      points: percent,
      symbol: `${toArabicDigits(percent)}%`,
      isPassing: percent >= 50,
    };
  }
  for (const g of university.grades) {
    if (g.minPercent !== undefined && g.maxPercent !== undefined) {
      if (percent >= g.minPercent && percent <= g.maxPercent) {
        return { points: g.points, symbol: g.symbol, isPassing: g.isPassing };
      }
    }
  }
  const fallback = university.grades[university.grades.length - 1];
  return { points: fallback?.points ?? 0, symbol: fallback?.symbol ?? 'F', isPassing: false };
}

function resolveCourseGrade(
  university: UniversityProfile,
  inputFormat: InputFormat,
  symbol: string,
  percentStr: string,
  fieldPrefix: string,
  errors: ValidationIssue[]
): { value: number; label: string; isPassing: boolean } | null {
  if (university.scaleType === 'percentage' || (university.supportsPercentInput && inputFormat === 'percentage')) {
    const parsed = parseFlexibleNumber(percentStr);
    if (parsed === null) {
      errors.push({ field: fieldPrefix, message: 'يرجى إدخال العلامة المئوية (بين 35 و 100).' });
      return null;
    }
    if (parsed < 35 || parsed > 100) {
      errors.push({ field: fieldPrefix, message: 'العلامة المئوية يجب أن تكون بين 35 و 100.' });
      return null;
    }
    if (university.scaleType === 'points') {
      const mapped = mapPercentToUniversityPoints(university, parsed);
      return { value: mapped.points, label: `${mapped.symbol} (${toArabicDigits(parsed)}%)`, isPassing: mapped.isPassing };
    }
    return { value: parsed, label: `${toArabicDigits(parsed)}%`, isPassing: parsed >= 50 };
  }

  const found = university.grades.find((g) => g.symbol === symbol);
  if (!found) {
    errors.push({ field: fieldPrefix, message: 'يرجى اختيار التقدير الحرفي للمساق.' });
    return null;
  }
  return { value: found.points, label: `${found.symbol} (${toArabicDigits(found.points.toFixed(2))})`, isPassing: found.isPassing };
}

export function getStanding(university: UniversityProfile, gpa: number) {
  for (const band of university.standings) {
    if (gpa >= band.min && gpa <= band.max + 0.0001) {
      return { label: band.label, tone: band.tone };
    }
  }
  const last = university.standings[university.standings.length - 1];
  return { label: last?.label ?? '—', tone: last?.tone ?? 'fair' };
}

export function computeCompletionRatio(state: CalculatorState, university: UniversityProfile): number {
  let totalSteps = 2; // university + mode
  let completed = 2;

  if (state.mode === 'cumulative_and_semester' || state.mode === 'target_planner') {
    totalSteps += 2; // prevGpa + prevHours
    if (parseFlexibleNumber(state.previousGpa) !== null) completed += 1;
    if (parseFlexibleNumber(state.previousHours) !== null) completed += 1;
  }

  if (state.mode === 'target_planner') {
    totalSteps += 1;
    if (parseFlexibleNumber(state.targetPlanner.targetCumulativeGpa) !== null) completed += 1;
  } else {
    totalSteps += state.courses.length;
    for (const c of state.courses) {
      const hasGrade =
        university.scaleType === 'percentage' || (university.supportsPercentInput && state.inputFormat === 'percentage')
          ? parseFlexibleNumber(c.percentValue) !== null
          : Boolean(c.gradeSymbol);
      const hasRetakeGrade = !c.isRetake
        ? true
        : university.scaleType === 'percentage' || (university.supportsPercentInput && state.inputFormat === 'percentage')
        ? parseFlexibleNumber(c.oldPercentValue) !== null
        : Boolean(c.oldGradeSymbol);
      if (c.credits > 0 && hasGrade && hasRetakeGrade) completed += 1;
    }
  }

  return totalSteps > 0 ? Math.min(1, completed / totalSteps) : 0;
}

export function calculateUniversityGpa(
  state: CalculatorState,
  university: UniversityProfile
): GpaCalculationResult {
  const errors: ValidationIssue[] = [];
  const warnings: string[] = [];
  const completionRatio = computeCompletionRatio(state, university);

  let prevGpa = 0;
  let prevHours = 0;

  if (state.mode === 'cumulative_and_semester' || state.mode === 'target_planner') {
    const parsedPrevHours = parseFlexibleNumber(state.previousHours);
    const parsedPrevGpa = parseFlexibleNumber(state.previousGpa);

    if (parsedPrevHours === null) {
      errors.push({ field: 'previousHours', message: 'يرجى إدخال عدد الساعات التراكمية السابقة (أو 0 للطالب المستجد).' });
    } else if (parsedPrevHours < 0 || !Number.isInteger(parsedPrevHours) || parsedPrevHours > 300) {
      errors.push({ field: 'previousHours', message: 'الساعات السابقة يجب أن تكون رقماً صحيحاً بين 0 و 300.' });
    } else {
      prevHours = parsedPrevHours;
    }

    if (prevHours > 0) {
      if (parsedPrevGpa === null) {
        errors.push({ field: 'previousGpa', message: 'يرجى إدخال المعدل التراكمي السابق.' });
      } else if (parsedPrevGpa < 0 || parsedPrevGpa > university.maxScale) {
        errors.push({
          field: 'previousGpa',
          message: `المعدل السابق يجب أن يكون ضمن سلم الجامعة (${toArabicDigits(0)} إلى ${toArabicDigits(university.maxScale)}).`,
        });
      } else {
        prevGpa = parsedPrevGpa;
      }
    } else if (parsedPrevGpa !== null) {
      if (parsedPrevGpa < 0 || parsedPrevGpa > university.maxScale) {
        errors.push({
          field: 'previousGpa',
          message: `المعدل السابق يتجاوز الحد الأعلى (${toArabicDigits(university.maxScale)}).`,
        });
      } else {
        prevGpa = parsedPrevGpa;
      }
    }
  }

  // Target planner branch
  if (state.mode === 'target_planner') {
    const targetGpa = parseFlexibleNumber(state.targetPlanner.targetCumulativeGpa);
    const plannedCredits = state.targetPlanner.plannedSemesterCredits;

    if (targetGpa === null) {
      errors.push({ field: 'targetCumulativeGpa', message: 'يرجى إدخال المعدل التراكمي المستهدف.' });
    } else if (targetGpa < university.minScale || targetGpa > university.maxScale) {
      errors.push({
        field: 'targetCumulativeGpa',
        message: `المعدل المستهدف يجب أن يكون بين ${toArabicDigits(university.minScale)} و ${toArabicDigits(university.maxScale)}.`,
      });
    }

    if (!plannedCredits || plannedCredits < 1 || plannedCredits > 24) {
      errors.push({ field: 'plannedSemesterCredits', message: 'ساعات الفصل القادم يجب أن تكون بين 1 و 24 ساعة.' });
    }

    if (errors.length > 0 || targetGpa === null) {
      return {
        isValid: false,
        errors,
        warnings,
        mode: state.mode,
        semesterGpa: 0,
        cumulativeGpa: prevGpa,
        semesterCredits: plannedCredits || 0,
        totalCumulativeCredits: prevHours + (plannedCredits || 0),
        semesterPoints: 0,
        totalCumulativePoints: prevGpa * prevHours,
        gpaDelta: null,
        standingLabel: 'بانتظار إكمال البيانات',
        standingTone: 'fair',
        scalePercent: 0,
        breakdown: [],
        targetRequiredSemesterGpa: null,
        targetAchievable: null,
        completionRatio,
      };
    }

    const totalHoursAfter = prevHours + plannedCredits;
    const requiredTotalPoints = targetGpa * totalHoursAfter;
    const prevPoints = prevGpa * prevHours;
    const requiredSemPoints = requiredTotalPoints - prevPoints;
    const requiredSemGpa = requiredSemPoints / plannedCredits;
    const achievable = requiredSemGpa <= university.maxScale && requiredSemGpa >= 0;

    if (!achievable && requiredSemGpa > university.maxScale) {
      warnings.push(
        `تحقيق ${toArabicDigits(targetGpa.toFixed(2))} يتطلب فصلياً أعلى من سقف الجامعة (${toArabicDigits(university.maxScale)}). جرّب زيادة ساعات الفصل أو إعادة مساقات.`
      );
    }

    const clampedGpa = Math.max(0, Math.min(university.maxScale, requiredSemGpa));
    const standing = getStanding(university, targetGpa);
    const scalePercent = Math.min(100, Math.max(0, (clampedGpa / university.maxScale) * 100));

    return {
      isValid: true,
      errors: [],
      warnings,
      mode: state.mode,
      semesterGpa: requiredSemGpa,
      cumulativeGpa: targetGpa,
      semesterCredits: plannedCredits,
      totalCumulativeCredits: totalHoursAfter,
      semesterPoints: requiredSemPoints,
      totalCumulativePoints: requiredTotalPoints,
      gpaDelta: prevHours > 0 ? targetGpa - prevGpa : null,
      standingLabel: standing.label,
      standingTone: standing.tone,
      scalePercent,
      breakdown: [],
      targetRequiredSemesterGpa: requiredSemGpa,
      targetAchievable: achievable,
      completionRatio,
    };
  }

  // Courses calculation (semester_only or cumulative_and_semester)
  if (!state.courses.length) {
    errors.push({ field: 'courses', message: 'يرجى إضافة مساق واحد على الأقل.' });
  }

  let semesterCredits = 0;
  let semesterPoints = 0;
  let retakeReplacedCredits = 0;
  let retakeRemovedOldPoints = 0;
  const breakdown: CourseBreakdownItem[] = [];

  state.courses.forEach((course, idx) => {
    const labelName = course.name.trim() || `مساق ${toArabicDigits(idx + 1)}`;
    if (!course.credits || course.credits < 1 || course.credits > 12) {
      errors.push({ field: `course-${course.id}-credits`, message: `عدد ساعات «${labelName}» يجب أن يكون بين 1 و 12.` });
      return;
    }

    const resolvedNew = resolveCourseGrade(
      university,
      state.inputFormat,
      course.gradeSymbol,
      course.percentValue,
      `course-${course.id}-grade`,
      errors
    );
    if (!resolvedNew) return;

    const weighted = resolvedNew.value * course.credits;
    semesterCredits += course.credits;
    semesterPoints += weighted;

    let oldLabel: string | undefined;
    let oldVal: number | undefined;
    let netDelta = weighted;
    let note: string | undefined;

    if (course.isRetake && state.mode === 'cumulative_and_semester') {
      const resolvedOld = resolveCourseGrade(
        university,
        state.inputFormat,
        course.oldGradeSymbol,
        course.oldPercentValue,
        `course-${course.id}-oldGrade`,
        errors
      );
      if (resolvedOld) {
        oldLabel = resolvedOld.label;
        oldVal = resolvedOld.value;
        retakeReplacedCredits += course.credits;
        retakeRemovedOldPoints += resolvedOld.value * course.credits;
        netDelta = (resolvedNew.value - resolvedOld.value) * course.credits;

        if (resolvedNew.value < resolvedOld.value) {
          warnings.push(`في «${labelName}» (معادة): العلامة الجديدة أقل من السابقة؛ حسب تعليمات بعض الكليات تُعتمد الأعلى أو الأحدث.`);
          note = 'تنبيه: العلامة الجديدة أقل من السابقة';
        } else {
          note = `استبدال علامة قديمة (+${toArabicDigits(netDelta.toFixed(2))} نقطة)`;
        }
      }
    } else if (course.isRetake && state.mode === 'semester_only') {
      note = 'تُحسب في الفصلي كمساق مسجل لهذا الفصل';
    }

    breakdown.push({
      id: course.id,
      name: labelName,
      credits: course.credits,
      gradeLabel: resolvedNew.label,
      numericValue: resolvedNew.value,
      weightedPoints: weighted,
      isRetake: course.isRetake,
      oldGradeLabel: oldLabel,
      oldNumericValue: oldVal,
      netPointsDelta: netDelta,
      isPassing: resolvedNew.isPassing,
      note,
    });
  });

  if (state.mode === 'cumulative_and_semester' && retakeReplacedCredits > prevHours) {
    errors.push({
      field: 'previousHours',
      message: `مجموع ساعات المواد المعادة (${toArabicDigits(retakeReplacedCredits)}) يتجاوز الساعات التراكمية السابقة (${toArabicDigits(prevHours)}).`,
    });
  }

  if (errors.length > 0 || semesterCredits === 0) {
    return {
      isValid: false,
      errors,
      warnings,
      mode: state.mode,
      semesterGpa: 0,
      cumulativeGpa: prevGpa,
      semesterCredits,
      totalCumulativeCredits: prevHours,
      semesterPoints,
      totalCumulativePoints: prevGpa * prevHours,
      gpaDelta: null,
      standingLabel: 'يرجى إكمال الحقول المطلوبة',
      standingTone: 'fair',
      scalePercent: 0,
      breakdown,
      targetRequiredSemesterGpa: null,
      targetAchievable: null,
      completionRatio,
    };
  }

  const semesterGpa = semesterPoints / semesterCredits;
  let cumulativeGpa = semesterGpa;
  let totalCumulativeCredits = semesterCredits;
  let totalCumulativePoints = semesterPoints;
  let gpaDelta: number | null = null;

  if (state.mode === 'cumulative_and_semester') {
    const prevTotalPoints = prevGpa * prevHours;
    const netAddedCredits = semesterCredits - retakeReplacedCredits;
    totalCumulativeCredits = prevHours + netAddedCredits;
    totalCumulativePoints = prevTotalPoints - retakeRemovedOldPoints + semesterPoints;
    cumulativeGpa = totalCumulativeCredits > 0 ? totalCumulativePoints / totalCumulativeCredits : 0;
    if (prevHours > 0) {
      gpaDelta = cumulativeGpa - prevGpa;
    }
  }

  const primaryScore = state.mode === 'semester_only' ? semesterGpa : cumulativeGpa;
  const standing = getStanding(university, primaryScore);
  const scalePercent = Math.min(100, Math.max(0, (primaryScore / university.maxScale) * 100));

  if (primaryScore < university.warningThreshold) {
    warnings.push(
      `المعدل (${toArabicDigits(primaryScore.toFixed(2))}) دون حد الإنذار الأكاديمي (${toArabicDigits(university.warningThreshold.toFixed(2))}).`
    );
  }

  return {
    isValid: true,
    errors: [],
    warnings,
    mode: state.mode,
    semesterGpa,
    cumulativeGpa,
    semesterCredits,
    totalCumulativeCredits,
    semesterPoints,
    totalCumulativePoints,
    gpaDelta,
    standingLabel: standing.label,
    standingTone: standing.tone,
    scalePercent,
    breakdown,
    targetRequiredSemesterGpa: null,
    targetAchievable: null,
    completionRatio,
  };
}
