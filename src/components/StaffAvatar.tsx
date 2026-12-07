import { useEffect, useState } from 'react';
import { ContactRound } from 'lucide-react';

interface StaffAvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StaffAvatarProps['size']>, { box: string; icon: string }> = {
  sm: { box: 'h-10 w-10 rounded-full', icon: 'h-5 w-5' },
  md: { box: 'h-14 w-14 rounded-2xl', icon: 'h-7 w-7' },
  lg: { box: 'h-16 w-16 rounded-2xl', icon: 'h-8 w-8' },
  xl: { box: 'h-24 w-24 rounded-full', icon: 'h-12 w-12' },
};

/**
 * Displays a sales team member's profile picture, or a default contact-person avatar
 * whenever no photo is set or the image fails to load.
 */
export function StaffAvatar({ src, name, size = 'lg', className = '' }: StaffAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const { box, icon } = SIZE_CLASSES[size];
  const cleanSrc = src?.trim();

  if (cleanSrc && !failed) {
    return (
      <img
        src={cleanSrc}
        alt={name}
        onError={() => setFailed(true)}
        className={`${box} shrink-0 object-cover border-2 border-gold-500/35 bg-royal-900 shadow-md ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${box} shrink-0 flex items-center justify-center border-2 border-gold-500/25 bg-gradient-to-br from-royal-800 via-royal-900 to-royal-950 text-gold-400/90 shadow-inner ${className}`}
    >
      <ContactRound className={icon} strokeWidth={1.75} />
    </div>
  );
}
