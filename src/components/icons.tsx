import type { CSSProperties } from "react";

export type IconName =
  | "dashboard"
  | "coaches"
  | "attendance"
  | "session"
  | "cancel"
  | "curriculum"
  | "assessment"
  | "equipment"
  | "school"
  | "mobile"
  | "analytics"
  | "check"
  | "check-circle"
  | "plus"
  | "download"
  | "sun"
  | "moon"
  | "menu"
  | "bell"
  | "chevron-right"
  | "chevron-down"
  | "x"
  | "trophy"
  | "flame"
  | "whistle"
  | "calendar"
  | "clock"
  | "target"
  | "trend-up"
  | "trend-down"
  | "sparkle"
  | "star"
  | "filter"
  | "wave"
  | "football"
  | "badminton"
  | "basketball"
  | "tennis"
  | "log-out"
  | "volleyball"
  | "user"
  | "eye-off"
  | "home"
  | "grid"
  | "users"
  | "user-plus"
  | "upload"
  | "edit"
  | "power"
  | "search"
  | "refresh"
  | "layers"
  | "clipboard"
  | "building"
  | "eye"
  | "pause"
  | "play"
  | "mail"
  | "info"
  | "chevron-left"
  | "arrow-right"
  | "medal"
  | "shield"
  | "calendar-x"
  | "trash"
  | "save"
  | "settings"
  | "sliders"
  | "phone"
  | "award"
  | "list"
  | "lock"
  | "newspaper"
  | "runner"
  | "players"
  | "handball"
  | "message"
  | "map-pin"
  | "crown"
  | "gear"
  | "headset"
  | "cloud-up"
  | "laptop"
  | "shield-check"
  | "calendar-grid";

const P: Record<IconName, React.ReactNode> = {
  "user": <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>,
  "eye-off": <><path d="M3 3l18 18" /><path d="M10.6 5.1A9.9 9.9 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  "home": <><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9v11.5h13V9" /></>,
  "grid": <><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><path d="M3.5 9.5h17M3.5 14.5h17M9 4.5v15M14.5 4.5v15" /></>,
  "users": <><circle cx="12" cy="7.5" r="3" /><path d="M6 20v-1a6 6 0 0 1 12 0v1" /><circle cx="5" cy="9.5" r="2.2" /><path d="M1.5 18.5v-.5a3.8 3.8 0 0 1 4-3.8" /><circle cx="19" cy="9.5" r="2.2" /><path d="M22.5 18.5v-.5a3.8 3.8 0 0 0-4-3.8" /></>,
  "user-plus": <><circle cx="9.5" cy="7.5" r="3.5" /><path d="M3 21v-1a6 6 0 0 1 6-6h1a6 6 0 0 1 4 1.5" /><path d="M18.5 14v6M15.5 17h6" /></>,
  "upload": <><path d="M12 15V3.5" /><path d="m7.5 8 4.5-4.5L16.5 8" /><path d="M4 14.5v4A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-4" /></>,
  "edit": <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  "power": <><path d="M12 3v8.5" /><path d="M6.7 6.6a8 8 0 1 0 10.6 0" /></>,
  "search": <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.8-4.8" /></>,
  "refresh": <><path d="M4 12a8 8 0 0 1 13.7-5.7L20 8.5" /><path d="M20 3.5v5h-5" /><path d="M20 12a8 8 0 0 1-13.7 5.7L4 15.5" /><path d="M4 20.5v-5h5" /></>,
  "layers": <><path d="m12 3 9 4.8-9 4.8-9-4.8z" /><path d="m3 12.2 9 4.8 9-4.8" /><path d="m3 16.4 9 4.8 9-4.8" /></>,
  "clipboard": <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" /><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" /></>,
  "building": <><path d="M4 21V9l8-4 8 4v12" /><path d="M2.5 21h19" /><path d="M9 21v-5h6v5" /><path d="M8 11h.01M12 11h.01M16 11h.01M8 14h.01M16 14h.01" /><path d="M12 5V2.5h3" /></>,
  "eye": <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  "pause": <><circle cx="12" cy="12" r="9" /><path d="M10 9v6M14 9v6" /></>,
  "play": <><circle cx="12" cy="12" r="9" /><path d="m10 8.5 5 3.5-5 3.5z" /></>,
  "mail": <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></>,
  "info": <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5h.01" /></>,
  "chevron-left": <><path d="m15 18-6-6 6-6" /></>,
  "arrow-right": <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  "medal": <><path d="M8 2.5h8l-2.5 6h-3z" /><circle cx="12" cy="15" r="6" /><path d="m12 12 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5L11 14z" /></>,
  "shield": <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z" /></>,
  "calendar-x": <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="m10 13 4 4M14 13l-4 4" /></>,
  "trash": <><path d="M4 7h16" /><path d="M9.5 7V4.5h5V7" /><path d="M6 7l1 13h10l1-13" /><path d="M10 11v5.5M14 11v5.5" /></>,
  "save": <><path d="M5 3.5h11l3.5 3.5v12A1.5 1.5 0 0 1 18 20.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5" /><path d="M8 3.5v5h7v-5" /><rect x="8" y="13" width="8" height="7.5" rx="1" /></>,
  "settings": <><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3" /></>,
  "sliders": <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  "phone": <><path d="M5 3.5h3.5l1.5 4.5-2.2 1.5a11 11 0 0 0 5.7 5.7l1.5-2.2 4.5 1.5V18a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 6a2 2 0 0 1 2-2.5" /></>,
  "award": <><circle cx="12" cy="9" r="6" /><path d="M8.5 14.5 7 22l5-2.5L17 22l-1.5-7.5" /></>,
  "list": <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></>,
  "lock": <><rect x="4.5" y="10.5" width="15" height="10.5" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  coaches: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M2 21v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" />
      <path d="M17 7.5a3 3 0 0 1 0 5" />
      <path d="M20 21v-1a4 4 0 0 0-3-3.8" />
    </>
  ),
  attendance: (
    <>
      <circle cx="9" cy="7" r="3.2" />
      <path d="M3.5 20v-1a5 5 0 0 1 5-5h1.5" />
      <path d="m14.5 17.5 2 2 4-4" />
    </>
  ),
  session: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
      <path d="m9 13 2 2 4-4" />
    </>
  ),
  cancel: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6M9 9l6 6" />
    </>
  ),
  curriculum: (
    <>
      <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11v16H5.5A2.5 2.5 0 0 0 3 21.5z" />
      <path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H13v16h5.5a2.5 2.5 0 0 1 2.5 2.5z" />
    </>
  ),
  assessment: (
    <>
      <circle cx="12" cy="9" r="6" />
      <path d="m12 6 1.2 2.5 2.8.3-2 1.9.5 2.8L12 14l-2.5 1.5.5-2.8-2-1.9 2.8-.3z" />
      <path d="M8.5 14.5 7 22l5-2.5L17 22l-1.5-7.5" />
    </>
  ),
  equipment: (
    <>
      <path d="M6.5 6.5 17.5 17.5" />
      <rect x="2.2" y="6.4" width="4" height="7" rx="1.3" transform="rotate(-45 4.2 9.9)" />
      <rect x="17.8" y="10.6" width="4" height="7" rx="1.3" transform="rotate(-45 19.8 14.1)" />
    </>
  ),
  school: (
    <>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="M6 10v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
    </>
  ),
  mobile: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </>
  ),
  analytics: (
    <>
      <path d="M3 21h18" />
      <rect x="5" y="11" width="3.5" height="7" rx="1" />
      <rect x="10.2" y="6" width="3.5" height="12" rx="1" />
      <rect x="15.5" y="13.5" width="3.5" height="4.5" rx="1" />
    </>
  ),
  check: <path d="m5 12 4.5 4.5L19 7" />,
  "check-circle": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  download: (
    <>
      <path d="M12 3v12" />
      <path d="m7 11 5 5 5-5" />
      <path d="M4 20h16" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  bell: (
    <>
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  "chevron-right": <path d="m9 6 6 6-6 6" />,
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  "log-out": (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" />
      <path d="M9 20h6M12 14v6" />
    </>
  ),
  flame: (
    <path d="M12 3s5 3.5 5 9a5 5 0 0 1-10 0c0-2 1-3 1-3s0 2 1.5 2.5C10 12 9 8 12 3Z" />
  ),
  whistle: (
    <>
      <path d="M9 8h12.5v4.5h-7A5.6 5.6 0 1 1 9 8Z" />
      <circle cx="9" cy="13.6" r="1.9" />
      <path d="M13.5 8v2.2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" />
    </>
  ),
  "trend-up": <path d="m3 17 6-6 4 4 8-8M15 7h6v6" />,
  "trend-down": <path d="m3 7 6 6 4-4 8 8M15 17h6v-6" />,
  sparkle: (
    <path d="M12 3c.6 3.8 1.7 4.9 5.5 5.5C13.7 9.1 12.6 10.2 12 14c-.6-3.8-1.7-4.9-5.5-5.5C10.3 7.9 11.4 6.8 12 3ZM18.5 14c.3 1.9.8 2.4 2.7 2.7-1.9.3-2.4.8-2.7 2.7-.3-1.9-.8-2.4-2.7-2.7 1.9-.3 2.4-.8 2.7-2.7Z" />
  ),
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 17l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9z" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" />,
  wave: (
    <path d="M7 11V4a1.5 1.5 0 0 1 3 0v6m0-.5V3.2a1.5 1.5 0 0 1 3 0V10m0-.5V4.5a1.5 1.5 0 0 1 3 0V13c0 4-2.5 8-6.5 8S6 18 5 16l-1.5-3a1.6 1.6 0 0 1 2.8-1.5L7 13" />
  ),
  // KLUTCH Connect, the newsletter.
  newspaper: (
    <>
      <path d="M4 5.5h12.5v13A1.5 1.5 0 0 0 18 20H5.5A1.5 1.5 0 0 1 4 18.5Z" />
      <path d="M16.5 9H20v9.5a1.5 1.5 0 0 1-3 0" />
      <path d="M7 9h6.5M7 12.5h6.5M7 16h4" />
    </>
  ),
  // Athletics: a runner mid-stride.
  runner: (
    <>
      <circle cx="14.6" cy="4.3" r="1.9" />
      <path d="M13 8 11 13.5M13 8l3 2.2 2.3-.8M13 8 9.6 9.2 7.6 11.6M11 13.5l3 2.6-1 4.4M11 13.5l-2.6 2.8-3.4.6" />
    </>
  ),
  // Kabaddi: two players facing each other, arms out.
  players: (
    <>
      <circle cx="6.5" cy="5" r="1.7" />
      <path d="M6.5 7.6 6 13M6 13l-2 5.8M6 13l2.6 5.4M6.3 9.2 3.4 11.2M6.3 9.2l3.3 1.4" />
      <circle cx="17.5" cy="5" r="1.7" />
      <path d="M17.5 7.6 18 13M18 13l2 5.8M18 13l-2.6 5.4M17.7 9.2l2.9 2M17.7 9.2l-3.3 1.4" />
    </>
  ),
  handball: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5c-2.6 3-2.6 14 0 17M3.8 10c4.5 1.6 11.9 1.6 16.4 0M5.4 17.2c4-1.8 9.2-1.8 13.2 0" />
    </>
  ),
  message: (
    <path d="M5.5 4.5h13A1.5 1.5 0 0 1 20 6v8.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V16A1.5 1.5 0 0 1 4 14.5V6a1.5 1.5 0 0 1 1.5-1.5Z" />
  ),
  "map-pin": (
    <>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  crown: (
    <>
      <path d="M3.5 8 7.5 12 12 5l4.5 7 4-4-1.8 10.5H5.3Z" />
      <path d="M5.5 21h13" />
    </>
  ),
  // The start screen's own icons.
  gear: (
    <>
      <path d="M10.3 2.8h3.4l.5 2.5 1.8.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.8 2.5.5v3.4l-2.5.5-.8 1.8 1.5 2.2-2.4 2.4-2.2-1.5-1.8.8-.5 2.5h-3.4l-.5-2.5-1.8-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.8-2.5-.5v-3.4l2.5-.5.8-1.8-1.5-2.2 2.4-2.4L8 6.1l1.8-.8Z" transform="translate(.7 -.6) scale(.94)" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  headset: (
    <>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="13" width="4" height="6" rx="1.6" />
      <rect x="17" y="13" width="4" height="6" rx="1.6" />
      <path d="M19 19c0 1.6-1.6 2.5-4.5 2.5" />
    </>
  ),
  "cloud-up": (
    <>
      <path d="M7.5 18.5H7a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.2 4 4 0 0 1-.4 7.8h-1" />
      <path d="M12 20.5v-8M9 15l3-3 3 3" />
    </>
  ),
  laptop: (
    <>
      <rect x="4.5" y="5" width="15" height="10.5" rx="1.5" />
      <path d="M2.5 19h19" />
    </>
  ),
  "shield-check": (
    <>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z" />
      <path d="m8.8 12 2.3 2.3 4.2-4.4" />
    </>
  ),
  "calendar-grid": (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01M16 17h.01" />
    </>
  ),
  // Tournaments can be any sport, Football included.
  football: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7 3 2.2-1.1 3.5h-3.8L9 9.2 12 7Z" />
      <path d="m12 7 .1-4M15 9.2l3.6-1.4M13.9 12.7l2.4 3M10.1 12.7l-2.4 3M9 9.2 5.4 7.8" />
    </>
  ),
  // A shuttlecock: the cork below, the feathered skirt and its binding above.
  badminton: (
    <>
      <path d="M9 17a3 3 0 0 0 6 0Z" />
      <path d="M9 17 5 4h14l-4 13" />
      <path d="M10.4 4l.8 13M13.6 4l-.8 13M6.5 9h11" />
    </>
  ),
  basketball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18M3 12h18" />
      <path d="M5.6 5.6C9 8 9 16 5.6 18.4M18.4 5.6C15 8 15 16 18.4 18.4" />
    </>
  ),
  tennis: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M4.5 6.5C8 9 8 15 4.5 17.5M19.5 6.5C16 9 16 15 19.5 17.5" />
    </>
  ),
  volleyball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12a10 10 0 0 0 1-9" />
      <path d="M12 12a10 10 0 0 0-7.8 5" />
      <path d="M12 12a10 10 0 0 0 8.4 4.3" />
      <path d="M7.5 4.2a10 10 0 0 1 4.5 7.8" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  className = "",
  strokeWidth = 1.8,
  style,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  );
}

// Small filled star for ratings (crisp at small sizes)
export function StarGlyph({
  filled,
  size = 16,
  className = "",
}: {
  filled: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m12 3.5 2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 17l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9z" />
    </svg>
  );
}
