import { Compass, ExternalLink } from 'lucide-react';
import { BRAND_LOGOS, DigitalPortalConfig } from '../data/defaultConfig';

interface DigitalPortalSectionProps {
  portal: DigitalPortalConfig;
  forceShowPreview?: boolean;
}

function getSafePortalUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'https://ourlink-lajneh2.vercel.app/';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return 'https://ourlink-lajneh2.vercel.app/';
  return `https://${trimmed}`;
}

function PortalBadge({
  logoMode,
  variant,
}: {
  logoMode: DigitalPortalConfig['logoMode'];
  variant: 'dark' | 'light' | 'compact';
}) {
  const sizeClass =
    variant === 'compact'
      ? 'h-10 w-10 rounded-xl p-1'
      : 'h-12 w-12 sm:h-14 sm:w-14 rounded-xl p-1.5';

  if (logoMode === 'engineering' || logoMode === 'tasharak') {
    const src =
      logoMode === 'tasharak' ? BRAND_LOGOS.tasharak : BRAND_LOGOS.engineering;
    const alt =
      logoMode === 'tasharak' ? 'التجمع الشبابي تشارك' : 'لجنة كلية الهندسة';

    return (
      <div
        className={`${sizeClass} shrink-0 bg-white border border-[#FFA800]/65 flex items-center justify-center overflow-hidden shadow-xs`}
      >
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-contain"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  return (
    <div
      className={`${
        variant === 'compact' ? 'h-10 w-10' : 'h-12 w-12 sm:h-14 sm:w-14'
      } shrink-0 rounded-xl flex items-center justify-center shadow-xs ${
        variant === 'dark'
          ? 'bg-[#FFA800] text-[#23080B]'
          : 'bg-[#960112] text-[#FFA800]'
      }`}
    >
      <Compass className={variant === 'compact' ? 'h-5 w-5' : 'h-6 w-6 sm:h-7 sm:w-7'} />
    </div>
  );
}

export function DigitalPortalSection({
  portal,
  forceShowPreview = false,
}: DigitalPortalSectionProps) {
  if (!portal.enabled && !forceShowPreview) {
    return null;
  }

  const safeUrl = getSafePortalUrl(portal.url);
  const title = portal.title.trim() || 'البوابة الرقمية للجنة كلية الهندسة';
  const description = portal.description.trim();
  const buttonText = portal.buttonText.trim() || 'افتح البوابة الرقمية';

  if (portal.displayMode === 'banner_side_cta') {
    return (
      <section className="rounded-2xl bg-gradient-to-l from-[#5E000B] via-[#860110] to-[#960112] border border-[#FFA800]/75 shadow-md overflow-hidden no-print">
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:px-6 sm:py-5 text-white hover:bg-black/10 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <PortalBadge logoMode={portal.logoMode} variant="dark" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                {title}
              </h2>
              {description && (
                <p className="mt-1 text-xs sm:text-sm text-[#FFF1D6]/95 leading-relaxed">
                  {description}
                </p>
              )}
            </div>
          </div>

          <span className="shrink-0 w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl bg-[#FFA800] group-hover:bg-[#ffba33] text-[#23080B] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-xs transition-colors">
            <span>{buttonText}</span>
            <ExternalLink className="h-4 w-4 shrink-0" />
          </span>
        </a>
      </section>
    );
  }

  if (portal.displayMode === 'soft_card') {
    return (
      <section className="eng-card-lg overflow-hidden no-print">
        <div className="eng-section-bar-soft px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <PortalBadge logoMode={portal.logoMode} variant="compact" />
            <h2 className="text-sm sm:text-lg font-extrabold text-[#5E000B] truncate">
              {title}
            </h2>
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF3F2]">
          {description && (
            <p className="text-xs sm:text-sm text-[#5C3A3E] leading-relaxed flex-1">
              {description}
            </p>
          )}
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl bg-[#960112] hover:bg-[#5E000B] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-xs transition-colors"
          >
            <span>{buttonText}</span>
            <ExternalLink className="h-4 w-4 shrink-0 text-[#FFA800]" />
          </a>
        </div>
      </section>
    );
  }

  if (portal.displayMode === 'minimal_strip') {
    return (
      <section className="rounded-2xl bg-[#FFF9ED] border border-[#960112]/25 shadow-xs overflow-hidden no-print">
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5 hover:bg-[#FFF3DC] transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <PortalBadge logoMode={portal.logoMode} variant="compact" />
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-base font-extrabold text-[#5E000B] leading-snug">
                {title}
              </h2>
              {description && (
                <p className="mt-0.5 text-[11px] sm:text-xs text-[#5C3A3E] leading-relaxed line-clamp-2">
                  {description}
                </p>
              )}
            </div>
          </div>

          <span className="shrink-0 w-full sm:w-auto min-h-[38px] px-4 py-2 rounded-lg bg-[#960112] group-hover:bg-[#5E000B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors">
            <span>{buttonText}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#FFA800]" />
          </span>
        </a>
      </section>
    );
  }

  // Default: 'banner_bottom_cta' — full-width horizontal content with bottom CTA strip
  return (
    <section className="rounded-2xl bg-gradient-to-l from-[#5E000B] via-[#860110] to-[#960112] border border-[#FFA800]/75 shadow-md overflow-hidden no-print">
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex flex-col text-white hover:bg-black/10 transition-colors"
      >
        <div className="flex items-center gap-3.5 sm:gap-4 p-4 sm:px-6 sm:py-5">
          <PortalBadge logoMode={portal.logoMode} variant="dark" />

          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs sm:text-sm text-[#FFF1D6]/95 leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-[#FFA800]/30 bg-black/20 px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-center">
          <span className="w-full sm:w-auto min-w-[200px] min-h-[38px] px-6 py-2 rounded-lg bg-[#FFA800] group-hover:bg-[#ffba33] text-[#23080B] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-xs transition-colors">
            <span>{buttonText}</span>
            <ExternalLink className="h-4 w-4 shrink-0" />
          </span>
        </div>
      </a>
    </section>
  );
}
