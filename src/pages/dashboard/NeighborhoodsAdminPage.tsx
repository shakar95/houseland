import { useEffect, useState, useMemo } from 'react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';
import type { Neighborhood } from '@/types';
import { Edit3, Trash2, GitMerge, Search, X } from 'lucide-react';
import { isSimilarName } from '@/lib/similarity';
import { CITIES, DEFAULT_CITY_ID, getCityLabel } from '@/lib/cities';
import { LocationPicker } from '@/components/maps/LocationPicker';

export function EditNeighborhoodModal({
  editItem,
  isCreate = false,
  onClose,
  onSave,
}: {
  editItem: Neighborhood;
  isCreate?: boolean;
  onClose: () => void;
  onSave: (form: any) => void;
}) {
  const { tr, lang } = useLanguage();
  const [editForm, setEditForm] = useState({
    name: editItem.name,
    city: editItem.city || DEFAULT_CITY_ID,
    nameEn: editItem.nameEn || '',
    nameKu: editItem.nameKu || '',
    nameAr: editItem.nameAr || '',
    latitude: editItem.latitude,
    longitude: editItem.longitude,
    aliases: editItem.aliases?.join(', ') || ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(editForm);
  };

  const previewLocalized = (
    lang === 'en'
      ? editForm.nameEn || editForm.name
      : lang === 'ar'
        ? editForm.nameAr || editForm.name
        : editForm.nameKu || editForm.name
  ).trim();

  return (
    <div className="modal-safe-overlay">
      <form onSubmit={handleSubmit} className="modal-safe-card w-full max-w-md rounded-2xl border border-royal-700 bg-royal-950 p-6 shadow-2xl">
        <h2 className="mb-4 text-xl font-bold text-gold-400">
          {isCreate
            ? tr('زیادکردنی گەڕەک', 'إضافة حي', 'Add Neighborhood')
            : tr('دەستکاریکردنی گەڕەک', 'تعديل الحي', 'Edit Neighborhood')}
        </h2>
        
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-royal-300">{tr('شار', 'المدينة', 'City')}</label>
            <select
              required
              className="w-full rounded-lg border border-royal-700 bg-royal-900/50 p-2 text-white focus:border-gold-500 focus:outline-none"
              value={editForm.city}
              onChange={e => setEditForm({ ...editForm, city: e.target.value })}
            >
              {CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {getCityLabel(c.id, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-royal-300">{tr('ناو (کلیلی سەرەکی)', 'الاسم (المفتاح الرئيسي)', 'Name (canonical key)')}</label>
            <input
              type="text"
              required
              className="w-full rounded-lg border border-royal-700 bg-royal-900/50 p-2 text-white focus:border-gold-500 focus:outline-none"
              value={editForm.name}
              onChange={e => setEditForm({ ...editForm, name: e.target.value })}
            />
            <p className="mt-1 text-xs text-royal-500">
              {tr(
                'دەبێت تایبەت بێت. بۆ ئازادیی کەلار بنووسە: Azadi Kalar — ناوە کورتەکە لە خوارەوە. گۆڕینی ئەم ناوە هەموو موڵکە پەیوەستەکان نوێ دەکاتەوە.',
                'يجب أن يكون فريداً. مثلاً لحي آزادي كلار اكتب Azadi Kalar والاسم المختصر أدناه. تغييره يحدّث جميع العقارات المرتبطة.',
                'Must be unique (e.g. Azadi Kalar for Kalar Azadi). Changing this updates all linked properties.',
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-royal-300">{tr('ئینگلیزی', 'الإنجليزية', 'English')}</label>
              <input
                type="text"
                className="w-full rounded-lg border border-royal-700 bg-royal-900/50 p-2 text-white text-sm focus:border-gold-500 focus:outline-none"
                value={editForm.nameEn}
                onChange={e => setEditForm({ ...editForm, nameEn: e.target.value })}
                placeholder="Azadi"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-royal-300">{tr('کوردی', 'الكردية', 'Kurdish')}</label>
              <input
                type="text"
                className="w-full rounded-lg border border-royal-700 bg-royal-900/50 p-2 text-white text-sm focus:border-gold-500 focus:outline-none"
                value={editForm.nameKu}
                onChange={e => setEditForm({ ...editForm, nameKu: e.target.value })}
                placeholder="ئازادی"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-royal-300">{tr('عەرەبی', 'العربية', 'Arabic')}</label>
              <input
                type="text"
                className="w-full rounded-lg border border-royal-700 bg-royal-900/50 p-2 text-white text-sm focus:border-gold-500 focus:outline-none"
                value={editForm.nameAr}
                onChange={e => setEditForm({ ...editForm, nameAr: e.target.value })}
              />
            </div>
          </div>

          <p className="rounded-lg border border-gold-500/20 bg-gold-500/5 px-3 py-2 text-xs text-gold-300">
            {tr('پیشاندان:', 'المعاينة:', 'Preview:')} <span className="font-semibold text-gold-200">{previewLocalized}</span>
          </p>

          <div>
            <label className="mb-1 block text-sm font-medium text-royal-300">{tr('ناوە جێگرەوەکان (بە کۆما جیاکراوە)', 'الأسماء البديلة (مفصولة بفاصلة)', 'Aliases (comma separated)')}</label>
            <input
              type="text"
              className="w-full rounded-lg border border-royal-700 bg-royal-900/50 p-2 text-white focus:border-gold-500 focus:outline-none"
              value={editForm.aliases}
              onChange={e => setEditForm({ ...editForm, aliases: e.target.value })}
              placeholder={tr('بۆ نموونە: Peshawa, Peshawa City', 'مثال: Peshawa, Peshawa City', 'e.g. Peshawa, Peshawa City')}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-royal-300">{tr('شوێن لەسەر نەخشە', 'الموقع على الخريطة', 'Location')}</label>
            <LocationPicker
              latitude={editForm.latitude}
              longitude={editForm.longitude}
              onChange={(lat, lng) => setEditForm({ ...editForm, latitude: lat, longitude: lng })}
            />
            <div className="mt-2 flex gap-4 text-xs text-royal-400 dir-ltr">
              <span>{tr('پانی:', 'خط العرض:', 'Lat:')} {editForm.latitude.toFixed(6)}</span>
              <span>{tr('درێژی:', 'خط الطول:', 'Lng:')} {editForm.longitude.toFixed(6)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-royal-300 hover:text-white"
          >
            {tr('پاشگەزبوونەوە', 'إلغاء', 'Cancel')}
          </button>
          <button type="submit" className="rounded-lg bg-gold-500 px-4 py-2 text-sm font-semibold text-royal-950 hover:bg-gold-400">
            {isCreate
              ? tr('دروستکردن', 'إنشاء', 'Create')
              : tr('پاشەکەوتکردن', 'حفظ التغييرات', 'Save Changes')}
          </button>
        </div>
      </form>
    </div>
  );
}

export function NeighborhoodsAdminPage() {
  const { tr, lang, t, formatNum } = useLanguage();
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit Modal State
  const [editItem, setEditItem] = useState<Neighborhood | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Merge Scanner State
  const [similarGroups, setSimilarGroups] = useState<Neighborhood[][]>([]);
  const [showScanner, setShowScanner] = useState(false);

  // Merge Action State
  const [mergeGroup, setMergeGroup] = useState<Neighborhood[] | null>(null);
  const [primaryMergeId, setPrimaryMergeId] = useState<string>('');
  const [mergeNewName, setMergeNewName] = useState<string>('');
  const [mergeNewNameEn, setMergeNewNameEn] = useState<string>('');
  const [mergeNewNameKu, setMergeNewNameKu] = useState<string>('');
  const [mergeNewNameAr, setMergeNewNameAr] = useState<string>('');

  const [search, setSearch] = useState('');

  const [scanning, setScanning] = useState(false);

  const CACHE_KEY = 'admin_neighborhoods_cache';
  const SCAN_CACHE_KEY = 'admin_neighborhood_scans_cache';

  const load = async (forceRefresh = false) => {
    setLoading(true);
    try {
      if (!forceRefresh) {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          setNeighborhoods(JSON.parse(cached));
          setLoading(false);
          return;
        }
      }
      const data = await api.get<Neighborhood[]>('/api/admin/neighborhoods');
      setNeighborhoods(data);
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
      // Clear scan cache if we are forcefully fetching new data
      if (forceRefresh) {
        localStorage.removeItem(SCAN_CACHE_KEY);
        setSimilarGroups([]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredNeighborhoods = useMemo(() => {
    if (!search.trim()) return neighborhoods;
    const q = search.toLowerCase();
    return neighborhoods.filter(n => 
      n.name.toLowerCase().includes(q) ||
      (n.city || '').toLowerCase().includes(q) ||
      (n.nameKu || '').toLowerCase().includes(q) ||
      (n.nameEn || '').toLowerCase().includes(q) ||
      (n.nameAr || '').toLowerCase().includes(q) ||
      getCityLabel(n.city || DEFAULT_CITY_ID, 'ku').includes(search.trim()) ||
      getCityLabel(n.city || DEFAULT_CITY_ID, 'ar').includes(search.trim()) ||
      getCityLabel(n.city || DEFAULT_CITY_ID, 'en').toLowerCase().includes(q) ||
      n.aliases?.some(a => a.toLowerCase().includes(q))
    );
  }, [neighborhoods, search]);

  const scanForDuplicates = (forceRefresh = false) => {
    setShowScanner(true);
    if (!forceRefresh) {
      const cached = localStorage.getItem(SCAN_CACHE_KEY);
      if (cached) {
        setSimilarGroups(JSON.parse(cached));
        return;
      }
    }

    setScanning(true);
    // Use setTimeout to allow UI to render the scanning state before locking the thread
    setTimeout(() => {
      const groups: Neighborhood[][] = [];
      const used = new Set<string>();

      for (let i = 0; i < neighborhoods.length; i++) {
        const n1 = neighborhoods[i];
        if (used.has(n1.id)) continue;

        const group = [n1];
        for (let j = i + 1; j < neighborhoods.length; j++) {
          const n2 = neighborhoods[j];
          if (used.has(n2.id)) continue;

          if (isSimilarName(n1.name, n2.name)) {
            group.push(n2);
            used.add(n2.id);
          }
        }
        if (group.length > 1) {
          groups.push(group);
        }
        used.add(n1.id);
      }
      
      setSimilarGroups(groups);
      localStorage.setItem(SCAN_CACHE_KEY, JSON.stringify(groups));
      setScanning(false);
    }, 50);
  };

  const handleSaveEdit = async (id: string, form: any) => {
    const aliases = form.aliases.split(',').map((s: string) => s.trim()).filter(Boolean);
    const payload = {
      name: form.name,
      city: form.city || DEFAULT_CITY_ID,
      nameEn: form.nameEn || null,
      nameKu: form.nameKu || null,
      nameAr: form.nameAr || null,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      aliases,
    };
    
    try {
      if (isCreating || id === '__new__') {
        await api.post('/api/admin/neighborhoods', payload);
      } else {
        await api.put(`/api/admin/neighborhoods/${id}`, payload);
      }
      setEditItem(null);
      setIsCreating(false);
      load(true);
    } catch (error: any) {
      alert(error?.response?.data?.error || error?.message || tr('پاشەکەوتکردنی گەڕەک سەرکەوتوو نەبوو', 'فشل حفظ الحي', 'Failed to save neighborhood'));
    }
  };

  const openCreate = () => {
    setIsCreating(true);
    setEditItem({
      id: '__new__',
      name: '',
      city: DEFAULT_CITY_ID,
      nameEn: '',
      nameKu: '',
      nameAr: '',
      latitude: 35.556,
      longitude: 45.432,
      aliases: [],
      createdAt: new Date().toISOString(),
    });
  };

  const deleteNeighborhood = async (id: string, name: string) => {
    if (!confirm(tr(
      `دڵنیایت لە سڕینەوەی "${name}"؟ ڕەنگە فلتەرکردنی موڵکە پەیوەستەکان تێکبچێت.`,
      `هل أنت متأكد من حذف "${name}"؟ قد يتأثر تصفية العقارات المرتبطة به.`,
      `Are you sure you want to delete ${name}? Properties attached to it might break filtering.`,
    ))) return;
    try {
      await api.delete(`/api/admin/neighborhoods/${id}`);
      load(true);
    } catch (error) {
      alert(tr('سڕینەوە سەرکەوتوو نەبوو', 'فشل الحذف', 'Failed to delete'));
    }
  };

  const executeMerge = async () => {
    if (!mergeGroup || !primaryMergeId) return;
    const duplicateIds = mergeGroup.filter(n => n.id !== primaryMergeId).map(n => n.id);
    
    if (duplicateIds.length === 0) return;

    const finalName = mergeNewName.trim() || mergeGroup.find(n => n.id === primaryMergeId)?.name || '';
    const isRenaming = finalName !== (mergeGroup.find(n => n.id === primaryMergeId)?.name || '');

    if (isRenaming) {
      if (!mergeNewNameEn.trim() || !mergeNewNameKu.trim() || !mergeNewNameAr.trim()) {
        alert(tr(
          'تکایە ناوە نوێیەکە بە هەر سێ زمانەکە بنووسە (ئینگلیزی، کوردی، عەرەبی) چونکە ناوەکە دەگۆڕیت.',
          'يرجى إدخال الاسم الجديد باللغات الثلاث (الإنجليزية والكردية والعربية) لأنك تقوم بإعادة التسمية.',
          'Please provide the new name in all three languages (English, Kurdish, Arabic) since you are renaming it.',
        ));
        return;
      }
    }

    if (!confirm(tr(
      `دڵنیایت لە تێکەڵکردنی ${duplicateIds.length} گەڕەک بۆ ناو "${finalName}"؟`,
      `هل أنت متأكد من دمج ${duplicateIds.length} حي/أحياء في "${finalName}"؟`,
      `Are you sure you want to merge ${duplicateIds.length} neighborhood(s) into "${finalName}"?`,
    ))) return;

    try {
      await api.post('/api/admin/neighborhoods/merge', {
        primaryId: primaryMergeId,
        duplicateIds,
        newName: mergeNewName.trim() || undefined,
        nameEn: isRenaming ? mergeNewNameEn.trim() : undefined,
        nameKu: isRenaming ? mergeNewNameKu.trim() : undefined,
        nameAr: isRenaming ? mergeNewNameAr.trim() : undefined,
      });
      setMergeGroup(null);
      setMergeNewName('');
      setMergeNewNameEn('');
      setMergeNewNameKu('');
      setMergeNewNameAr('');
      setShowScanner(false);
      load(true);
    } catch (error) {
      alert(tr('تێکەڵکردنی گەڕەکەکان سەرکەوتوو نەبوو', 'فشل دمج الأحياء', 'Failed to merge neighborhoods'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h1 className="font-display text-3xl text-gold-400">{tr('گەڕەکەکان', 'الأحياء', 'Neighborhoods')}</h1>
          <button 
            onClick={() => load(true)} 
            className="text-sm text-royal-400 hover:text-gold-400 transition"
            disabled={loading}
          >
            {loading ? tr('نوێکردنەوە...', 'جاري التحديث...', 'Refreshing...') : tr('نوێکردنەوەی داتا', 'تحديث البيانات', 'Refresh Data')}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg border border-gold-500/40 bg-gold-500/10 px-3 py-2 text-sm font-semibold text-gold-300 hover:bg-gold-500/20"
          >
            + {tr('زیادکردنی گەڕەک', 'إضافة حي', 'Add Neighborhood')}
          </button>
          <button onClick={() => scanForDuplicates(false)} disabled={scanning} className="btn-gold flex items-center gap-2">
            <GitMerge className="h-4 w-4" />
            {scanning ? tr('پشکنین...', 'جاري الفحص...', 'Scanning...') : tr('پشکنینی دووبارەبووەکان', 'فحص التكرارات', 'Scan Duplicates')}
          </button>
        </div>
      </div>

      {showScanner && (
        <div className="rounded-xl border border-gold-500/30 bg-gold-500/10 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <h2 className="text-xl font-bold text-gold-300">{tr('ئەنجامی پشکنینی دووبارەبووەکان', 'نتائج فحص التكرارات', 'Duplicate Scanner Results')}</h2>
              <button 
                onClick={() => scanForDuplicates(true)} 
                className="text-xs text-royal-300 hover:text-white"
                disabled={scanning}
              >
                {scanning ? tr('پشکنین...', 'جاري الفحص...', 'Scanning...') : tr('دووبارە پشکنینەوە', 'إعادة الفحص', 'Force Rescan')}
              </button>
            </div>
            <button onClick={() => setShowScanner(false)} className="text-royal-300 hover:text-white">{tr('داخستن', 'إغلاق', 'Close')}</button>
          </div>
          
          {scanning ? (
            <p className="text-royal-300 animate-pulse">{tr('گەڕان بەدوای هاوشێوەکاندا... ڕەنگە چەند چرکەیەک بخایەنێت.', 'جاري تشغيل خوارزمية التشابه... قد يستغرق بضع ثوانٍ.', 'Running similarity algorithm... This may take a few seconds.')}</p>
          ) : similarGroups.length === 0 ? (
            <p className="text-royal-300">{tr('هیچ گەڕەکێکی هاوشێوە نەدۆزرایەوە.', 'لم يتم العثور على أحياء متشابهة.', 'No similar neighborhoods found.')}</p>
          ) : (
            <div className="space-y-4">
              {similarGroups.map((group, idx) => (
                <div key={idx} className="rounded-lg bg-royal-900/50 p-4 border border-royal-700">
                  <h3 className="mb-2 font-semibold text-royal-200">{tr(`کۆمەڵەی هاوشێوەی ${idx + 1}`, `مجموعة التشابه ${idx + 1}`, `Potential Match Group ${idx + 1}`)}</h3>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {group.map(n => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setSimilarGroups(prev => {
                            const next = [...prev];
                            next[idx] = next[idx].filter(x => x.id !== n.id);
                            return next;
                          });
                        }}
                        className="group flex items-center gap-1.5 rounded-md bg-royal-800 pl-2 pr-1.5 py-1 text-sm text-gold-300 hover:bg-red-500/20 hover:text-red-400 transition"
                        title={tr('کلیک بکە بۆ لابردن لە کۆمەڵە', 'انقر للإزالة من المجموعة', 'Click to remove from group')}
                      >
                        {n.name} ({formatNum(n.propertyCount || 0)} {tr('موڵک', 'عقار', 'props')})
                        <X className="h-3.5 w-3.5 opacity-50 group-hover:opacity-100" />
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setMergeGroup(group);
                      // Auto-select the one with most properties as primary
                      const best = [...group].sort((a, b) => (b.propertyCount || 0) - (a.propertyCount || 0))[0];
                      setPrimaryMergeId(best.id);
                      setMergeNewName(best.name);
                      setMergeNewNameEn(best.nameEn || '');
                      setMergeNewNameKu(best.nameKu || '');
                      setMergeNewNameAr(best.nameAr || '');
                    }}
                    className="rounded bg-royal-700 px-3 py-1 text-sm text-white hover:bg-royal-600 transition disabled:opacity-50"
                    disabled={group.length < 2}
                  >
                    {tr('پێداچوونەوە و تێکەڵکردن', 'مراجعة ودمج', 'Review & Merge')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-3 rounded-lg border border-royal-700 bg-royal-900/50 px-4 py-2 w-full max-w-md">
        <Search className="h-5 w-5 text-royal-500" />
        <input
          type="text"
          placeholder={tr('گەڕان لە گەڕەک یان ناوە جێگرەوەکان...', 'البحث في الأحياء أو الأسماء البديلة...', 'Search neighborhoods or aliases...')}
          className="w-full bg-transparent text-sm text-white focus:outline-none"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="overflow-x-auto w-full max-w-full rounded-xl border border-royal-800 bg-royal-900/30">
        <table className="w-full text-start text-sm min-w-[600px]">
          <thead className="border-b border-royal-800 text-royal-400">
            <tr>
              <th className="px-4 py-3 text-start">{tr('ناو', 'الاسم', 'Name')}</th>
              <th className="px-4 py-3 text-start">{tr('شار', 'المدينة', 'City')}</th>
              <th className="px-4 py-3 text-start">{tr('موڵکەکان', 'العقارات', 'Properties')}</th>
              <th className="px-4 py-3 text-start">{tr('ناوە جێگرەوەکان', 'الأسماء البديلة', 'Aliases')}</th>
              <th className="px-4 py-3 text-start">{tr('پۆتانەکان', 'الإحداثيات', 'Coordinates')}</th>
              <th className="px-4 py-3 text-end">{tr('کردارەکان', 'الإجراءات', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-royal-800/50">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-royal-500">{t.common.loading}</td>
              </tr>
            ) : filteredNeighborhoods.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-royal-500">{tr('هیچ گەڕەکێک نەدۆزرایەوە.', 'لم يتم العثور على أحياء.', 'No neighborhoods found.')}</td>
              </tr>
            ) : (
              filteredNeighborhoods.map((n) => (
                <tr key={n.id} className="transition hover:bg-royal-800/20">
                  <td className="px-4 py-3 font-medium text-gold-200">
                    <div>
                      {lang === 'en'
                        ? n.nameEn || n.name
                        : lang === 'ar'
                          ? n.nameAr || n.name
                          : n.nameKu || n.name}
                    </div>
                    <div className="text-xs text-royal-500">{n.name}</div>
                  </td>
                  <td className="px-4 py-3 text-royal-200">
                    {getCityLabel(n.city || DEFAULT_CITY_ID, lang)}
                  </td>
                  <td className="px-4 py-3">{formatNum(n.propertyCount || 0)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {n.aliases && n.aliases.length > 0 ? n.aliases.map(a => (
                        <span key={a} className="rounded bg-royal-800 px-1.5 py-0.5 text-xs text-royal-300">{a}</span>
                      )) : <span className="text-royal-600">-</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-royal-400 dir-ltr">
                    {n.latitude.toFixed(4)}, {n.longitude.toFixed(4)}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setEditItem(n)}
                        className="rounded p-1.5 text-royal-300 hover:bg-royal-800 hover:text-gold-300 transition"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteNeighborhood(n.id, n.name)}
                        className="rounded p-1.5 text-royal-300 hover:bg-red-500/20 hover:text-red-400 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {editItem && (
        <EditNeighborhoodModal 
          editItem={editItem}
          isCreate={isCreating}
          onClose={() => {
            setEditItem(null);
            setIsCreating(false);
          }} 
          onSave={(form) => handleSaveEdit(editItem.id, form)} 
        />
      )}

      {mergeGroup && (
        <div className="modal-safe-overlay">
          <div className="modal-safe-card w-full max-w-lg rounded-2xl border border-gold-500/50 bg-royal-950 p-6 shadow-2xl">
            <h2 className="mb-1 text-xl font-bold text-gold-400">{tr('تێکەڵکردنی گەڕەکەکان', 'دمج الأحياء', 'Merge Neighborhoods')}</h2>
            <p className="mb-4 text-sm text-royal-300">
              {tr(
                'گەڕەکی سەرەکی هەڵبژێرە. دووبارەبووەکان دەسڕدرێنەوە، موڵکەکانیان دەگوازرێتەوە بۆ سەرەکی، و ناوەکانیشیان وەک ناوی جێگرەوە پاشەکەوت دەکرێن.',
                'اختر الحي الرئيسي. سيتم حذف المكررات ونقل عقاراتها إلى الرئيسي وحفظ أسمائها كأسماء بديلة.',
                'Select the primary neighborhood. Duplicates will be deleted, their properties moved to primary, and their names saved as aliases.',
              )}
            </p>

            {/* Neighborhood radio list */}
            <div className="space-y-3 mb-5 max-h-60 overflow-y-auto pr-2">
              {mergeGroup.map(n => (
                <label
                  key={n.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition ${
                    primaryMergeId === n.id ? 'border-gold-500 bg-gold-500/10' : 'border-royal-700 bg-royal-900/30'
                  }`}
                  onClick={() => {
                    setPrimaryMergeId(n.id);
                    setMergeNewName(n.name);
                  }}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="primaryMerge"
                      checked={primaryMergeId === n.id}
                      onChange={() => {
                        setPrimaryMergeId(n.id);
                        setMergeNewName(n.name);
                        setMergeNewNameEn(n.nameEn || '');
                        setMergeNewNameKu(n.nameKu || '');
                        setMergeNewNameAr(n.nameAr || '');
                      }}
                      className="text-gold-500 focus:ring-gold-500"
                    />
                    <div>
                      <div className="font-semibold text-white">{n.name}</div>
                      <div className="text-xs text-royal-400">
                        {tr('موڵکەکان:', 'العقارات:', 'Properties:')} {formatNum(n.propertyCount || 0)} | {tr('جێگرەوەکان:', 'البديلة:', 'Aliases:')} {formatNum(n.aliases?.length || 0)}
                      </div>
                    </div>
                  </div>
                  {primaryMergeId === n.id && <span className="rounded bg-gold-500/20 px-2 py-1 text-xs font-medium text-gold-400">{tr('سەرەکی', 'رئيسي', 'Primary')}</span>}
                </label>
              ))}
            </div>

            {/* Rename after merge */}
            <div className="mb-6">
              <label className="mb-1 block text-sm font-medium text-royal-300">
                {tr('ناوی کۆتایی پاش تێکەڵکردن', 'الاسم النهائي بعد الدمج', 'Final name after merge')}
                <span className="ms-1 text-xs text-royal-500">{tr('(ئارەزوومەندانە — بە دیفۆڵت ناوی ئێستای سەرەکی)', '(اختياري — الاسم الحالي للرئيسي افتراضياً)', "(optional — defaults to primary's current name)")}</span>
              </label>
              <input
                type="text"
                className="w-full rounded-lg border border-royal-700 bg-royal-900/50 px-3 py-2 text-white focus:border-gold-500 focus:outline-none"
                value={mergeNewName}
                onChange={e => setMergeNewName(e.target.value)}
                placeholder="e.g. Raparin"
              />
              {mergeNewName.trim() &&
                mergeNewName.trim() !== mergeGroup.find(n => n.id === primaryMergeId)?.name && (
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-royal-300">{tr('ئینگلیزی (پێویست)', 'الإنجليزية (مطلوب)', 'English (Required)')}</label>
                      <input
                        type="text"
                        className="w-full rounded-lg border border-royal-700 bg-royal-900/50 px-2 py-1.5 text-white text-sm focus:border-gold-500 focus:outline-none"
                        value={mergeNewNameEn}
                        onChange={e => setMergeNewNameEn(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-royal-300">{tr('کوردی (پێویست)', 'الكردية (مطلوب)', 'Kurdish (Required)')}</label>
                      <input
                        type="text"
                        className="w-full rounded-lg border border-royal-700 bg-royal-900/50 px-2 py-1.5 text-white text-sm focus:border-gold-500 focus:outline-none"
                        value={mergeNewNameKu}
                        onChange={e => setMergeNewNameKu(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-royal-300">{tr('عەرەبی (پێویست)', 'العربية (مطلوب)', 'Arabic (Required)')}</label>
                      <input
                        type="text"
                        className="w-full rounded-lg border border-royal-700 bg-royal-900/50 px-2 py-1.5 text-white text-sm focus:border-gold-500 focus:outline-none"
                        value={mergeNewNameAr}
                        onChange={e => setMergeNewNameAr(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              {mergeNewName.trim() &&
                mergeNewName.trim() !== mergeGroup.find(n => n.id === primaryMergeId)?.name && (
                  <p className="mt-2 text-xs text-gold-400/80">
                    {tr(
                      `✎ ناوی سەرەکی دەگۆڕێت بۆ "${mergeNewName.trim()}" پاش تێکەڵکردن.`,
                      `✎ سيتم تغيير اسم الرئيسي إلى "${mergeNewName.trim()}" بعد الدمج.`,
                      `✎ Will rename primary to "${mergeNewName.trim()}" after merge.`,
                    )}
                  </p>
                )}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => { 
                  setMergeGroup(null); 
                  setMergeNewName(''); 
                  setMergeNewNameEn(''); 
                  setMergeNewNameKu(''); 
                  setMergeNewNameAr(''); 
                }}
                className="rounded-lg px-4 py-2 text-sm text-royal-300 hover:text-white"
              >
                {tr('پاشگەزبوونەوە', 'إلغاء', 'Cancel')}
              </button>
              <button
                onClick={executeMerge}
                className="rounded-lg bg-gold-500 px-4 py-2 text-sm font-semibold text-royal-950 hover:bg-gold-400"
              >
                {tr('جێبەجێکردنی تێکەڵکردن', 'تأكيد الدمج', 'Confirm Merge')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
