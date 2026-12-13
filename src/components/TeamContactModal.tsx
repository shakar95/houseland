import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, Phone, Users, X, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';
import type { Staff } from '@/types';
import { StaffAvatar } from '@/components/StaffAvatar';

const FALLBACK_TEAM_CONTACTS: { name: string; phoneNumber: string; photoUrl?: string | null }[] = [
  { name: 'حاجی مەهدی', phoneNumber: '07701524612' },
  { name: 'کاروان', phoneNumber: '07701529512' },
  { name: 'هەوراز', phoneNumber: '07701528112' },
  { name: 'ڕاژان', phoneNumber: '07701534612' },
  { name: 'ڕەهێڵ', phoneNumber: '07701536312' },
  { name: 'حاجی بەرزان', phoneNumber: '07701532193' },
];

function toWhatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('964')) return digits;
  if (digits.startsWith('0')) return `964${digits.slice(1)}`;
  return digits;
}

export function TeamContactModal({
  isOpen,
  onClose,
  title,
  headerTitle,
  notice,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  headerTitle?: string;
  notice?: string;
}) {
  const { tr } = useLanguage();
  const resolvedHeaderTitle = headerTitle || tr('تیمی فرۆشتن', 'فريق المبيعات', 'Sales Team');
  const [contacts, setContacts] = useState<{ id?: string; name: string; phoneNumber: string; photoUrl?: string | null }[]>(
    FALLBACK_TEAM_CONTACTS,
  );

  useEffect(() => {
    if (!isOpen) return;
    api
      .get<Staff[]>('/api/staff', { auth: false, cacheMs: 30_000 })
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setContacts(list);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="modal-safe-overlay--bottom" onClick={onClose}>
      <div
        className="modal-safe-card w-full max-w-sm rounded-3xl border border-royal-700 bg-gradient-to-b from-royal-900 to-royal-950 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-royal-800">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-gold-400" />
            <h3 className="font-display text-base font-bold text-white">{resolvedHeaderTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-royal-700 text-royal-400 hover:text-white hover:border-royal-500 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Optional notice banner (e.g. for property deletion) */}
        {notice && (
          <div className="mx-4 mt-3.5 flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Contact rows */}
        <ul className="divide-y divide-royal-800/60 max-h-[60vh] overflow-y-auto mt-1">
          {contacts.map((c) => (
            <li key={c.id ?? c.phoneNumber} className="flex items-center justify-between gap-2.5 px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <StaffAvatar src={c.photoUrl} name={c.name} size="sm" />
                <span className="truncate font-semibold text-sm text-white">{c.name}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`https://wa.me/${toWhatsappNumber(c.phoneNumber)}?text=${encodeURIComponent(title)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 transition"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </a>
                <a
                  href={`tel:${c.phoneNumber}`}
                  className="flex items-center gap-1.5 rounded-xl bg-gold-500/15 border border-gold-500/30 px-2.5 py-2 text-xs font-mono font-bold text-gold-300 hover:bg-gold-500/25 transition dir-ltr"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {c.phoneNumber}
                </a>
              </div>
            </li>
          ))}
        </ul>

        {/* Footer close */}
        <div className="px-5 py-3.5 border-t border-royal-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl border border-royal-700 py-2.5 text-sm font-semibold text-royal-300 hover:text-white transition"
          >
            {tr('داخستن', 'إغلاق', 'Close')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
