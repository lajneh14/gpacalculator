import { Globe, MessageCircle, Youtube, Instagram, Facebook, Linkedin } from 'lucide-react';
import { OfficialLinkItem } from '../data/defaultConfig';

interface OfficialLinksSectionProps {
  title: string;
  links: OfficialLinkItem[];
}

function PlatformIcon({ platform }: { platform: OfficialLinkItem['platform'] }) {
  switch (platform) {
    case 'facebook':
      return <Facebook className="h-5 w-5 text-[#960112]" />;
    case 'instagram':
      return <Instagram className="h-5 w-5 text-[#960112]" />;
    case 'youtube':
      return <Youtube className="h-5 w-5 text-[#960112]" />;
    case 'linkedin':
      return <Linkedin className="h-5 w-5 text-[#960112]" />;
    case 'whatsapp':
    case 'telegram':
      return <MessageCircle className="h-5 w-5 text-[#960112]" />;
    default:
      return <Globe className="h-5 w-5 text-[#960112]" />;
  }
}

export function OfficialLinksSection({ title, links }: OfficialLinksSectionProps) {
  const sorted = [...links].sort((a, b) => a.order - b.order);
  if (!sorted.length) return null;

  return (
    <section className="eng-card-lg overflow-hidden no-print">
      <div className="eng-section-bar-soft px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#960112] text-[#FFA800]">
            <Globe className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <h2 className="text-sm sm:text-lg font-extrabold text-[#5E000B] truncate">{title}</h2>
        </div>
      </div>

      <div className="p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
        {sorted.map((item) => {
          const safeUrl = /^https?:\/\//i.test(item.url) ? item.url : `https://${item.url}`;

          return (
            <a
              key={item.id}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 rounded-xl border border-[rgba(94,0,11,0.14)] bg-[#FAF3F2] p-3 sm:p-3.5 transition-all duration-200 hover:border-[#960112] hover:bg-[#F5E6E4] hover:shadow-xs"
            >
              <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-xl border border-[rgba(94,0,11,0.14)] bg-white flex items-center justify-center overflow-hidden p-1.5">
                {item.logoUrl ? (
                  <img
                    src={item.logoUrl}
                    alt={item.title}
                    className="h-full w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <PlatformIcon platform={item.platform} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-bold text-[#5E000B] group-hover:text-[#960112] truncate">
                  {item.title}
                </div>
                {item.description && (
                  <p className="mt-0.5 text-[11px] sm:text-xs text-[#5C3A3E] line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
