import type { Translations } from '../params';

export default {
  buttons: {
    play: 'הפעלה',
    pause: 'השהיה',
    replay: 'הפעלה מחדש',
    mute: 'השתקה',
    unmute: 'ביטול השתקה',
  },
  seek: {
    forward: 'דילוג קדימה {seconds} שניות',
    backward: 'דילוג אחורה {seconds} שניות',
  },
  fullscreen: {
    enter: 'הפעלת מסך מלא',
    exit: 'יציאה ממסך מלא',
  },
  captions: {
    enable: 'הפעלת כתוביות',
    disable: 'השבתת כתוביות',
  },
  pip: {
    enter: 'תמונה בתוך תמונה',
    exit: 'יציאה מתמונה בתוך תמונה',
  },
  loop: {
    enable: 'הפעלת לולאה',
    disable: 'השבתת לולאה',
  },
  controls: {
    show: 'הצגת פקדים',
    hide: 'הסתרת פקדים',
  },
  stats: {
    title: 'סטטיסטיקות למומחים',
    show: 'הצגת סטטיסטיקות למומחים',
    hide: 'הסתרת סטטיסטיקות למומחים',
  },
  live: {
    playing: 'משדר חי',
    seekToEdge: 'עבור לשידור חי',
    badge: 'שידור חי',
  },
  cast: {
    start: 'התחלת העברה',
    stop: 'הפסקת ההעברה',
    connecting: 'מתחבר',
  },
  airplay: {
    start: 'הפעלת AirPlay',
    stop: 'הפסקת AirPlay',
  },
  slider: {
    seek: 'דילוג',
  },
  time: {
    current: 'זמן נוכחי',
    duration: 'משך הזמן',
    remaining: 'זמן נותר',
    elapsedSuffix: '{duration} זמן שחלף',
    durationSuffix: '{duration} משך זמן',
    remainingSuffix: 'נותרו {duration}',
    showElapsed: '{time}, {duration}. הצגת הזמן שחלף.',
    showDuration: '{time}, {duration}. הצגת משך הזמן.',
    showRemaining: '{time}, {duration}. הצגת הזמן שנותר.',
    position: '{current} מתוך {duration}',
    unknown: 'המדיה לא נטענה, זמן לא ידוע.',
  },
  playback: {
    rate: 'מהירות ההפעלה, {rate}',
  },
  volume: {
    mutedValue: '{percent}, מושתק',
    muted: 'מושתק',
    label: 'עוצמת קול',
    value: 'עוצמת קול {value}',
  },
  status: {
    captionsOn: 'כתוביות פועלות',
    captionsOff: 'כתוביות כבויות',
    paused: 'מושהה',
    playing: 'מתנגן',
    fullscreen: 'מסך מלא',
    pip: 'תמונה בתוך תמונה',
    exitPip: 'יציאה מתמונה בתוך תמונה',
    seekedTo: 'דילוג אל {time}',
  },
  container: {
    label: 'נגן מדיה',
  },
  errors: {
    aborted: 'הפסקת את הפעלת המדיה לפני שהסתיימה.',
    network: 'לא ניתן היה לטעון את המדיה הזו בגלל בעיית רשת או שרת.',
    decode: 'לא ניתן היה להפעיל את המדיה הזו. ייתכן שהיא פגומה או שהדפדפן שלך לא תומך בפורמט שלה.',
    source: 'לא ניתן היה לטעון את המדיה הזו. ייתכן שהיא לא זמינה או שהדפדפן שלך לא תומך בפורמט שלה.',
    encrypted: 'לא ניתן היה להפעיל את המדיה הזו כי לא ניתן היה לפענח אותה.',
    unplayable: 'המדיה הזו אינה נתמכת על ידי הנגן.',
    title: 'משהו השתבש.',
    unexpected: 'אירעה שגיאה בלתי צפויה.',
  },
  common: {
    empty: '',
    ok: 'סגירה',
  },
  menu: {
    settings: 'הגדרות',
    quality: 'איכות',
    audio: 'שמע',
    default: 'ברירת מחדל',
    speed: 'מהירות',
    captions: 'כתוביות',
    playbackRate: 'מהירות ההפעלה',
    customRate: 'התאמה אישית, {rate}',
    back: 'חזרה',
    off: 'כבוי',
    auto: 'אוטומטי',
    autoWithLabel: 'אוטומטי ({label})',
    subtitles: 'כתוביות',
    loop: 'לולאה',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
