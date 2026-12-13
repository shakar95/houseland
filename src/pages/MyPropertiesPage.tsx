import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  ExternalLink,
  PlusCircle,
  Phone,
  User,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatPrice } from '@/lib/format';
import { resolveThumbnailUrl } from '@/lib/media';
import { useNeighborhoods, getNeighborhoodLabelByName } from '@/hooks/useNeighborhoods';
import { TeamContactModal } from '@/components/TeamContactModal';
import { CompleteProfileModal } from '@/components/CompleteProfileModal';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import type { Property } from '@/types';

export function MyPropertiesPage() {
  const { profile, loading: authLoading } = useAuth();
  const { lang, enumLabel, t, tr } = useLanguage();
  const { neighborhoods } = useNeighborhoods();
  const deleteNoticeText = tr(
    'بۆ سڕینەوەی موڵکەکەت پێویستە پەیوەندی بە ژمارە تەلەفۆنەکانی تیمی فرۆشتنەوە بکەیت.',
    'لحذف عقارك يجب التواصل مع أرقام هواتف فريق المبيعات.',
    'To delete your property, please contact our sales team.'
  );

  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setLoading(true);
    api
      .get<Property[]>('/api/my-properties')
      .then((res) => setItems(Array.isArray(res) ? res : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [profile]);

  if (authLoading) {
    return <p className="py-20 text-center text-royal-400">{t.common.loading}</p>;
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  const statusBadge = (p: Property) => {
    const hasPendingEdits = Boolean(p.pendingChanges && Object.keys(p.pendingChanges.changes || {}).length > 0);
    if (p.status === 'APPROVED') {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {tr('بڵاوکراوەتەوە', 'منشور', 'Published')}
          </span>
          {hasPendingEdits && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              {tr('گۆڕانکاری لە چاوەڕوانیدایە', 'التعديلات قيد المراجعة', 'Edits pending review')}
            </span>
          )}
        </div>
      );
    }
    if (p.status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          {hasPendingEdits
            ? tr('گۆڕانکاری لە چاوەڕوانیدایە', 'التعديلات قيد المراجعة', 'Edits pending review')
            : tr('لە چاوەڕوانی پەسەندکردندایە', 'قيد انتظار الموافقة', 'Pending approval')}
        </span>
      );
    }
    if (p.status === 'SOLD') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-blue-500/35 bg-blue-500/15 px-2.5 py-1 text-[11px] font-bold text-blue-300">
          {enumLabel('SOLD')}
        </span>
      );
    }
    if (p.status === 'RENTED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-purple-500/35 bg-purple-500/15 px-2.5 py-1 text-[11px] font-bold text-purple-300">
          {enumLabel('RENTED')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-300">
        <XCircle className="h-3.5 w-3.5" />
        {tr('ڕەتکراوەتەوە', 'مرفوض', 'Rejected')}
      </span>
    );
  };

  return (
    <div className="app-page pb-12 space-y-6">
      {/* Profile Summary Card */}
      <div className="rounded-3xl border border-gold-500/30 bg-gradient-to-br from-royal-900/90 to-royal-950 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/15 text-gold-300">
              <User className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold text-white">{profile.fullName}</h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-royal-300">
                {profile.phone && (
                  <span className="inline-flex items-center gap-1 font-mono text-gold-300 dir-ltr">
                    <Phone className="h-3.5 w-3.5" />
                    {profile.phone}
                  </span>
                )}
                <span className="truncate text-royal-400">{profile.email}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditProfileOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-royal-700 bg-royal-900/80 px-3.5 py-2 text-xs font-semibold text-royal-200 hover:border-gold-500/40 hover:text-gold-300 transition"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{tr('دەستکاری ناو و ژمارە', 'تعديل الاسم والرقم', 'Edit Name & Phone')}</span>
            </button>
            <Link to="/submit" className="btn-gold text-xs px-4 py-2">
              <PlusCircle className="h-4 w-4" />
              <span>{t.app.addProperty}</span>
            </Link>
            {profile.role === 'CLIENT' && (
              <button
                type="button"
                onClick={() => setDeleteAccountOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-950/40 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/50 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{tr('سڕینەوەی ئەکاونت', 'حذف الحساب', 'Delete Account')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Section Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-gold-400" />
          <h2 className="font-display text-lg font-bold text-white">
            {tr('موڵکەکانم', 'عقاراتي', 'My Properties')} ({items.length})
          </h2>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-royal-400">{t.common.loading}</div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-royal-800 bg-royal-900/30 py-14 px-6 text-center space-y-3">
          <Building2 className="mx-auto h-10 w-10 text-royal-600" />
          <p className="text-sm font-semibold text-royal-300">
            {tr('هێشتا هیچ موڵکێکت دانەناوە.', 'لم تضف أي عقار بعد.', "You haven't submitted any properties yet.")}
          </p>
          <p className="text-xs text-royal-400">
            {tr(
              'موڵکەکەت بنێرە، دوای پەسەندکردن لەلایەن تیمی Houseland ـەوە بڵاو دەبێتەوە.',
              'أرسل عقارك، وسيتم نشره بعد موافقة فريق Houseland.',
              'Submit your property and it will be published once approved by the Houseland team.'
            )}
          </p>
          <Link to="/submit" className="btn-gold mt-2 inline-flex text-xs">
            <PlusCircle className="h-4 w-4" />
            <span>{tr('زیادکردنی یەکەم موڵک', 'إضافة أول عقار', 'Add Your First Property')}</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((p) => {
            const thumb = resolveThumbnailUrl(p.thumbnailUrl || p.images?.[0], p.videoLink);
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-royal-800/80 bg-royal-900/45 p-4 shadow-lg flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start gap-3.5">
                  <Link
                    to={`/property/${p.code}`}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-royal-700 bg-royal-950"
                  >
                    <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md border border-gold-500/30 bg-gold-500/10 px-2 py-0.5 text-xs font-bold text-gold-400">
                        #{p.code}
                      </span>
                      {statusBadge(p)}
                    </div>
                    <Link
                      to={`/property/${p.code}`}
                      className="block truncate text-sm font-bold text-white hover:text-gold-300 transition"
                    >
                      {p.title || `${enumLabel(p.propertyType)} — ${getNeighborhoodLabelByName(p.neighborhood, neighborhoods, lang)}`}
                    </Link>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-royal-400">
                        {getNeighborhoodLabelByName(p.neighborhood, neighborhoods, lang)} · {enumLabel(p.transactionType)}
                      </span>
                      <span className="font-bold text-gold-300">
                        {formatPrice(p.price, p.currency, lang)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-royal-800/70 pt-3">
                  <Link
                    to={`/property/${p.code}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-royal-700 bg-royal-900 px-3 py-2 text-xs font-semibold text-royal-200 hover:border-gold-500/40 hover:text-white transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{tr('بینین', 'عرض', 'View')}</span>
                  </Link>
                  <Link
                    to={`/property/${p.code}/edit`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/40 bg-gold-500/15 px-3.5 py-2 text-xs font-bold text-gold-300 hover:bg-gold-500/25 transition"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{tr('دەستکاری', 'تعديل', 'Edit')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-950/40 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/50 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{tr('سڕینەوە', 'حذف', 'Delete')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TeamContactModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        headerTitle={tr('سڕینەوەی موڵک — تیمی فرۆشتن', 'حذف العقار — فريق المبيعات', 'Delete Property — Sales Team')}
        notice={deleteNoticeText}
        title={
          deleteTarget
            ? tr(
                `داواکاری سڕینەوەی موڵکی #${deleteTarget.code}`,
                `طلب حذف العقار #${deleteTarget.code}`,
                `Request to delete property #${deleteTarget.code}`
              )
            : ''
        }
      />

      <CompleteProfileModal
        forceOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
      />

      <DeleteAccountModal
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
      />
    </div>
  );
}
