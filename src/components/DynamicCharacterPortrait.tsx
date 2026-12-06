import type { DynamicCharacterOption } from '../lib/theme/themeConfig';

interface DynamicCharacterPortraitProps {
  character: DynamicCharacterOption;
  compact?: boolean;
  sidebarShowcase?: boolean;
}

/**
 * Renders the generated anime illustration when available, or a clearly labeled
 * temporary SVG placeholder when artwork is pending.
 */
export function DynamicCharacterPortrait({
  character,
  compact = false,
  sidebarShowcase = false,
}: DynamicCharacterPortraitProps) {
  if (sidebarShowcase) {
    return (
      <div
        className="rounded-2xl border overflow-hidden shadow-xs"
        style={{
          borderColor: `${character.auraColor}55`,
          background: `linear-gradient(180deg, ${character.auraColor}1A 0%, ${character.auraColor}0D 100%)`,
        }}
      >
        {character.imageUrl ? (
          <img
            src={character.imageUrl}
            alt={character.name}
            className="w-full h-44 object-cover object-top"
          />
        ) : (
          <div
            className="w-full h-36 flex items-center justify-center"
            style={{ backgroundColor: `${character.auraColor}22` }}
          >
            <span className="text-2xl font-bold text-slate-700">
              {character.name.slice(0, 2).toUpperCase()}
            </span>
          </div>
        )}
        <div
          className="px-3 py-2.5 text-white"
          style={{
            background: `linear-gradient(135deg, ${character.auraColor} 0%, #0F172A 100%)`,
          }}
        >
          <div className="text-[11px] font-bold truncate">{character.name}</div>
          <div className="text-[10px] opacity-90 italic leading-snug">
            &ldquo;{character.quote}&rdquo;
          </div>
          {character.isPlaceholderAsset && (
            <span className="inline-block mt-1 rounded bg-white/20 px-1.5 py-0.5 text-[9px] font-semibold">
              Placeholder Asset
            </span>
          )}
        </div>
      </div>
    );
  }

  const imgSize = compact ? 48 : 64;

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${compact ? 'p-3' : 'p-4'}`}
      style={{
        borderColor: `${character.auraColor}44`,
        background: `linear-gradient(135deg, ${character.auraColor}14 0%, #FFFFFF 100%)`,
      }}
    >
      <div className="flex items-center gap-3">
        {character.imageUrl ? (
          <img
            src={character.imageUrl}
            alt={character.name}
            width={imgSize}
            height={imgSize}
            className="shrink-0 rounded-xl object-cover border border-white shadow-xs"
            style={{ width: imgSize, height: imgSize }}
          />
        ) : (
          <svg
            width={imgSize}
            height={imgSize}
            viewBox="0 0 64 64"
            fill="none"
            aria-label={`${character.name} temporary placeholder`}
            className="shrink-0 rounded-xl border border-white shadow-xs"
            style={{ backgroundColor: `${character.auraColor}22` }}
          >
            <circle cx="32" cy="24" r="11" fill={character.auraColor} fillOpacity="0.85" />
            <path
              d="M14 54C14 43.5 22.1 37 32 37C41.9 37 50 43.5 50 54"
              fill={character.auraColor}
              fillOpacity="0.65"
            />
            <text
              x="32"
              y="28"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="700"
            >
              {character.name.slice(0, 2).toUpperCase()}
            </text>
          </svg>
        )}

        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 truncate">{character.name}</div>
          <div className="text-[11px] text-slate-600 italic line-clamp-2">
            &ldquo;{character.quote}&rdquo;
          </div>
          {character.isPlaceholderAsset && (
            <span className="inline-block mt-1 rounded bg-slate-900/10 px-1.5 py-0.5 text-[9px] font-semibold text-slate-700">
              Placeholder Asset
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
