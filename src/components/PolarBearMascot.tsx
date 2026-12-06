interface PolarBearMascotProps {
  className?: string;
  size?: number;
}

/**
 * Official SchedMate Polar Bear mascot logo.
 * Distinct from optional user profile animal avatars.
 */
export function PolarBearMascot({ className = '', size = 56 }: PolarBearMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="SchedMate Polar Bear Mascot"
    >
      {/* Subtle circular backdrop */}
      <circle cx="40" cy="40" r="38" fill="#EFF6FF" stroke="#DBEAFE" strokeWidth="2" />

      {/* Hoodie / shoulders */}
      <path
        d="M18 68C18 55.85 27.85 48 40 48C52.15 48 62 55.85 62 68"
        fill="#2563EB"
      />
      <path d="M32 52L40 60L48 52" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" />

      {/* Bear ears */}
      <circle cx="25" cy="27" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <circle cx="25" cy="27" r="3.5" fill="#DBEAFE" />
      <circle cx="55" cy="27" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <circle cx="55" cy="27" r="3.5" fill="#DBEAFE" />

      {/* Bear head */}
      <ellipse cx="40" cy="38" rx="18" ry="16" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />

      {/* Snout */}
      <ellipse cx="40" cy="42" rx="7" ry="5.5" fill="#F1F5F9" />
      <ellipse cx="40" cy="40" rx="3" ry="2" fill="#1E293B" />
      <path
        d="M37 44C38 45.2 42 45.2 43 44"
        stroke="#1E293B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Eyes */}
      <circle cx="33" cy="36" r="2.2" fill="#1E293B" />
      <circle cx="47" cy="36" r="2.2" fill="#1E293B" />
      <circle cx="33.7" cy="35.3" r="0.7" fill="#FFFFFF" />
      <circle cx="47.7" cy="35.3" r="0.7" fill="#FFFFFF" />

      {/* Graduation cap */}
      <path d="M40 12L57 19L40 25L23 19L40 12Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="1.5" />
      <path d="M30 22V27C30 28.5 34.5 30 40 30C45.5 30 50 28.5 50 27V22" fill="#1E40AF" />
      <path d="M55 20V29" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
      <circle cx="55" cy="30" r="2" fill="#F59E0B" />
    </svg>
  );
}
