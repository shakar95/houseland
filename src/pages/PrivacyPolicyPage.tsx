import { useEffect, useState } from 'react';
import {
  Database,
  Eye,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';
import { APP_NAME, getPublicSiteOrigin } from '@/lib/brand';
import type { AgencySettings } from '@/types';

interface PolicySection {
  id: string;
  icon: typeof ShieldCheck;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

export function PrivacyPolicyPage() {
  const { lang, tr } = useLanguage();
  const [agency, setAgency] = useState<AgencySettings | null>(null);

  useEffect(() => {
    api
      .get<AgencySettings | null>('/api/agency', { auth: false, cacheMs: 10_000 })
      .then(setAgency)
      .catch(() => {});
  }, []);

  const agencyName = agency?.name?.trim() || `${APP_NAME} Real Estate`;
  const siteUrl = getPublicSiteOrigin() || 'https://houseland.app';
  const contactEmail = agency?.email?.trim() || 'info@houseland.iq';
  const primaryPhone = agency?.phonePrimary?.trim() || '';
  const secondaryPhone = agency?.phoneSecondary?.trim() || '';
  const whatsapp = agency?.whatsapp?.trim() || primaryPhone;
  const address =
    agency?.address?.trim() ||
    tr(
      'سلێمانی، هەرێمی کوردستان، عێراق',
      'السليمانية، إقليم كردستان، العراق',
      'Sulaymaniyah, Kurdistan Region, Iraq',
    );

  const pageTitle = tr(
    'سیاسەتی تایبەتمەندی',
    'سياسة الخصوصية',
    'Privacy Policy',
  );

  useEffect(() => {
    const prev = document.title;
    document.title = `${pageTitle} — ${agencyName}`;
    return () => {
      document.title = prev;
    };
  }, [pageTitle, agencyName]);

  const sections: PolicySection[] =
    lang === 'ar'
      ? [
          {
            id: 'overview',
            icon: ShieldCheck,
            title: '١. نظرة عامة',
            paragraphs: [
              `توضح سياسة الخصوصية هذه كيفية قيام ${agencyName} ("Houseland" أو "نحن") بجمع معلوماتك واستخدامها وحمايتها عند استخدامك لتطبيق الهاتف (حزمة com.houseland.app على iOS وAndroid) أو موقعنا الإلكتروني (${siteUrl}).`,
              'باستخدامك للتطبيق أو الموقع، فإنك توافق على الممارسات الموضحة في هذه السياسة. نلتزم بشفافية كاملة وفق متطلبات Google Play Data Safety وإرشادات مراجعة متجر Apple App Store.',
            ],
          },
          {
            id: 'collect',
            icon: Database,
            title: '٢. المعلومات التي نجمعها',
            bullets: [
              'بيانات الحساب والتواصل: الاسم الكامل، البريد الإلكتروني (من تسجيل الدخول عبر Google أو Apple أو البريد الإلكتروني الخفي أو حساب المبيعات)، ورقم الهاتف عند إكمال الملف الشخصي أو إضافة عقار.',
              'محتوى إعلانات العقارات: الصور، روابط الفيديو، الأوصاف، الأسعار، المساحات، أسماء الأحياء، وإحداثيات الموقع الاختيارية التي تختار إضافتها للعقار.',
              'صلاحيات الجهاز (عند الاستخدام فقط): الكاميرا ومعرض الصور عند رفع صور العقار؛ الموقع الجغرافي أثناء استخدام التطبيق فقط لتحديد موقع العقار على الخريطة عند رغبتك بذلك؛ وحالة اتصال الشبكة.',
              'بيانات الاستخدام والتفضيلات: عدادات المشاهدات الإجمالية ونقرات الاتصال/واتساب على العقارات، وإعدادات اللغة المحفوظة محلياً على جهازك.',
            ],
          },
          {
            id: 'use',
            icon: Eye,
            title: '٣. كيف نستخدم معلوماتك',
            bullets: [
              'عرض وإدارة قوائم العقارات المتاحة للبيع أو الإيجار ومراجعة العقارات المرسلة من المستخدمين قبل النشر.',
              'تمكين التواصل المباشر بين العملاء وفريق مبيعات Houseland عبر الاتصال الهاتفي أو واتساب.',
              'توثيق الحسابات، تأمين الجلسات، ومنع البريد العشوائي أو إساءة الاستخدام.',
              'تحسين سرعة واستقرار التطبيق وتجربة المستخدم عبر الهاتف والويب.',
            ],
          },
          {
            id: 'third-party',
            icon: Users,
            title: '٤. خدمات الطرف الثالث وعدم بيع البيانات',
            paragraphs: [
              'لا تبيع Houseland بياناتك الشخصية لأي طرف ثالث ولا تشاركها مع شبكات إعلانية أو متتبعات عابرة للتطبيقات (No third-party ad tracking / no data selling).',
            ],
            bullets: [
              'تسجيل الدخول عبر Google وApple (للمصادقة فقط بناءً على طلبك).',
              'خوادم المصادقة والتخزين الخاصة بـ Houseland (Supabase المستضاف ذاتياً على supabase.houseland.app) لحفظ الجلسات وصور العقارات بأمان.',
              'خرائط OpenStreetMap لعرض مواقع الأحياء والعقارات.',
              'التطبيقات الخارجية التي تختار فتحها بنفسك عند النقر على روابط الاتصال أو واتساب أو صفحات التواصل الاجتماعي.',
            ],
          },
          {
            id: 'deletion',
            icon: Trash2,
            title: '٥. الاحتفاظ بالبيانات وحذف الحساب',
            paragraphs: [
              'نحتفظ ببيانات حسابك طالما كان حسابك نشطاً أو حسب الحاجة لتقديم خدمات الوساطة العقارية.',
              'يمكنك حذف حسابك في أي وقت مباشرة من داخل التطبيق عبر: القائمة (Menu) ← حذف الحساب (Delete Account) أو صفحة عقاراتي (My Properties) ← حذف الحساب.',
              'عند تأكيد الحذف، يتم حذف بيانات اعتماد تسجيل الدخول وإبطال الجلسات النشطة فوراً. لطلب إزالة أي عقار منشور مسبقاً أو أي بيانات مرتبطة به، يمكنك التواصل معنا مباشرة عبر بيانات الاتصال أدناه وسنقوم بمعالجة طلبك في أقرب وقت.',
            ],
          },
          {
            id: 'security',
            icon: Lock,
            title: '٦. أمان البيانات',
            paragraphs: [
              'يتم تشفير جميع الاتصالات بين التطبيق والخوادم باستخدام بروتوكول HTTPS / TLS، مع تطبيق ضوابط وصول صارمة وتوثيق آمن لحماية بيانات المستخدمين من الوصول غير المصرح به.',
            ],
          },
          {
            id: 'children',
            icon: UserCheck,
            title: '٧. خصوصية الأطفال',
            paragraphs: [
              'تطبيق وخدمات Houseland غير موجهة للأطفال دون سن 13 عاماً (أو السن القانوني المعمول به في بلدك)، ولا نقوم عن علم بجمع بيانات شخصية من الأطفال.',
            ],
          },
          {
            id: 'rights',
            icon: ShieldCheck,
            title: '٨. حقوقك والتواصل معنا',
            paragraphs: [
              'يحق لك الوصول إلى بياناتك الشخصية وتحديثها أو طلب حذفها في أي وقت. لأي استفسار حول الخصوصية أو لحذف البيانات عبر الدعم، يرجى التواصل معنا عبر المعلومات الموضحة أدناه.',
            ],
          },
        ]
      : lang === 'en'
        ? [
            {
              id: 'overview',
              icon: ShieldCheck,
              title: '1. Overview',
              paragraphs: [
                `This Privacy Policy explains how ${agencyName} ("Houseland", "we", or "our") collects, uses, and protects your information when you use our mobile application (package com.houseland.app on Android and iOS) and website (${siteUrl}).`,
                'We are committed to full transparency and comply with Google Play Data Safety requirements and Apple App Store Review Guidelines (5.1.1 and 5.1.1(v)).',
              ],
            },
            {
              id: 'collect',
              icon: Database,
              title: '2. Information We Collect',
              bullets: [
                'Account & Contact Details: Full name, email address (provided via Google Sign-In, Sign in with Apple / Hide My Email, or staff/account login), and phone number when completing your profile or submitting a property.',
                'Property Listing Content: Property photos, video links, descriptions, pricing, dimensions, neighborhood, and optional map coordinates you submit.',
                'Device Permissions (Only When Triggered): Camera and Photo Library access solely when you choose to upload property photos; Location (While Using the App) solely to help place a property pin on the map; and network connectivity state.',
                'Aggregate Usage & Local Preferences: Aggregate property view and call/WhatsApp tap counts, plus your chosen app language stored locally on your device.',
              ],
            },
            {
              id: 'use',
              icon: Eye,
              title: '3. How We Use Your Information',
              bullets: [
                'Display and manage real estate listings for sale or rent and review user-submitted listings prior to publication.',
                'Enable direct communication between clients and the Houseland sales team via phone call or WhatsApp.',
                'Authenticate users, secure active sessions, and prevent spam or abuse.',
                'Maintain app performance, reliability, and localized Kurdish, Arabic, and English support.',
              ],
            },
            {
              id: 'third-party',
              icon: Users,
              title: '4. Third-Party Services & No Data Selling',
              paragraphs: [
                'Houseland does NOT sell your personal data to third parties and does NOT use third-party advertising SDKs or cross-app ad tracking.',
              ],
              bullets: [
                'Google Sign-In and Sign in with Apple (authentication only when you tap sign-in).',
                'Self-hosted Houseland authentication & media storage services (supabase.houseland.app) to securely store sessions and property media.',
                'OpenStreetMap map tiles to display neighborhood and property locations.',
                'External apps you explicitly choose to open when tapping Phone, WhatsApp, or agency social media links.',
              ],
            },
            {
              id: 'deletion',
              icon: Trash2,
              title: '5. Data Retention & Account Deletion',
              paragraphs: [
                'We retain your account information while your account remains active or as needed to provide real estate brokerage services.',
                'In-App Account Deletion: You can permanently delete your account at any time inside the app via Menu → Delete Account or My Properties → Delete Account.',
                'Deleting your account immediately removes your login access and revokes active sessions. If you would also like previously published property listings or associated contact records removed, please contact us using the details below and we will promptly process your request.',
              ],
            },
            {
              id: 'security',
              icon: Lock,
              title: '6. Data Security',
              paragraphs: [
                'All network traffic between the app and our servers is encrypted in transit using HTTPS / TLS, and account access is protected using secure token authentication and role-based access controls.',
              ],
            },
            {
              id: 'children',
              icon: UserCheck,
              title: "7. Children's Privacy",
              paragraphs: [
                'Houseland is not directed to children under the age of 13 (or the applicable legal age in your jurisdiction), and we do not knowingly collect personal information from children.',
              ],
            },
            {
              id: 'rights',
              icon: ShieldCheck,
              title: '8. Your Rights & Contact Us',
              paragraphs: [
                'You may request access, correction, or deletion of your personal data at any time. For any privacy questions or deletion requests, please reach out using the contact information below.',
              ],
            },
          ]
        : [
            {
              id: 'overview',
              icon: ShieldCheck,
              title: '١. پێشەکی و زانیاری گشتی',
              paragraphs: [
                `ئەم سیاسەتی تایبەتمەندییە ڕوونی دەکاتەوە کە ${agencyName} («Houseland» یان «ئێمە») چۆن زانیارییەکانت کۆدەکاتەوە، بەکاریاندەهێنێت و دەیانپارێزێت لە کاتی بەکارهێنانی ئەپی مۆبایل (پاکێجی com.houseland.app لەسەر Android و iOS) و وێبسایتەکەمان (${siteUrl}).`,
                'ئێمە پابەندین بە شەفافییەتی تەواو بەپێی پێداویستییەکانی Google Play Data Safety و ڕێنماییەکانی Apple App Store.',
              ],
            },
            {
              id: 'collect',
              icon: Database,
              title: '٢. ئەو زانیارییانەی کۆیان دەکەینەوە',
              bullets: [
                'زانیاری هەژمار و پەیوەندی: ناوی تەواو، ئیمەیڵ (لە ڕێگەی Google Sign-In یان Sign in with Apple / Hide My Email یان هەژمار)، و ژمارە تەلەفۆن لە کاتی تەواوکردنی پرۆفایل یان دانانی موڵکدا.',
                'زانیاری موڵکەکان: وێنەکان، لینکی ڤیدیۆ، وەسف، نرخ، ڕووبەر، گەڕەک، و شوێنی نەخشە کە تۆ دەیاننێریت.',
                'دەسەڵاتەکانی دیڤایس (تەنها لە کاتی پێویستدا): کامێرا و وێنەکان تەنها کاتێک وێنەی موڵک هەڵدەبژێریت؛ شوێن (Location) تەنها لە کاتی بەکارهێنانی ئەپ بۆ دیاریکردنی شوێنی موڵک لەسەر نەخشە؛ و دۆخی هێڵی ئینتەرنێت.',
                'زانیاری بەکارهێنان و هەڵبژاردنەکان: ژمارەی بینینی گشتی موڵک و کلیکەکانی پەیوەندی/واتسئاپ، لەگەڵ زمانی هەڵبژێردراوی ئەپەکە.',
              ],
            },
            {
              id: 'use',
              icon: Eye,
              title: '٣. چۆنیەتی بەکارهێنانی زانیارییەکان',
              bullets: [
                'پیشاندان و بەڕێوەبردنی موڵکەکانی فرۆشتن و کرێ و پێداچوونەوەی ئەو موڵکانەی بەکارهێنەران دەیاننێرن.',
                'ئاسانکاری پەیوەندی نێوان کڕیاران و تیمی فرۆشتنی Houseland لە ڕێگەی تەلەفۆن و واتسئاپ.',
                'پشتڕاستکردنەوەی هەژمار، پاراستنی سێشن و ڕێگریکردن لە سپام و خراپ بەکارهێنان.',
                'باشترکردنی خێرایی و سەقامگیری ئەپەکە بە هەر سێ زمانی کوردی، عەرەبی و ئینگلیزی.',
              ],
            },
            {
              id: 'third-party',
              icon: Users,
              title: '٤. خزمەتگوزارییە دەرەکییەکان و نەفرۆشتنی داتا',
              paragraphs: [
                'Houseland بە هیچ شێوەیەک زانیاری کەسیت نافرۆشێتە لایەنی سێیەم و هیچ جۆرە تڕاکەرێکی ڕێکلامی (Ad Tracking) بەکارناهێنێت.',
              ],
              bullets: [
                'چوونەژوورەوە بە Google و Apple (تەنها بۆ ناساندن و چوونەژوورەوە کاتێک خۆت هەڵیدەبژێریت).',
                'خزمەتگوزاری Supabase ـی تایبەت بە Houseland (لەسەر supabase.houseland.app) بۆ هەڵگرتنی سێشن و وێنەی موڵکەکان بە سەلامەتی.',
                'نەخشەی OpenStreetMap بۆ پیشاندانی گەڕەک و شوێنی موڵکەکان.',
                'ئەپە دەرەکییەکان کە تەنها کاتێک دەکرێنەوە کە خۆت کلیک لەسەر پەیوەندی، واتسئاپ یان سۆشیال میدیا دەکەیت.',
              ],
            },
            {
              id: 'deletion',
              icon: Trash2,
              title: '٥. هەڵگرتنی داتا و سڕینەوەی ئەکاونت',
              paragraphs: [
                'زانیاری هەژمارەکەت هەڵدەگیرێت تا کاتێک ئەکاونتەکەت چالاک بێت یان پێویست بێت بۆ خزمەتگوزاری نوسینگە.',
                'سڕینەوەی ئەکاونت لەناو ئەپ: هەر کاتێک بتەوێت دەتوانیت بە یەکجاری ئەکاونتەکەت بسڕیتەوە لە ڕێگەی: مینو (Menu) ← سڕینەوەی ئەکاونت (Delete Account) یان موڵکەکانم (My Properties) ← سڕینەوەی ئەکاونت.',
                'دوای سڕینەوە، ڕاستەوخۆ دەستڕاگەیشتنی چوونەژوورەوەت دەسڕدرێتەوە. ئەگەر دەتەوێت موڵکێکی پێشتر بڵاوکراوە یان زانیارییەکانی پەیوەندیشت لاببرێن، پەیوەندی بە تیمی Houseland ـەوە بکە لە ڕێگەی زانیارییەکانی خوارەوە تا دەستبەجێ جێبەجێی بکەین.',
              ],
            },
            {
              id: 'security',
              icon: Lock,
              title: '٦. پاراستنی ئاسایشی زانیارییەکان',
              paragraphs: [
                'هەموو پەیوەندییەکانی نێوان ئەپ و سێرڤەرەکان بە تەواوی بە HTTPS / TLS شفرەکراون و کۆنترۆڵی دەستڕاگەیشتن و تۆکنی سەلامەت بەکاردێت بۆ پاراستنی داتاکانت.',
              ],
            },
            {
              id: 'children',
              icon: UserCheck,
              title: '٧. تایبەتمەندی منداڵان',
              paragraphs: [
                'ئەپ و خزمەتگوزارییەکانی Houseland بۆ منداڵانی خوار تەمەنی ١٣ ساڵ نین و بە ئەنقەست هیچ زانیارییەک لە منداڵان کۆناکەینەوە.',
              ],
            },
            {
              id: 'rights',
              icon: ShieldCheck,
              title: '٨. مافەکانت و پەیوەندیکردن پێمانەوە',
              paragraphs: [
                'هەموو کات مافت هەیە داوای بینین، نوێکردنەوە یان سڕینەوەی زانیارییە کەسییەکانت بکەیت. بۆ هەر پرسیارێک دەربارەی تایبەتمەندی، تکایە لە ڕێگەی زانیارییەکانی خوارەوە پەیوەندیمان پێوە بکە.',
              ],
            },
          ];

  return (
    <div className="app-page pb-10">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-gold-500/30 bg-gold-500/15 text-gold-400">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-gold-400">
            {pageTitle}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-royal-300">
            {agencyName} · <span className="dir-ltr inline-block">com.houseland.app</span> ·{' '}
            {tr('نوێکردنەوە: ٢٠٢٦', 'آخر تحديث: 2026', 'Last updated: 2026')}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4 max-w-3xl">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <section
              key={section.id}
              className="card-luxury p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center gap-2.5 border-b border-royal-800/70 pb-2.5">
                <Icon className="h-4.5 w-4.5 shrink-0 text-gold-400" />
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  {section.title}
                </h2>
              </div>

              {section.paragraphs?.map((p, idx) => (
                <p
                  key={idx}
                  className="text-sm leading-relaxed text-royal-200"
                >
                  {p}
                </p>
              ))}

              {section.bullets && (
                <ul className="space-y-1.5 ps-4 list-disc text-sm leading-relaxed text-royal-200 marker:text-gold-400">
                  {section.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        {/* Contact Card */}
        <section className="card-luxury p-4 sm:p-5 space-y-3 border-gold-500/30">
          <h2 className="font-display text-base sm:text-lg font-bold text-gold-300">
            {tr('زانیاری پەیوەندی', 'معلومات التواصل', 'Contact Details')}
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-2 rounded-xl border border-royal-700 bg-royal-900/70 px-3.5 py-2 text-xs font-medium text-royal-200 hover:border-gold-500/40 hover:text-gold-300 transition dir-ltr"
              >
                <Mail className="h-3.5 w-3.5 text-gold-400" />
                <span>{contactEmail}</span>
              </a>
            )}
            {primaryPhone && (
              <a
                href={`tel:${primaryPhone}`}
                className="inline-flex items-center gap-2 rounded-xl border border-gold-500/35 bg-gold-500/15 px-3.5 py-2 text-xs font-mono font-bold text-gold-300 hover:bg-gold-500/25 transition dir-ltr"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{primaryPhone}</span>
              </a>
            )}
            {secondaryPhone && (
              <a
                href={`tel:${secondaryPhone}`}
                className="inline-flex items-center gap-2 rounded-xl border border-gold-500/30 bg-gold-500/10 px-3.5 py-2 text-xs font-mono font-bold text-gold-300 hover:bg-gold-500/20 transition dir-ltr"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{secondaryPhone}</span>
              </a>
            )}
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span className="dir-ltr">{whatsapp}</span>
              </a>
            )}
          </div>

          {address && (
            <p className="flex items-center gap-2 text-xs text-royal-300 pt-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-400" />
              <span>{address}</span>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
