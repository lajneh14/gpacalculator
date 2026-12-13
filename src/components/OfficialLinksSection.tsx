import { ExternalLink, Globe, Share2, MessageCircle, Youtube, Instagram, Facebook, Linkedin } from 'lucide-react';
import { OfficialLinkItem } from '../data/defaultConfig';

interface OfficialLinksSectionProps {
  title: string;
  links: OfficialLinkItem[];
}

function PlatformIcon({ platform }: { platform: OfficialLinkItem['platform'] }) {
  switch (platform) {
    case 'facebook':
      return <Facebook className="h-4 w-4" />;
    case 'instagram':
      return <Instagram className="h-4 w-4" />;
    case 'youtube':
      return <Youtube className="h-4 w-4" />;
    case 'linkedin':
      return <Linkedin className="h-4 w-4" />;
    case 'whatsapp':
    case 'telegram':
      return <MessageCircle className="h-4 w-4" />;
    default:
      return <Globe className="h-4 w-4" />;
  }
}

export function OfficialLinksSection({ title, links }: OfficialLinksSectionProps) {
  const sorted = [...links].sort((a, b) => a.order - b.order);
  if (!sorted.length) return null;

  return (
    <section className="eng-card-lg p-5 sm:p-6 no-print">
      <div className="flex items-center gap-2.5 mb-4">
        <Share2 className="h-5 w-5 text-[#960112]" />
        <h2 className="text-base sm:text-lg font-bold text-[#5E000B]">{title}</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {sorted.map((item) => {
          const safeUrl = /^https?:\/\//i.test(item.url) ? item.url : `https://${item.url}`;
          return (
            <a
              key={item.id}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3.5 rounded-xl border border-[rgba(94,0,11,0.14)] bg-white p-3.5 transition-all duration-200 hover:border-[#FFA800] hover:bg-[#FFF9EF]"
            >
              <div className="h-12 w-12 shrink-0 rounded-xl border border-[rgba(94,0,11,0.12)] bg-[#FFF9EF] flex items-center justify-center overflow-hidden p-1">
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
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#5E000B] group-hover:text-[#960112] truncate">
                  <span className="text-[#FFA800]">
                    <PlatformIcon platform={item.platform} />
                  </span>
                  <span className="truncate">{item.title}</span>
                </div>
                {item.description && (
                  <p className="mt-0.5 text-xs text-[#5C3A3E] line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>

              <ExternalLink className="h-4 w-4 shrink-0 text-[#5C3A3E] group-hover:text-[#960112] transition-transform group-hover:-translate-x-0.5" />
            </a>
          );
        })}
      </div>
    </section>
  );
}
