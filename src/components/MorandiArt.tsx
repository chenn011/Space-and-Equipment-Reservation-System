import { useState } from 'react';
import type { RoomCategory } from '../types/booking';

export const TECH_IMAGES = {
  loginStudio: '/src/assets/images/tech_login_studio_1798007912785.jpg',
  roomGeneral: '/src/assets/images/tech_room_general_1798007914624.jpg',
  roomPhoto: '/src/assets/images/tech_room_photo_1798007915508.jpg',
  roomMeeting: '/src/assets/images/tech_room_meeting_1798007915490.jpg',
  roomAccess: '/src/assets/images/tech_room_access_201_1798007914674.jpg',
  equipmentDesk: '/src/assets/images/tech_equipment_desk_1798007914080.jpg',
} as const;

export function getRoomImageMeta(roomCode: string, category: RoomCategory): {
  src: string;
  objectPosition: string;
  alt: string;
} {
  if (category === 'photo') {
    return {
      src: TECH_IMAGES.roomPhoto,
      objectPosition: 'object-center',
      alt: `${roomCode} 攝影棚實景使用畫面`,
    };
  }
  if (category === 'meeting') {
    return {
      src: TECH_IMAGES.roomMeeting,
      objectPosition: 'object-center',
      alt: `${roomCode} 會議室評圖實景畫面`,
    };
  }
  if (category === 'access_card') {
    return {
      src: TECH_IMAGES.roomAccess,
      objectPosition: 'object-center',
      alt: `${roomCode} 電子門禁卡感應實景畫面`,
    };
  }
  switch (roomCode) {
    case '301':
      return {
        src: TECH_IMAGES.loginStudio,
        objectPosition: 'object-center',
        alt: `${roomCode} 一般借用空間實景畫面`,
      };
    case '703':
      return {
        src: TECH_IMAGES.loginStudio,
        objectPosition: 'object-right',
        alt: `${roomCode} 一般借用空間實景畫面`,
      };
    case '207':
      return {
        src: TECH_IMAGES.roomGeneral,
        objectPosition: 'object-left',
        alt: `${roomCode} 一般借用空間實景畫面`,
      };
    case '603':
      return {
        src: TECH_IMAGES.roomGeneral,
        objectPosition: 'object-right',
        alt: `${roomCode} 一般借用空間實景畫面`,
      };
    default:
      return {
        src: TECH_IMAGES.roomGeneral,
        objectPosition: 'object-center',
        alt: `${roomCode} 一般借用空間實景畫面`,
      };
  }
}

/** Real photography container with styled CSS fallback if image fails to load */
export function RoomPhoto({
  roomCode,
  category,
  className = '',
  showCodeOverlay = false,
}: {
  roomCode: string;
  category: RoomCategory;
  className?: string;
  showCodeOverlay?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const meta = getRoomImageMeta(roomCode, category);

  const fallbackAccent =
    category === 'photo'
      ? 'from-[#2A1D3D] via-[#121824] to-[#0B0F17]'
      : category === 'meeting'
        ? 'from-[#182B3A] via-[#121824] to-[#0B0F17]'
        : category === 'access_card'
          ? 'from-[#122638] via-[#121824] to-[#0B0F17]'
          : 'from-[#0F2A28] via-[#121824] to-[#0B0F17]';

  return (
    <div className={`relative overflow-hidden bg-[#0F141E] ${className}`}>
      {!failed ? (
        <img
          src={meta.src}
          alt={meta.alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${meta.objectPosition}`}
        />
      ) : (
        <div
          className={`tech-grid-surface flex h-full w-full items-center justify-center bg-gradient-to-br ${fallbackAccent}`}
          aria-hidden="true"
        >
          <span className="font-num text-3xl font-semibold tracking-tight text-[#38BDF8]/40">
            {roomCode}
          </span>
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F17]/90 via-[#0B0F17]/20 to-[#0B0F17]/10"
        aria-hidden="true"
      />
      {showCodeOverlay && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4">
          <span className="font-num text-4xl font-semibold leading-none tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:text-[42px]">
            {roomCode}
          </span>
        </div>
      )}
    </div>
  );
}

/** Legacy export kept for safety: realistic dusk studio hero image */
export function LoginGeometricHero() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[14px] border border-[#1F2A3C] bg-[#0F141E]">
      {!failed ? (
        <img
          src={TECH_IMAGES.loginStudio}
          alt="工設系設計教室夜間實景"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="tech-grid-surface h-full w-full bg-[#121824]" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F17]/95 via-[#0B0F17]/35 to-transparent" />
    </div>
  );
}

/** Precision dark-mode technical line illustrations for all 15 equipment items */
export function EquipmentLineArt({ id, size = 'md' }: { id: string; size?: 'sm' | 'md' | 'lg' }) {
  const accentMap: Record<string, string> = {
    'eq-1': '#38BDF8', // 麥克風組
    'eq-2': '#2DD4BF', // HDMI 線
    'eq-3': '#FBBF24', // 延長線
    'eq-4': '#FB7185', // 響鈴
    'eq-5': '#FBBF24', // 推車
    'eq-6': '#34D399', // 隨行製圖桌
    'eq-7': '#818CF8', // 投影機
    'eq-8': '#38BDF8', // 產品組筆電
    'eq-9': '#A78BFA', // 家室組筆電
    'eq-10': '#FB7185', // 雷射投影筆
    'eq-11': '#2DD4BF', // 移動展板
    'eq-12': '#60A5FA', // 拖把
    'eq-13': '#FBBF24', // 掃把
    'eq-14': '#FB7185', // 裁紙機
    'eq-15': '#818CF8', // 護貝機
  };
  const accent = accentMap[id] || '#0EA5E9';
  const stroke = 'var(--art-stroke)';
  const core = 'var(--art-core)';
  const dim = size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-24 w-24' : 'h-16 w-16';

  const drawGlyph = () => {
    switch (id) {
      case 'eq-1':
        return (
          <>
            <rect x="20" y="14" width="14" height="22" rx="7" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.7" />
            <path d="M16 30C16 36.1 20.9 41 27 41C33.1 41 38 36.1 38 30M27 41V49M20 49H34" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="44" cy="24" r="3" stroke={accent} strokeWidth="1.6" />
            <path d="M44 27V44" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'eq-2':
        return (
          <>
            <rect x="14" y="16" width="12" height="10" rx="2" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.7" />
            <rect x="38" y="38" width="12" height="10" rx="2" stroke={stroke} strokeWidth="1.6" />
            <path d="M20 26V36C20 42 25 44 30 44H38" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M17 16V12M23 16V12M41 48V52M47 48V52" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'eq-3':
        return (
          <>
            <rect x="13" y="24" width="38" height="16" rx="4" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="1.6" />
            <line x1="21" y1="30" x2="21" y2="34" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="26" y1="30" x2="26" y2="34" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="36" y1="30" x2="36" y2="34" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="41" y1="30" x2="41" y2="34" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M51 32H56C56 44 46 48 36 48" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'eq-4':
        return (
          <>
            <path d="M14 40C14 29 21.8 21 32 21C42.2 21 50 29 50 40H14Z" fill={accent} fillOpacity="0.26" stroke={accent} strokeWidth="1.7" strokeLinejoin="round" />
            <line x1="10" y1="45" x2="54" y2="45" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M29 16H35M32 16V21" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'eq-5':
        return (
          <>
            <rect x="14" y="34" width="36" height="6" rx="2" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.7" />
            <path d="M16 34V16H11" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="21" cy="46" r="4.5" stroke={stroke} strokeWidth="1.6" />
            <circle cx="44" cy="46" r="4.5" stroke={stroke} strokeWidth="1.6" />
          </>
        );
      case 'eq-6':
        return (
          <>
            <polygon points="12,32 48,18 52,25 16,39" fill={accent} fillOpacity="0.26" stroke={accent} strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M20 38L16 50M42 29L48 50M18 44H46" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'eq-7':
        return (
          <>
            <rect x="12" y="24" width="40" height="19" rx="4" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="1.6" />
            <circle cx="38" cy="33.5" r="6" fill={core} stroke={accent} strokeWidth="1.8" />
            <line x1="18" y1="30" x2="26" y2="30" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="18" y1="36" x2="24" y2="36" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M18 43V47M46 43V47" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'eq-8':
      case 'eq-9':
        return (
          <>
            <rect x="15" y="16" width="34" height="23" rx="3" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.7" />
            <path d="M10 44H54L50 48H14L10 44Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
            {id === 'eq-8' ? (
              <circle cx="32" cy="27.5" r="5" stroke={stroke} strokeWidth="1.5" />
            ) : (
              <rect x="26" y="22.5" width="12" height="10" rx="1.5" stroke={stroke} strokeWidth="1.5" />
            )}
          </>
        );
      case 'eq-10':
        return (
          <>
            <path d="M16 44L40 20L46 26L22 50L16 44Z" fill={accent} fillOpacity="0.28" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M46 18L52 12M43 13V9M51 21H55" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          </>
        );
      case 'eq-11':
        return (
          <>
            <rect x="15" y="13" width="34" height="28" rx="2.5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.7" />
            <path d="M22 41V48M42 41V48" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="22" cy="50" r="2.2" stroke={stroke} strokeWidth="1.5" />
            <circle cx="42" cy="50" r="2.2" stroke={stroke} strokeWidth="1.5" />
          </>
        );
      case 'eq-12':
        return (
          <>
            <line x1="20" y1="12" x2="36" y2="41" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <rect x="20" y="41" width="28" height="8" rx="3" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.7" />
          </>
        );
      case 'eq-13':
        return (
          <>
            <line x1="36" y1="12" x2="26" y2="32" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M19 32H33L39 49H13L19 32Z" fill={accent} fillOpacity="0.26" stroke={accent} strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M21 49V43M27 49V43M33 49V43" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'eq-14':
        return (
          <>
            <rect x="12" y="28" width="40" height="20" rx="3" fill={accent} fillOpacity="0.24" stroke={stroke} strokeWidth="1.6" />
            <line x1="16" y1="24" x2="48" y2="16" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
            <line x1="20" y1="34" x2="44" y2="34" stroke={stroke} strokeWidth="1.4" strokeDasharray="3 3" />
          </>
        );
      default:
        return (
          <>
            <rect x="11" y="26" width="42" height="18" rx="5" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.7" />
            <rect x="20" y="15" width="24" height="11" rx="1.5" fill={core} stroke={stroke} strokeWidth="1.6" />
            <line x1="17" y1="35" x2="47" y2="35" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
    }
  };

  return (
    <div
      className={`tech-grid-surface flex shrink-0 items-center justify-center rounded-[12px] border border-[var(--border-line)] bg-[var(--art-bg)] ${dim}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-[82%] w-[82%]">
        {drawGlyph()}
      </svg>
    </div>
  );
}
