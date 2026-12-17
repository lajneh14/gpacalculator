import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Send } from 'lucide-react';
import {
  ContactSettings,
  DEFAULT_CONTACT_CATEGORIES,
  submitContactMessage,
} from '../services/dbService';

interface ContactSectionProps {
  settings: ContactSettings;
}

export function ContactSection({ settings }: ContactSectionProps) {
  const categories =
    settings.categories && settings.categories.length > 0
      ? settings.categories
      : DEFAULT_CONTACT_CATEGORIES;

  const [senderName, setSenderName] = useState('');
  const [replyContact, setReplyContact] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldownUntilMs, setCooldownUntilMs] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory(categories[0]);
    }
  }, [categories, category]);

  if (!settings.contactEnabled) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const now = Date.now();
    if (now < cooldownUntilMs) {
      const waitSec = Math.ceil((cooldownUntilMs - now) / 1000);
      setFeedback({
        type: 'err',
        text: `يرجى الانتظار ${waitSec} ثانية قبل إرسال رسالة جديدة.`,
      });
      return;
    }

    setSending(true);
    try {
      await submitContactMessage({
        senderName,
        replyContact,
        category,
        subject,
        message,
        settings,
      });

      setSenderName('');
      setReplyContact('');
      setSubject('');
      setMessage('');
      setCooldownUntilMs(Date.now() + 45_000);
      setFeedback({
        type: 'ok',
        text:
          settings.successMessage.trim() ||
          'تم إرسال رسالتك إلى الإدارة بنجاح، شكراً لتواصلك معنا.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر إرسال الرسالة، يرجى المحاولة لاحقاً.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="eng-card-lg overflow-hidden no-print">
      <div className="eng-section-bar-soft px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#960112] text-[#FFA800]">
            <Mail className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-extrabold text-[#5E000B] truncate">
              {settings.sectionTitle || 'أرسل لنا رسالة عبر البريد'}
            </h2>
            {settings.sectionSubtitle && (
              <p className="text-[11px] sm:text-xs text-[#5C3A3E] truncate">
                {settings.sectionSubtitle}
              </p>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-3.5 sm:p-5 space-y-3">
        {feedback && (
          <div
            className={`rounded-xl p-3 text-xs sm:text-sm font-bold flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-[#EDF8F1] text-[#174E2B] border border-[#174E2B]/25'
                : 'bg-[#FFF0F1] text-[#B40014] border border-[#B40014]/25'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-[#4A0810] mb-1">
              الاسم الكامل
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              placeholder="مثال: أحمد محمد"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="w-full h-[38px] sm:h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-xs sm:text-sm text-[#23080B] focus:outline-none focus:border-[#960112]"
            />
          </div>

          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-[#4A0810] mb-1">
              بريدك أو رقم هاتفك للرد
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              placeholder="البريد الإلكتروني أو الهاتف"
              value={replyContact}
              onChange={(e) => setReplyContact(e.target.value)}
              className="w-full h-[38px] sm:h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-xs sm:text-sm text-[#23080B] focus:outline-none focus:border-[#960112]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-[#4A0810] mb-1">
              نوع الرسالة
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-[38px] sm:h-[42px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-xs sm:text-sm font-semibold text-[#5E000B] focus:outline-none focus:border-[#960112]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-[#4A0810] mb-1">
              عنوان الرسالة
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="موضوع مختصر..."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-[38px] sm:h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-xs sm:text-sm text-[#23080B] focus:outline-none focus:border-[#960112]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] sm:text-xs font-bold text-[#4A0810] mb-1">
            تفاصيل الرسالة
          </label>
          <textarea
            required
            rows={3}
            minLength={5}
            maxLength={2000}
            placeholder={
              settings.messagePlaceholder || 'اكتب رسالتك أو استفسارك هنا ليصلنا مباشرة...'
            }
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-2.5 sm:p-3 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-xs sm:text-sm text-[#23080B] focus:outline-none focus:border-[#960112]"
          />
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={sending}
            className="w-full sm:w-auto min-h-[42px] px-5 py-2 bg-[#960112] hover:bg-[#5E000B] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold eng-btn-radius inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Send className="h-4 w-4" />
            {sending
              ? 'جاري إرسال الرسالة...'
              : settings.submitButtonText || 'إرسال الرسالة للإدارة'}
          </button>
        </div>
      </form>
    </section>
  );
}
