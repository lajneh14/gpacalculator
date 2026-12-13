import { Calculator, ExternalLink } from 'lucide-react';

const GRANTS_CALCULATOR_URL = 'https://calculator-lajneh2.vercel.app/';

export function GrantsCalculatorSection() {
  return (
    <section className="rounded-2xl bg-gradient-to-l from-[#5E000B] via-[#860110] to-[#960112] border-2 border-[#FFA800]/75 shadow-md overflow-hidden no-print">
      <a
        href={GRANTS_CALCULATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center justify-between gap-3 p-3.5 sm:p-5 text-white hover:bg-black/10 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-xl bg-[#FFA800] text-[#23080B] flex items-center justify-center shadow-sm">
            <Calculator className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>

          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug">
              حاسبة نقاط القروض والمنح الداخلية
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#FFF1D6]/90 leading-relaxed line-clamp-2">
              احسب نقاطك التقريبية للتنافس على المنح والقروض الداخلية لطلبة الجامعات الأردنية
            </p>
          </div>
        </div>

        <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#FFA800] group-hover:bg-[#ffba33] text-[#23080B] text-xs font-extrabold whitespace-nowrap transition-colors">
          <span>فتح الحاسبة</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </span>
      </a>
    </section>
  );
}
