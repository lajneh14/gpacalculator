import { BRAND_LOGOS, CalculatorSiteConfig } from '../data/defaultConfig';
import { UniversityProfile } from '../data/universities';
import { GpaCalculationResult } from '../engine/gpaCalculator';
import { formatDateArabic, formatGpaArabic, toArabicDigits } from '../utils/arabicNumbers';

interface PrintCertificateProps {
  config: CalculatorSiteConfig;
  university: UniversityProfile;
  result: GpaCalculationResult;
}

export function PrintCertificate({
  config,
  university,
  result,
}: PrintCertificateProps) {
  const primaryValue = !result.isValid
    ? '—'
    : result.mode === 'semester_only'
    ? formatGpaArabic(result.semesterGpa, university.scaleType)
    : result.mode === 'target_planner'
    ? formatGpaArabic(result.targetRequiredSemesterGpa ?? 0, university.scaleType)
    : formatGpaArabic(result.cumulativeGpa, university.scaleType);

  return (
    <div className="hidden print-certificate-root relative border-2 border-[#5E000B]/25 rounded-2xl p-8 bg-white text-[#23080B] overflow-hidden">
      {/* Certificate Watermark */}
      <div className="eng-card-watermark">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-5">
            <img
              src={BRAND_LOGOS.engineering}
              alt=""
              className="h-24 w-24 object-contain rounded-xl bg-white p-1"
            />
            <img
              src={BRAND_LOGOS.tasharak}
              alt=""
              className="h-24 w-24 object-contain rounded-xl bg-white p-1"
            />
          </div>
          <span className="text-lg font-extrabold text-[#5E000B]">
            لجنة كلية الهندسة • التجمع الشبابي تشارك
          </span>
        </div>
      </div>

      <div className="relative z-10 space-y-6">
        <div className="flex items-center justify-between border-b-4 border-[#FFA800] pb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#5E000B]">شهادة تقدير المعدل الأكاديمي</h1>
            <p className="text-sm text-[#5C3A3E] mt-1">
              {config.siteName} · {university.name}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGOS.engineering}
              alt="لجنة كلية الهندسة"
              className="h-14 w-14 object-contain rounded-xl bg-white p-1 border border-[#5E000B]/15"
            />
            <img
              src={BRAND_LOGOS.tasharak}
              alt="تشارك"
              className="h-14 w-14 object-contain rounded-xl bg-white p-1 border border-[#5E000B]/15"
            />
          </div>
        </div>

        <div className="rounded-xl bg-[#5E000B] text-white p-5 flex items-center justify-between border-b-4 border-[#FFA800]">
          <div>
            <div className="text-xs text-[#FFF1D6]">
              {result.mode === 'semester_only'
                ? 'المعدل الفصلي المحسوب'
                : result.mode === 'target_planner'
                ? 'المعدل الفصلي المطلوب للهدف'
                : 'المعدل التراكمي الجديد'}
            </div>
            <div className="text-lg font-bold mt-1">التقدير العام: {result.standingLabel}</div>
          </div>
          <div className="text-4xl font-extrabold text-[#FFA800] tabular-nums-strict">
            {primaryValue}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl border border-[#5E000B]/15 bg-[#FDF5E6] p-3">
            <div className="text-xs text-[#5C3A3E]">المعدل الفصلي</div>
            <div className="font-extrabold text-[#5E000B] tabular-nums-strict mt-1">
              {formatGpaArabic(result.semesterGpa, university.scaleType)}
            </div>
          </div>
          <div className="rounded-xl border border-[#5E000B]/15 bg-[#FDF5E6] p-3">
            <div className="text-xs text-[#5C3A3E]">المعدل التراكمي</div>
            <div className="font-extrabold text-[#5E000B] tabular-nums-strict mt-1">
              {formatGpaArabic(result.cumulativeGpa, university.scaleType)}
            </div>
          </div>
          <div className="rounded-xl border border-[#5E000B]/15 bg-[#FDF5E6] p-3">
            <div className="text-xs text-[#5C3A3E]">الساعات (فصلي / تراكمي)</div>
            <div className="font-extrabold text-[#5E000B] tabular-nums-strict mt-1">
              {toArabicDigits(result.semesterCredits)} / {toArabicDigits(result.totalCumulativeCredits)}
            </div>
          </div>
        </div>

        {result.breakdown.length > 0 && (
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-[#5E000B] text-white">
                <th className="p-2 border border-[#5E000B]/20">#</th>
                <th className="p-2 border border-[#5E000B]/20">المساق</th>
                <th className="p-2 border border-[#5E000B]/20">الساعات</th>
                <th className="p-2 border border-[#5E000B]/20">التقدير</th>
                <th className="p-2 border border-[#5E000B]/20">النقاط</th>
                <th className="p-2 border border-[#5E000B]/20">ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {result.breakdown.map((row, idx) => (
                <tr key={row.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]'}>
                  <td className="p-2 border border-[#5E000B]/15 tabular-nums-strict">
                    {toArabicDigits(idx + 1)}
                  </td>
                  <td className="p-2 border border-[#5E000B]/15 font-bold">
                    {row.name} {row.isRetake ? '(معادة)' : ''}
                  </td>
                  <td className="p-2 border border-[#5E000B]/15 tabular-nums-strict">
                    {toArabicDigits(row.credits)}
                  </td>
                  <td className="p-2 border border-[#5E000B]/15 tabular-nums-strict">{row.gradeLabel}</td>
                  <td className="p-2 border border-[#5E000B]/15 tabular-nums-strict font-bold">
                    {toArabicDigits(row.weightedPoints.toFixed(2))}
                  </td>
                  <td className="p-2 border border-[#5E000B]/15">
                    {row.note || (row.isPassing ? 'ناجح' : 'دون حد النجاح')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="pt-4 border-t border-[#5E000B]/15 flex items-center justify-between text-xs text-[#5C3A3E]">
          <span>تاريخ الإصدار: {formatDateArabic(Date.now())}</span>
          <span>{config.disclaimerTitle}</span>
        </div>
      </div>
    </div>
  );
}
