import { BRAND_LOGOS, CalculatorSiteConfig } from '../data/defaultConfig';
import { UniversityProfile } from '../data/universities';
import { GpaCalculationResult } from '../engine/gpaCalculator';
import { formatDateArabic, formatGpaArabic, toArabicDigits } from './arabicNumbers';

async function assetToDataUri(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

export async function downloadOfflinePrintableHtml(
  config: CalculatorSiteConfig,
  university: UniversityProfile,
  result: GpaCalculationResult
): Promise<void> {
  const [engLogoData, tasharakLogoData] = await Promise.all([
    assetToDataUri(BRAND_LOGOS.engineering),
    assetToDataUri(BRAND_LOGOS.tasharak),
  ]);

  const primaryGpa =
    result.mode === 'semester_only'
      ? formatGpaArabic(result.semesterGpa, university.scaleType)
      : result.mode === 'target_planner'
      ? formatGpaArabic(result.targetRequiredSemesterGpa ?? 0, university.scaleType)
      : formatGpaArabic(result.cumulativeGpa, university.scaleType);

  const semesterGpaStr = formatGpaArabic(result.semesterGpa, university.scaleType);
  const cumulativeGpaStr = formatGpaArabic(result.cumulativeGpa, university.scaleType);
  const generatedAt = formatDateArabic(new Date());

  const rowsHtml = result.breakdown
    .map(
      (item, idx) => `
      <tr>
        <td>${toArabicDigits(idx + 1)}</td>
        <td>${escapeHtml(item.name)}${item.isRetake ? ' <span class="badge-retake">معادة</span>' : ''}</td>
        <td class="num">${toArabicDigits(item.credits)}</td>
        <td class="num">${escapeHtml(item.gradeLabel)}</td>
        <td class="num">${toArabicDigits(item.weightedPoints.toFixed(2))}</td>
        <td>${escapeHtml(item.note || (item.isPassing ? 'ناجح' : 'دون حد النجاح'))}</td>
      </tr>`
    )
    .join('');

  const htmlDoc = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>شهادة تقدير المعدل | ${escapeHtml(university.name)}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 24px;
    font-family: 'Cairo', 'Tahoma', Arial, sans-serif;
    background: #FFF9EF;
    color: #23080B;
    direction: rtl;
  }
  .sheet {
    max-width: 860px;
    margin: 0 auto;
    background: #FFFFFF;
    border: 2px solid rgba(94, 0, 11, 0.22);
    border-radius: 16px;
    padding: 32px;
    position: relative;
    overflow: hidden;
    box-shadow: 0 6px 24px rgba(94, 0, 11, 0.08);
  }
  .watermark {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    opacity: 0.11;
    transform: rotate(-18deg);
    pointer-events: none;
    gap: 14px;
  }
  .watermark img { height: 96px; width: 96px; object-fit: contain; border-radius: 12px; }
  .watermark span { font-size: 20px; font-weight: 700; color: #5E000B; }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 3px solid #FFA800;
    padding-bottom: 18px;
    margin-bottom: 24px;
    position: relative;
    z-index: 1;
  }
  .logos { display: flex; align-items: center; gap: 14px; }
  .logos img.eng-logo { height: 58px; width: 58px; object-fit: contain; border-radius: 10px; background: #fff; padding: 4px; border: 1px solid rgba(94,0,11,0.12); }
  .logos img.tasharak-logo { height: 58px; width: 58px; object-fit: contain; border-radius: 10px; background: #fff; padding: 4px; border: 1px solid rgba(94,0,11,0.12); }
  .title h1 { margin: 0 0 4px; color: #5E000B; font-size: 22px; }
  .title p { margin: 0; color: #5C3A3E; font-size: 13px; }
  .hero-score {
    background: linear-gradient(135deg, #5E000B, #960112);
    color: #FFFFFF;
    border-radius: 14px;
    padding: 22px 26px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 22px;
    border-bottom: 4px solid #FFA800;
    position: relative;
    z-index: 1;
  }
  .hero-score .val { font-size: 40px; font-weight: 800; font-variant-numeric: tabular-nums; color: #FFA800; }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-bottom: 22px;
    position: relative;
    z-index: 1;
  }
  .kpi {
    background: #FDF5E6;
    border: 1px solid rgba(94, 0, 11, 0.14);
    border-radius: 10px;
    padding: 12px 14px;
  }
  .kpi label { display: block; font-size: 12px; color: #5C3A3E; margin-bottom: 4px; }
  .kpi strong { font-size: 18px; color: #5E000B; font-variant-numeric: tabular-nums; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 20px;
    position: relative;
    z-index: 1;
  }
  th, td {
    border: 1px solid rgba(94, 0, 11, 0.14);
    padding: 9px 10px;
    text-align: right;
    font-size: 13px;
  }
  th { background: #5E000B; color: #FFFFFF; }
  .num { font-variant-numeric: tabular-nums; font-weight: 700; }
  .badge-retake {
    background: #FFF1D6;
    color: #5E000B;
    font-size: 11px;
    padding: 2px 6px;
    border-radius: 6px;
    margin-right: 4px;
  }
  .actions { text-align: center; margin-bottom: 18px; }
  .btn-print {
    background: #960112;
    color: #fff;
    border: none;
    padding: 10px 24px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    font-family: inherit;
  }
  .footer {
    border-top: 1px solid rgba(94, 0, 11, 0.14);
    padding-top: 14px;
    font-size: 12px;
    color: #5C3A3E;
    display: flex;
    justify-content: space-between;
    position: relative;
    z-index: 1;
  }
  @media print {
    body { background: #fff; padding: 0; }
    .actions { display: none; }
    .sheet { box-shadow: none; }
  }
</style>
</head>
<body>
  <div class="actions">
    <button class="btn-print" onclick="window.print()">طباعة الشهادة الآن</button>
  </div>
  <div class="sheet">
    <div class="watermark">
      <div style="display:flex;gap:24px;align-items:center;">
        <img src="${engLogoData}" alt="لجنة كلية الهندسة" style="background:#fff;padding:4px;" />
        <img src="${tasharakLogoData}" alt="تشارك" style="background:#fff;padding:4px;" />
      </div>
      <span>لجنة كلية الهندسة • التجمع الشبابي تشارك</span>
    </div>
    <div class="header">
      <div class="title">
        <h1>شهادة تقدير المعدل الأكاديمي</h1>
        <p>${escapeHtml(config.siteName)} • ${escapeHtml(university.name)}</p>
      </div>
      <div class="logos">
        <img class="eng-logo" src="${engLogoData}" alt="لجنة كلية الهندسة" />
        <img class="tasharak-logo" src="${tasharakLogoData}" alt="التجمع الشبابي تشارك" />
      </div>
    </div>
    <div class="hero-score">
      <div>
        <div style="font-size:13px;opacity:0.9;">${result.mode === 'semester_only' ? 'المعدل الفصلي المحسوب' : result.mode === 'target_planner' ? 'المعدل الفصلي المطلوب لتحقيق الهدف' : 'المعدل التراكمي الجديد'}</div>
        <div style="font-size:18px;font-weight:700;margin-top:4px;">التقدير العام: ${escapeHtml(result.standingLabel)}</div>
      </div>
      <div class="val">${primaryGpa}</div>
    </div>
    <div class="grid">
      <div class="kpi"><label>المعدل الفصلي</label><strong>${semesterGpaStr}</strong></div>
      <div class="kpi"><label>المعدل التراكمي</label><strong>${cumulativeGpaStr}</strong></div>
      <div class="kpi"><label>الساعات (فصلي / تراكمي)</label><strong>${toArabicDigits(result.semesterCredits)} / ${toArabicDigits(result.totalCumulativeCredits)}</strong></div>
    </div>
    ${
      result.breakdown.length > 0
        ? `<table>
      <thead>
        <tr>
          <th>#</th>
          <th>المساق</th>
          <th>الساعات</th>
          <th>التقدير</th>
          <th>النقاط</th>
          <th>ملاحظات</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>`
        : ''
    }
    <div class="footer">
      <span>تاريخ الإصدار: ${escapeHtml(generatedAt)}</span>
      <span>${escapeHtml(config.disclaimerTitle)}</span>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gpa-certificate-${university.id}-${Date.now()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
