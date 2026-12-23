import { useEffect, useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';
import { StaffAvatar } from '@/components/StaffAvatar';
import { SocialLinksBar } from '@/components/SocialLinksBar';
import type { AgencySettings, Staff } from '@/types';

export function AboutPage() {
  const { t } = useLanguage();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [agency, setAgency] = useState<AgencySettings | null>(null);

  useEffect(() => {
    api.get<Staff[]>('/api/staff').then(setStaff).catch(() => {});
    api
      .get<AgencySettings | null>('/api/agency', { auth: false, cacheMs: 10_000 })
      .then(setAgency)
      .catch(() => {});
  }, []);

  const title = agency?.aboutTitle?.trim() || t.about.title;
  const content = agency?.aboutContent?.trim() || t.about.intro;
  const socialLinks = Array.isArray(agency?.socialLinks) ? agency.socialLinks : [];
  const hasContactInfo = Boolean(
    agency?.phonePrimary ||
      agency?.phoneSecondary ||
      agency?.whatsapp ||
      agency?.email ||
      agency?.address,
  );

  return (
    <div className="app-page pb-8">
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-gold-400">{title}</h1>
      <p className="mt-4 max-w-3xl whitespace-pre-line text-base sm:text-lg leading-relaxed text-royal-200">
        {content}
      </p>

      {(hasContactInfo || socialLinks.length > 0) && (
        <div className="card-luxury mt-6 p-4 sm:p-5 space-y-4">
          {hasContactInfo && (
            <div className="flex flex-wrap items-center gap-3">
              {agency?.phonePrimary && (
                <a
                  href={`tel:${agency.phonePrimary}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-gold-500/35 bg-gold-500/15 px-3.5 py-2 text-xs font-mono font-bold text-gold-300 hover:bg-gold-500/25 transition dir-ltr"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span dir="ltr" className="dir-ltr">{agency.phonePrimary}</span>
                </a>
              )}
              {agency?.phoneSecondary && (
                <a
                  href={`tel:${agency.phoneSecondary}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-gold-500/30 bg-gold-500/10 px-3.5 py-2 text-xs font-mono font-bold text-gold-300 hover:bg-gold-500/20 transition dir-ltr"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span dir="ltr" className="dir-ltr">{agency.phoneSecondary}</span>
                </a>
              )}
              {agency?.whatsapp && (
                <a
                  href={`https://wa.me/${agency.whatsapp.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span dir="ltr" className="dir-ltr">{agency.whatsapp}</span>
                </a>
              )}
              {agency?.email && (
                <a
                  href={`mailto:${agency.email}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-royal-700 bg-royal-900/70 px-3.5 py-2 text-xs font-medium text-royal-200 hover:border-gold-500/40 hover:text-gold-300 transition dir-ltr"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  <span dir="ltr" className="dir-ltr">{agency.email}</span>
                </a>
              )}
              {agency?.address && (
                <p className="flex items-center gap-2 text-xs text-royal-300 w-full pt-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  <span>{agency.address}</span>
                </p>
              )}
            </div>
          )}

          {socialLinks.length > 0 && (
            <div className={hasContactInfo ? 'border-t border-royal-800/70 pt-3' : ''}>
              <SocialLinksBar links={socialLinks} />
            </div>
          )}
        </div>
      )}

      <h2 className="mt-10 font-display text-2xl font-bold text-gold-400">{t.about.team}</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {staff.map((s) => (
          <div key={s.id} className="card-luxury p-6 text-center">
            <StaffAvatar src={s.photoUrl} name={s.name} size="xl" className="mx-auto" />
            <h3 className="mt-4 font-display text-xl text-white">{s.name}</h3>
            <p className="text-gold-400 text-sm">{s.position}</p>
            {s.bio && <p className="mt-2 text-sm text-royal-300">{s.bio}</p>}
            {s.phoneNumber && (
              <a
                href={`tel:${s.phoneNumber}`}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-gold-500/30 bg-gold-500/10 px-3 py-1.5 text-xs font-mono font-bold text-gold-300 hover:bg-gold-500/20 transition dir-ltr"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span dir="ltr" className="dir-ltr">{s.phoneNumber}</span>
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
