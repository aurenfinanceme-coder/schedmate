import { User } from 'lucide-react';
import type { AnimalAvatarId } from '../types/profile';

export const ANIMAL_AVATAR_OPTIONS: { id: AnimalAvatarId; label: string }[] = [
  { id: 'google', label: 'Google Pic' },
  { id: 'polar_bear', label: 'Polar Bear' },
  { id: 'penguin', label: 'Penguin' },
  { id: 'elephant', label: 'Elephant' },
  { id: 'cat', label: 'Cat' },
  { id: 'owl', label: 'Owl' },
  { id: 'fox', label: 'Fox' },
  { id: 'panda', label: 'Panda' },
  { id: 'shiba', label: 'Shiba' },
];

interface AnimalAvatarIconProps {
  avatarId: AnimalAvatarId;
  googlePhotoUrl?: string | null;
  size?: number;
  className?: string;
}

/**
 * Renders the user's profile avatar: Google profile picture by default,
 * or one of the cute SVG animal icons.
 */
export function AnimalAvatarIcon({
  avatarId,
  googlePhotoUrl,
  size = 44,
  className = '',
}: AnimalAvatarIconProps) {
  if ((avatarId === 'google' || avatarId === 'none') && googlePhotoUrl) {
    return (
      <img
        src={googlePhotoUrl}
        alt="Google profile avatar"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className={`rounded-full object-cover border border-slate-200 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  if (avatarId === 'none' || avatarId === 'google') {
    return (
      <div
        className={`rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 ${className}`}
        style={{ width: size, height: size }}
      >
        <User style={{ width: size * 0.5, height: size * 0.5 }} />
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`rounded-full border border-slate-200 shrink-0 ${className}`}
      role="img"
      aria-label={`${avatarId} avatar`}
    >
      {avatarId === 'polar_bear' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#EFF6FF" />
          <circle cx="19" cy="20" r="6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
          <circle cx="45" cy="20" r="6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
          <circle cx="32" cy="34" r="16" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
          <ellipse cx="32" cy="38" rx="6" ry="4.5" fill="#E2E8F0" />
          <circle cx="32" cy="36.5" r="2.2" fill="#1E293B" />
          <circle cx="26" cy="31" r="2" fill="#1E293B" />
          <circle cx="38" cy="31" r="2" fill="#1E293B" />
        </>
      )}
      {avatarId === 'penguin' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#ECFEFF" />
          <ellipse cx="32" cy="36" rx="16" ry="18" fill="#1E293B" />
          <ellipse cx="32" cy="39" rx="11" ry="13" fill="#FFFFFF" />
          <circle cx="26" cy="30" r="2.2" fill="#FFFFFF" />
          <circle cx="38" cy="30" r="2.2" fill="#FFFFFF" />
          <circle cx="26" cy="30" r="1.1" fill="#0F172A" />
          <circle cx="38" cy="30" r="1.1" fill="#0F172A" />
          <polygon points="28,34 36,34 32,39" fill="#F59E0B" />
        </>
      )}
      {avatarId === 'elephant' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#F1F5F9" />
          <ellipse cx="15" cy="34" rx="8" ry="12" fill="#94A3B8" stroke="#334155" strokeWidth="1.8" />
          <ellipse cx="49" cy="34" rx="8" ry="12" fill="#94A3B8" stroke="#334155" strokeWidth="1.8" />
          <circle cx="32" cy="33" r="14" fill="#CBD5E1" stroke="#334155" strokeWidth="1.8" />
          <path d="M30 37C30 45 34 48 37 45" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="27" cy="30" r="2" fill="#1E293B" />
          <circle cx="37" cy="30" r="2" fill="#1E293B" />
        </>
      )}
      {avatarId === 'cat' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#FFF7ED" />
          <polygon points="17,28 21,14 30,22" fill="#FDBA74" stroke="#1E293B" strokeWidth="1.8" />
          <polygon points="47,28 43,14 34,22" fill="#FDBA74" stroke="#1E293B" strokeWidth="1.8" />
          <circle cx="32" cy="35" r="15" fill="#FED7AA" stroke="#1E293B" strokeWidth="1.8" />
          <circle cx="26" cy="33" r="2" fill="#1E293B" />
          <circle cx="38" cy="33" r="2" fill="#1E293B" />
          <polygon points="30,37 34,37 32,40" fill="#FB7185" />
        </>
      )}
      {avatarId === 'owl' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#FEF3C7" />
          <ellipse cx="32" cy="35" rx="16" ry="17" fill="#92400E" />
          <circle cx="25" cy="31" r="6" fill="#FFFFFF" />
          <circle cx="39" cy="31" r="6" fill="#FFFFFF" />
          <circle cx="25" cy="31" r="2.5" fill="#1E293B" />
          <circle cx="39" cy="31" r="2.5" fill="#1E293B" />
          <polygon points="29,36 35,36 32,41" fill="#F59E0B" />
        </>
      )}
      {avatarId === 'fox' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#FFF1F2" />
          <polygon points="16,28 20,13 29,22" fill="#EA580C" />
          <polygon points="48,28 44,13 35,22" fill="#EA580C" />
          <ellipse cx="32" cy="36" rx="16" ry="14" fill="#F97316" />
          <ellipse cx="32" cy="40" rx="10" ry="8" fill="#FFFFFF" />
          <circle cx="26" cy="33" r="2" fill="#1E293B" />
          <circle cx="38" cy="33" r="2" fill="#1E293B" />
          <circle cx="32" cy="39" r="2.3" fill="#1E293B" />
        </>
      )}
      {avatarId === 'panda' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#F0FDF4" />
          <circle cx="19" cy="20" r="6" fill="#1E293B" />
          <circle cx="45" cy="20" r="6" fill="#1E293B" />
          <circle cx="32" cy="34" r="16" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.8" />
          <ellipse cx="26" cy="32" rx="4.2" ry="3.2" fill="#1E293B" />
          <ellipse cx="38" cy="32" rx="4.2" ry="3.2" fill="#1E293B" />
          <circle cx="26" cy="32" r="1.2" fill="#FFFFFF" />
          <circle cx="38" cy="32" r="1.2" fill="#FFFFFF" />
          <ellipse cx="32" cy="38" rx="3" ry="2" fill="#1E293B" />
        </>
      )}
      {avatarId === 'shiba' && (
        <>
          <circle cx="32" cy="32" r="32" fill="#FEF9C3" />
          <polygon points="17,28 21,15 29,22" fill="#D97706" />
          <polygon points="47,28 43,15 35,22" fill="#D97706" />
          <circle cx="32" cy="35" r="15" fill="#F59E0B" />
          <ellipse cx="32" cy="40" rx="10" ry="8" fill="#FEF3C7" />
          <circle cx="26" cy="32" r="2" fill="#1E293B" />
          <circle cx="38" cy="32" r="2" fill="#1E293B" />
          <circle cx="32" cy="37" r="2.3" fill="#1E293B" />
        </>
      )}
    </svg>
  );
}
