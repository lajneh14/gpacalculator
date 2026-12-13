import { Calculator } from 'lucide-react';

const GRANTS_CALCULATOR_URL = 'https://calculator-lajneh2.vercel.app/';

export function GrantsCalculatorSection() {
  return (
    <section className="eng-card-lg p-4 sm:p-6 no-print">
      <div className="mb-4">
        <h2 className="text-base sm:text-lg font-bold text-[#5E000B]">
          حاسبة نقاط القروض والمنح الداخلية
        </h2>
      </div>

      <a
        href={GRANTS_CALCULATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-3.5 rounded-xl border border-[rgba(94,0,11,0.14)] bg-white p-3.5 sm:p-4 transition-all duration-200 hover:border-[#FFA800] hover:bg-[#FFF9EF]"
      >
        <div className="h-12 w-12 shrink-0 rounded-xl border border-[rgba(94,0,11,0.12)] bg-[#FFF1D6] text-[#960112] flex items-center justify-center">
          <Calculator className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-sm sm:text-base font-bold text-[#5E000B] group-hover:text-[#960112] leading-snug">
            موقع حاسبة نقاط القروض والمنح الداخلية
          </div>
          <p className="mt-0.5 text-xs text-[#5C3A3E] leading-relaxed">
            احسب نقاطك التقريبية للتنافس على المنح والقروض الداخلية لطلبة الجامعات الأردنية
          </p>
        </div>

        <span className="hidden sm:inline-block shrink-0 text-xs font-bold text-[#960112] group-hover:text-[#5E000B] whitespace-nowrap">
          فتح الموقع
        </span>
      </a>
    </section>
  );
}
