import { useState } from 'react';
import { ChevronDown, BookOpenCheck } from 'lucide-react';
import { UniversityProfile } from '../data/universities';
import { toArabicDigits } from '../utils/arabicNumbers';

interface EligibilityAccordionProps {
  title: string;
  generalItems: string[];
  university: UniversityProfile;
}

export function EligibilityAccordion({ title, generalItems, university }: EligibilityAccordionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="eng-card-lg overflow-hidden no-print">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="eng-section-bar-soft w-full px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3 text-right hover:bg-[#F3E2E0]/80 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#960112] text-[#FFA800] shadow-xs">
            <BookOpenCheck className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-extrabold text-[#5E000B] truncate">{title}</h2>
            <p className="text-[11px] sm:text-xs text-[#5C3A3E] truncate">
              {university.name} · سلم{' '}
              {university.scaleType === 'percentage'
                ? '100%'
                : toArabicDigits(university.maxScale.toFixed(2))}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-[#960112] eng-accordion-chevron ${isOpen ? 'is-open' : ''}`}
        />
      </button>

      <div className={`eng-accordion-panel ${isOpen ? 'is-open' : ''}`}>
        <div className="eng-accordion-inner">
          <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-5 bg-white/90">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              <div className="eng-card-md p-3.5 sm:p-4">
                <h3 className="text-xs sm:text-sm font-bold text-[#5E000B] mb-2">
                  قواعد {university.shortName} المعتمدة
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#23080B] leading-relaxed list-disc pr-5">
                  {university.eligibilityRules.map((rule, i) => (
                    <li key={i}>{rule}</li>
                  ))}
                  <li>{university.retakePolicyNote}</li>
                </ul>
              </div>

              <div className="eng-card-md p-3.5 sm:p-4">
                <h3 className="text-xs sm:text-sm font-bold text-[#5E000B] mb-2">
                  آلية الاحتساب والإرشادات العامة
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#23080B] leading-relaxed list-disc pr-5">
                  {generalItems.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            {university.grades.length > 0 && (
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#5E000B] mb-2">
                  جدول التقديرات والنقاط — {university.name}
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.18)]">
                  <table className="w-full text-xs sm:text-sm text-right border-collapse">
                    <thead>
                      <tr className="bg-[#5E000B] text-white">
                        <th className="py-2 px-3 font-semibold">الرمز</th>
                        <th className="py-2 px-3 font-semibold">التقدير / النسبة</th>
                        <th className="py-2 px-3 font-semibold">النقاط</th>
                        <th className="py-2 px-3 font-semibold">الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {university.grades.map((g, i) => (
                        <tr
                          key={g.symbol}
                          className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF3EA]/70'}
                        >
                          <td className="py-2 px-3 font-bold text-[#960112]">{g.symbol}</td>
                          <td className="py-2 px-3 text-[#23080B]">{g.label}</td>
                          <td className="py-2 px-3 font-bold tabular-nums-strict text-[#5E000B]">
                            {toArabicDigits(g.points.toFixed(2))}
                          </td>
                          <td className="py-2 px-3 text-xs font-semibold">
                            <span className={g.isPassing ? 'text-[#174E2B]' : 'text-[#B40014]'}>
                              {g.isPassing ? 'ناجح' : 'رسوب / دون الحد'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs sm:text-sm font-bold text-[#5E000B] mb-2">
                تصنيف التقدير العام للمعدل
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {university.standings.map((band) => (
                  <div
                    key={band.label}
                    className="rounded-xl border border-[rgba(94,0,11,0.16)] bg-[#FDF3EA]/55 p-2.5 text-center"
                  >
                    <div className="text-xs font-bold text-[#5E000B]">{band.label}</div>
                    <div className="mt-1 text-[11px] sm:text-xs text-[#5C3A3E] tabular-nums-strict">
                      {toArabicDigits(band.min.toFixed(university.scaleType === 'percentage' ? 0 : 2))} —{' '}
                      {toArabicDigits(band.max.toFixed(university.scaleType === 'percentage' ? 0 : 2))}
                      {university.scaleType === 'percentage' ? '%' : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
