import { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Phone,
  Users,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Eye,
  EyeOff,
  AtSign,
  Copy,
  CheckCircle2,
  Camera,
  ShieldCheck,
  Loader2,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { api, clearApiCache } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { StaffAvatar } from '@/components/StaffAvatar';
import { uploadStaffAvatar } from '@/lib/uploadPropertyImages';
import type { Staff } from '@/types';

const DEFAULT_POSITION = 'تیمی فرۆشتن';

const POSITION_OPTIONS = [
  { value: 'تیمی فرۆشتن', label: 'تیمی فرۆشتن' },
  { value: 'ئەدمین', label: 'ئەدمین' },
  { value: 'سوپەر ئەدمین', label: 'سوپەر ئەدمین' },
] as const;

const blankForm = {
  name: '',
  username: '',
  password: '',
  phoneNumber: '',
  position: DEFAULT_POSITION,
  photoUrl: '',
  showOnProperties: true,
};

/* ─── Profile Photo Picker (upload or URL or default contact person) ── */
function AvatarPicker({
  name,
  photoUrl,
  onChange,
  disabled,
}: {
  name: string;
  photoUrl: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const url = await uploadStaffAvatar(file);
      onChange(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'ئەپلۆدی وێنە سەرکەوتوو نەبوو');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="relative">
          <StaffAvatar src={photoUrl || null} name={name || 'ئەندام'} size="lg" />
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => inputRef.current?.click()}
            title="هەڵبژاردنی وێنەی پرۆفایل"
            className="absolute -bottom-1 -end-1 flex h-7 w-7 items-center justify-center rounded-full border border-royal-900 bg-gold-500 text-royal-950 shadow-md transition hover:bg-gold-400 disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/35 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/20 disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              {uploading ? 'ئەپلۆدکردن...' : 'هەڵبژاردنی وێنە'}
            </button>
            {photoUrl && (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 rounded-xl border border-royal-700 px-2.5 py-1.5 text-xs font-semibold text-royal-300 transition hover:border-red-500/40 hover:text-red-300"
              >
                <X className="h-3 w-3" />
                لابردن (دیفۆڵت)
              </button>
            )}
          </div>
          <input
            type="url"
            className="input-luxury text-xs py-1.5 dir-ltr"
            placeholder="یان لینکی وێنە (بەتاڵ = کۆنتاکت پێرسن بە دیفۆڵت)"
            value={photoUrl}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled || uploading}
          />
        </div>
      </div>
      {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
    </div>
  );
}

/* ─── Sales Member Card ─────────────────────────────────────────────── */
function SalesMemberCard({
  member,
  index,
  total,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMove,
  onSave,
  onChangePassword,
  onDelete,
}: {
  member: Staff;
  index: number;
  total: number;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onMove: (delta: -1 | 1) => void;
  onSave: (
    id: string,
    data: {
      name: string;
      username: string;
      phoneNumber: string;
      position: string;
      photoUrl: string;
      showOnProperties: boolean;
    },
  ) => Promise<void>;
  onChangePassword: (id: string, password: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [form, setForm] = useState({
    name: member.name,
    username: member.username ?? '',
    phoneNumber: member.phoneNumber,
    position: member.position || DEFAULT_POSITION,
    photoUrl: member.photoUrl ?? '',
    showOnProperties: member.showOnProperties ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setForm({
      name: member.name,
      username: member.username ?? '',
      phoneNumber: member.phoneNumber,
      position: member.position || DEFAULT_POSITION,
      photoUrl: member.photoUrl ?? '',
      showOnProperties: member.showOnProperties ?? true,
    });
  }, [member]);

  const handleSave = async () => {
    setSaving(true);
    setEditError('');
    try {
      await onSave(member.id, form);
      setEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'پاشەکەوتکردن سەرکەوتوو نەبوو');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm({
      name: member.name,
      username: member.username ?? '',
      phoneNumber: member.phoneNumber,
      position: member.position || DEFAULT_POSITION,
      photoUrl: member.photoUrl ?? '',
      showOnProperties: member.showOnProperties ?? true,
    });
    setEditError('');
    setEditing(false);
    setConfirmDel(false);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPwStatus({ type: 'err', msg: 'پاسوۆرد دەبێت لانیکەم ٦ پیت یان ژمارە بێت' });
      return;
    }
    setPwSaving(true);
    setPwStatus(null);
    try {
      await onChangePassword(member.id, newPassword);
      setNewPassword('');
      setPwStatus({ type: 'ok', msg: 'پاسوۆرد بە سەرکەوتوویی گۆڕدرا' });
      setTimeout(() => {
        setPwOpen(false);
        setPwStatus(null);
      }, 1500);
    } catch (err) {
      setPwStatus({
        type: 'err',
        msg: err instanceof Error ? err.message : 'گۆڕینی پاسوۆرد سەرکەوتوو نەبوو',
      });
    } finally {
      setPwSaving(false);
    }
  };

  const copyUsername = () => {
    if (!member.username) return;
    navigator.clipboard?.writeText(member.username).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      draggable={!editing}
      onDragStart={(e) => {
        if (editing) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', member.id);
        onDragStart();
      }}
      onDragOver={(e) => {
        if (editing) return;
        onDragOver(e);
      }}
      onDrop={(e) => {
        if (editing) return;
        onDrop(e);
      }}
      onDragEnd={onDragEnd}
      className={`card-luxury overflow-hidden transition-all duration-200 ${
        isDragging ? 'opacity-45 scale-[0.98] border-gold-400' : ''
      } ${isDragOver ? 'ring-2 ring-gold-400 border-gold-400 shadow-lg shadow-gold-500/20' : ''}`}
    >
      {!editing && (
        <div className="flex items-center justify-between gap-2 border-b border-royal-800/50 bg-royal-950/35 px-4 py-1.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-royal-400 cursor-grab active:cursor-grabbing select-none">
            <GripVertical className="h-4 w-4 text-gold-400/80" />
            <span className="rounded-md bg-royal-900 px-1.5 py-0.5 font-mono text-[10px] text-gold-300 border border-royal-700/70">
              #{index + 1}
            </span>
            <span>ڕاکێشە بۆ گۆڕینی شوێن</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMove(-1)}
              title="بەرەو پێشەوە"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-royal-800 bg-royal-900/70 text-royal-300 hover:border-gold-500/40 hover:text-gold-300 disabled:opacity-30 transition"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={index === total - 1}
              onClick={() => onMove(1)}
              title="بەرەو دواوە"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-royal-800 bg-royal-900/70 text-royal-300 hover:border-gold-500/40 hover:text-gold-300 disabled:opacity-30 transition"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      {/* ── Body ── */}
      <div className="p-4 sm:p-5">
        {editing ? (
          <div className="space-y-3">
            <AvatarPicker
              name={form.name}
              photoUrl={form.photoUrl}
              onChange={(url) => setForm((f) => ({ ...f, photoUrl: url }))}
              disabled={saving}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-royal-300">ناوی تەواو *</label>
                <input
                  className="input-luxury text-sm"
                  placeholder="ناوی تەواو *"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-royal-300">یوسەرنەیم *</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="karwan"
                  required
                  autoCapitalize="none"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-royal-300">ژمارە تەلەفۆن *</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="07701234567"
                  required
                  value={form.phoneNumber}
                  onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-royal-300">پلە و دەسەڵات</label>
                <select
                  className="input-luxury text-sm"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                >
                  {POSITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {!POSITION_OPTIONS.some((o) => o.value === form.position) && (
                    <option value={form.position}>{form.position}</option>
                  )}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2.5 rounded-xl border border-royal-800/80 bg-royal-950/50 px-3 py-2.5 text-xs font-semibold text-royal-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.showOnProperties}
                onChange={(e) => setForm({ ...form, showOnProperties: e.target.checked })}
                className="h-4 w-4 rounded border-royal-700 bg-royal-900 text-gold-500 focus:ring-gold-500 cursor-pointer"
              />
              <span>ژمارەکەی لەسەر موڵکەکان دەربکەوێت بۆ پەیوەندیکردن</span>
            </label>
            {editError && (
              <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">{editError}</p>
            )}
          </div>
        ) : (
          <div className="flex items-start gap-4">
            <StaffAvatar src={member.photoUrl} name={member.name} size="lg" />

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-bold text-white leading-tight">{member.name}</p>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  بڵاوکردنەوەی ڕاستەوخۆ
                </span>
                {member.showOnProperties !== false ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-gold-500/30 bg-gold-500/10 px-2 py-0.5 text-[10px] font-semibold text-gold-300">
                    <Phone className="h-2.5 w-2.5" />
                    لەسەر موڵکەکان دەردەکەوێت
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-royal-700 bg-royal-900/70 px-2 py-0.5 text-[10px] font-semibold text-royal-400">
                    لەسەر موڵکەکان شاراوەیە
                  </span>
                )}
              </div>

              <p className="text-xs font-medium text-gold-400/90 mt-0.5">{member.position}</p>

              {/* Username & Phone */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {member.username && (
                  <button
                    type="button"
                    onClick={copyUsername}
                    title="کۆپیکردنی یوسەرنەیم"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-royal-700/80 bg-royal-900/70 px-2.5 py-1 text-xs font-mono text-royal-200 hover:border-gold-500/40 hover:text-gold-300 transition dir-ltr"
                  >
                    <AtSign className="h-3 w-3 text-gold-400" />
                    <span>{member.username}</span>
                    {copied ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3 text-royal-500" />
                    )}
                  </button>
                )}

                {member.phoneNumber && (
                  <a
                    href={`tel:${member.phoneNumber}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/25 bg-gold-500/10 px-2.5 py-1 text-xs font-mono font-semibold text-gold-300 hover:bg-gold-500/20 transition dir-ltr"
                  >
                    <Phone className="h-3 w-3" />
                    {member.phoneNumber}
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Inline Password Change Box ── */}
        {pwOpen && !editing && (
          <form
            onSubmit={handlePasswordSubmit}
            className="mt-4 rounded-2xl border border-gold-500/30 bg-royal-950/70 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-gold-300">
                <KeyRound className="h-3.5 w-3.5" />
                گۆڕینی پاسوۆردی {member.name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPwOpen(false);
                  setNewPassword('');
                  setPwStatus(null);
                }}
                className="text-royal-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="پاسوۆردی نوێ (لانیکەم ٦ پیت)..."
                  className="input-luxury text-xs py-2 !pe-9 dir-ltr"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-royal-400 hover:text-gold-300"
                >
                  {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={pwSaving}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gold-500 px-3.5 py-2 text-xs font-bold text-royal-950 hover:bg-gold-400 transition disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {pwSaving ? '...' : 'پاشەکەوت'}
              </button>
            </div>

            {pwStatus && (
              <p
                className={`text-xs font-medium ${
                  pwStatus.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {pwStatus.msg}
              </p>
            )}
          </form>
        )}
      </div>

      {/* ── Action row ── */}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-royal-800/60 px-4 py-2.5 bg-royal-950/40">
        {editing ? (
          <>
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1 rounded-xl border border-royal-700 px-3 py-1.5 text-xs font-semibold text-royal-300 hover:text-white transition"
            >
              <X className="h-3.5 w-3.5" />
              داخستن
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded-xl bg-gold-500 px-4 py-1.5 text-xs font-bold text-royal-950 hover:bg-gold-400 transition disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {saving ? 'تۆمارکردن...' : 'پاشەکەوتکردن'}
            </button>
          </>
        ) : confirmDel ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-red-400">دڵنیایت لە لابردنی؟</span>
            <button
              type="button"
              onClick={() => onDelete(member.id)}
              className="rounded-xl bg-red-500/20 border border-red-500/40 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/30 transition"
            >
              بەڵێ، بیسڕەوە
            </button>
            <button
              type="button"
              onClick={() => setConfirmDel(false)}
              className="rounded-xl border border-royal-700 px-3 py-1.5 text-xs font-semibold text-royal-300 hover:text-white transition"
            >
              نەخێر
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirmDel(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-400 hover:text-red-300 hover:border-red-400/40 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              سڕینەوە
            </button>
            <button
              type="button"
              onClick={() => {
                setPwOpen((v) => !v);
                setPwStatus(null);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                pwOpen
                  ? 'border-gold-500/50 bg-gold-500/15 text-gold-300'
                  : 'border-royal-700 bg-royal-900/70 text-royal-200 hover:border-gold-500/40 hover:text-gold-300'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 text-gold-400" />
              گۆڕینی پاسوۆرد
            </button>
            <button
              type="button"
              onClick={() => {
                setPwOpen(false);
                setEditing(true);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-royal-800 border border-royal-700 px-3.5 py-1.5 text-xs font-semibold text-royal-200 hover:text-white hover:border-gold-500/40 transition"
            >
              <Pencil className="h-3.5 w-3.5 text-gold-400" />
              گۆڕین
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Add-New Sales Member Form ─────────────────────────────────────── */
function AddSalesMemberForm({ onAdded }: { onAdded: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/api/staff', {
        name: form.name.trim(),
        username: form.username.trim(),
        password: form.password,
        phoneNumber: form.phoneNumber.trim(),
        position: form.position.trim() || DEFAULT_POSITION,
        photoUrl: form.photoUrl.trim() || null,
        showOnProperties: form.showOnProperties,
      });
      clearApiCache('/api/staff');
      setForm(blankForm);
      setOpen(false);
      await onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'زیادکردن سەرکەوتوو نەبوو');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card-luxury overflow-hidden">
      <button
        type="button"
        onClick={() => {
          setOpen((p) => !p);
          setError('');
        }}
        className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold text-royal-200 hover:text-white hover:bg-royal-800/30 transition-colors"
      >
        <span className="flex items-center gap-2 text-gold-400">
          <Plus className="h-4 w-4" />
          زیادکردنی کەسی نوێ بۆ تیمی فرۆشتن
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-royal-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-royal-400" />
        )}
      </button>

      {open && (
        <form onSubmit={submit} className="space-y-4 border-t border-royal-800/60 p-4 sm:p-5">
          {/* Profile picture picker */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-royal-300">
              وێنەی پرۆفایل (ئارەزوومەندانە — ئەگەر بەتاڵ بێت کۆنتاکت پێرسن دادەنرێت)
            </label>
            <AvatarPicker
              name={form.name || 'ئەندامی نوێ'}
              photoUrl={form.photoUrl}
              onChange={(url) => setForm((f) => ({ ...f, photoUrl: url }))}
              disabled={saving}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-royal-300">ناوی تەواو *</label>
              <input
                className="input-luxury text-sm"
                placeholder="بۆ نموونە: کاروان"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-royal-300">ژمارە تەلەفۆن *</label>
              <input
                className="input-luxury text-sm dir-ltr"
                placeholder="07701234567"
                required
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-royal-300">یوسەرنەیم *</label>
              <input
                className="input-luxury text-sm dir-ltr"
                placeholder="karwan"
                required
                autoCapitalize="none"
                autoCorrect="off"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-royal-300">پاسوۆرد *</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  className="input-luxury text-sm !pe-10 dir-ltr"
                  placeholder="لانیکەم ٦ پیت یان ژمارە"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-royal-400 hover:text-gold-300"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-royal-300">پلە و دەسەڵات</label>
              <select
                className="input-luxury text-sm"
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
              >
                {POSITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2.5 rounded-xl border border-royal-800/80 bg-royal-950/50 px-3.5 py-3 text-xs font-semibold text-royal-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.showOnProperties}
                  onChange={(e) => setForm({ ...form, showOnProperties: e.target.checked })}
                  className="h-4 w-4 rounded border-royal-700 bg-royal-900 text-gold-500 focus:ring-gold-500 cursor-pointer"
                />
                <span>ژمارەکەی لەسەر موڵکەکان دەربکەوێت بۆ پەیوەندیکردن</span>
              </label>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setForm(blankForm);
                setError('');
              }}
              className="rounded-xl border border-royal-700 px-4 py-2 text-xs font-semibold text-royal-300 hover:text-white transition"
            >
              داخستن
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-gold text-xs px-5 py-2 font-bold disabled:opacity-50"
            >
              {saving ? 'تۆمارکردن...' : 'زیادکردن بۆ تیمی فرۆشتن'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ─── Sales Team Dashboard Page ─────────────────────────────────────── */
export function StaffPage() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const persistOrder = async (nextList: Staff[], prevList: Staff[]) => {
    setMembers(nextList);
    setReordering(true);
    try {
      await api.put('/api/admin/sales-team/reorder', {
        orderedIds: nextList.map((m) => m.id),
      });
      clearApiCache('/api/staff');
    } catch {
      setMembers(prevList);
    } finally {
      setReordering(false);
    }
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = members.findIndex((m) => m.id === draggedId);
    const toIdx = members.findIndex((m) => m.id === targetId);
    setDraggedId(null);
    setDragOverId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const next = [...members];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    void persistOrder(next, members);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= members.length) return;
    const next = [...members];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    void persistOrder(next, members);
  };

  const load = async () => {
    try {
      const data = await api.get<Staff[]>('/api/admin/sales-team');
      setMembers(data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'ADMIN') {
      void load();
    } else {
      setLoading(false);
    }
  }, [profile?.role]);

  if (profile?.role !== 'ADMIN') {
    return <p className="text-royal-400">دەسترسی ئەدمین پێویستە.</p>;
  }

  const handleSave = async (
    id: string,
    data: {
      name: string;
      username: string;
      phoneNumber: string;
      position: string;
      photoUrl: string;
      showOnProperties: boolean;
    },
  ) => {
    await api.put(`/api/staff/${id}`, {
      ...data,
      photoUrl: data.photoUrl.trim() || null,
    });
    clearApiCache('/api/staff');
    await load();
  };

  const handleChangePassword = async (id: string, password: string) => {
    await api.put(`/api/staff/${id}/password`, { password });
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/staff/${id}`);
    clearApiCache('/api/staff');
    await load();
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gold-500/30 bg-gold-500/15 text-gold-400">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-gold-400">تیمی فرۆشتن</h1>
            <p className="text-xs text-royal-400 mt-0.5">
              {members.length} ئەندام · دەتوانن ڕاستەوخۆ موڵک بڵاوبکەنەوە بەبێ ئەپروڤی ئەدمین
              {reordering ? ' · پاشەکەوتکردنی ڕیزبەندی...' : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Add new sales member */}
      <AddSalesMemberForm onAdded={load} />

      {/* Sales team cards */}
      {loading ? (
        <div className="card-luxury flex items-center justify-center gap-2 py-14 text-gold-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm font-semibold">چاوەڕوان بە...</span>
        </div>
      ) : members.length === 0 ? (
        <div className="card-luxury flex flex-col items-center gap-3 py-14 text-royal-400">
          <Users className="h-10 w-10 opacity-30" />
          <p className="text-sm">هیچ ئەندامێک لە تیمی فرۆشتن نییە.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {members.map((m, idx) => (
            <SalesMemberCard
              key={m.id}
              member={m}
              index={idx}
              total={members.length}
              isDragging={draggedId === m.id}
              isDragOver={dragOverId === m.id && draggedId !== m.id}
              onDragStart={() => setDraggedId(m.id)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverId !== m.id) setDragOverId(m.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOn(m.id);
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
              }}
              onMove={(delta) => handleMove(idx, delta)}
              onSave={handleSave}
              onChangePassword={handleChangePassword}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
