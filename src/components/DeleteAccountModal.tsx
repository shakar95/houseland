import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { api, clearAuthTokenCache } from '@/lib/api';
import { signOut } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

export function DeleteAccountModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await api.delete('/api/me');
      clearAuthTokenCache();
      await signOut().catch(() => {});
      await refreshProfile().catch(() => {});
      onClose();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'سڕینەوەی ئەکاونت سەرکەوتوو نەبوو، دووبارە هەوڵبدەرەوە.');
    } finally {
      setDeleting(false);
    }
  };

  return createPortal(
    <div className="modal-safe-overlay" onClick={deleting ? undefined : onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="modal-safe-card w-full max-w-md rounded-3xl border border-red-500/40 bg-gradient-to-b from-royal-900 to-royal-950 p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-royal-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-red-500/40 bg-red-500/15 text-red-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">سڕینەوەی ئەکاونت</h3>
              <p className="mt-0.5 text-xs text-red-300/90">ئەم کردارە ناگەڕێتەوە</p>
            </div>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-royal-700 text-royal-400 hover:text-white transition disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs leading-relaxed text-royal-200">
          <p>
            دڵنیایت دەتەوێت ئەکاونتەکەت بە یەکجاری بسڕیتەوە؟ دوای سڕینەوە ڕاستەوخۆ لە ئەکاونتەکەت دەردەچیت و ناتوانیت جارێکی تر بچیتەوە ژوورەوە.
          </p>
          <p className="rounded-xl border border-royal-800 bg-royal-950/70 p-3 text-royal-300">
            تێبینی: ئەو موڵکانەی پێشتر تۆمارت کردوون و زانیاری کۆنتاکتەکەت لای ئەدمین و تیمی فرۆشتنی Houseland دەمێننەوە. بۆ سڕینەوەی هەر موڵکێک پەیوەندی بە تیمی فرۆشتنەوە بکە.
          </p>
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="flex-1 rounded-xl border border-royal-700 bg-royal-900 py-2.5 text-xs font-semibold text-royal-200 hover:text-white transition disabled:opacity-50"
          >
            پاشگەزبوونەوە
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-500 transition active:scale-95 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{deleting ? 'دەسڕدرێتەوە...' : 'بەڵێ، ئەکاونتەکەم بسڕەوە'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
