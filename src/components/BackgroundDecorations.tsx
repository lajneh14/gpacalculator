import { BRAND_LOGOS } from '../data/defaultConfig';

interface BackgroundDecorationsProps {
  showWatermark: boolean;
}

export function BackgroundDecorations({ showWatermark }: BackgroundDecorationsProps) {
  return (
    <>
      <div className="eng-geo-bg no-print" aria-hidden="true">
        {/* Top right dashed engineering ring */}
        <svg
          className="eng-float-shape shape-anim-1"
          style={{ top: '6%', right: '5%', width: 150, height: 150, opacity: 0.18 }}
          viewBox="0 0 120 120"
          fill="none"
        >
          <circle cx="60" cy="60" r="52" stroke="#960112" strokeWidth="1.6" strokeDasharray="6 6" />
          <circle cx="60" cy="60" r="36" stroke="#FFA800" strokeWidth="1.3" />
        </svg>

        {/* Left tilted diamond */}
        <svg
          className="eng-float-shape shape-anim-2"
          style={{ top: '24%', left: '4%', width: 96, height: 96, opacity: 0.17 }}
          viewBox="0 0 100 100"
          fill="none"
        >
          <rect x="20" y="20" width="60" height="60" rx="8" stroke="#FFA800" strokeWidth="1.8" />
          <rect x="32" y="32" width="36" height="36" rx="4" stroke="#5E000B" strokeWidth="1.4" />
        </svg>

        {/* Soft maroon glow */}
        <div
          className="eng-float-shape shape-anim-3 rounded-full"
          style={{
            top: '44%',
            right: '-6%',
            width: 340,
            height: 340,
            background: 'radial-gradient(circle, rgba(150,1,18,0.12) 0%, transparent 70%)',
          }}
        />

        {/* Upper left maroon glow */}
        <div
          className="eng-float-shape shape-anim-4 rounded-full"
          style={{
            top: '14%',
            left: '-8%',
            width: 280,
            height: 280,
            background: 'radial-gradient(circle, rgba(94,0,11,0.09) 0%, transparent 70%)',
          }}
        />

        {/* Soft gold glow */}
        <div
          className="eng-float-shape shape-anim-4 rounded-full"
          style={{
            bottom: '8%',
            left: '-5%',
            width: 280,
            height: 280,
            background: 'radial-gradient(circle, rgba(255,168,0,0.12) 0%, transparent 70%)',
          }}
        />

        {/* Lower right double ring */}
        <svg
          className="eng-float-shape shape-anim-5"
          style={{ bottom: '12%', right: '8%', width: 110, height: 110, opacity: 0.16 }}
          viewBox="0 0 100 100"
          fill="none"
        >
          <circle cx="50" cy="50" r="42" stroke="#5E000B" strokeWidth="1.5" strokeDasharray="3 5" />
          <polygon points="50,16 80,72 20,72" stroke="#FFA800" strokeWidth="1.5" fill="none" />
        </svg>

        {/* Bottom left diamond */}
        <svg
          className="eng-float-shape shape-anim-6"
          style={{ top: '72%', left: '12%', width: 84, height: 84, opacity: 0.14 }}
          viewBox="0 0 100 100"
          fill="none"
        >
          <rect x="25" y="25" width="50" height="50" stroke="#960112" strokeWidth="1.5" transform="rotate(45 50 50)" />
        </svg>
      </div>

      {showWatermark && (
        <div className="eng-page-watermark no-print" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2 text-center">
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
              <span className="text-xs font-bold text-[#5E000B]">لجنة كلية الهندسة • تشارك</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
