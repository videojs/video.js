import type { Translations } from '../params';

export default {
  buttons: {
    play: 'चलाएँ',
    pause: 'रोकें',
    replay: 'फिर से चलाएँ',
    mute: 'म्यूट करें',
    unmute: 'अनम्यूट करें',
  },
  seek: {
    forward: '{seconds} सेकंड आगे बढ़ें',
    backward: '{seconds} सेकंड पीछे जाएँ',
  },
  fullscreen: {
    enter: 'पूर्ण स्क्रीन',
    exit: 'पूर्ण स्क्रीन से बाहर निकलें',
  },
  captions: {
    enable: 'कैप्शन चालू करें',
    disable: 'कैप्शन बंद करें',
  },
  pip: {
    enter: 'पिक्चर में पिक्चर चालू करें',
    exit: 'पिक्चर में पिक्चर बंद करें',
  },
  loop: {
    enable: 'लूप चालू करें',
    disable: 'लूप बंद करें',
  },
  controls: {
    show: 'नियंत्रण दिखाएँ',
    hide: 'नियंत्रण छिपाएँ',
  },
  stats: {
    title: 'तकनीकी आँकड़े',
    show: 'तकनीकी आँकड़े दिखाएँ',
    hide: 'तकनीकी आँकड़े छिपाएँ',
  },
  live: {
    playing: 'लाइव चल रहा है',
    seekToEdge: 'लाइव पर जाएँ',
    badge: 'लाइव',
  },
  cast: {
    start: 'कास्टिंग शुरू करें',
    stop: 'कास्टिंग बंद करें',
    connecting: 'कनेक्ट हो रहा है',
  },
  airplay: {
    start: 'AirPlay शुरू करें',
    stop: 'AirPlay बंद करें',
  },
  slider: {
    seek: 'सीक करें',
  },
  time: {
    current: 'वर्तमान समय',
    duration: 'अवधि',
    remaining: 'शेष समय',
    elapsedSuffix: '{duration} बीता समय',
    durationSuffix: '{duration} अवधि',
    remainingSuffix: '{duration} शेष',
    showElapsed: '{time}, {duration}। बीता समय दिखाएँ।',
    showDuration: '{time}, {duration}। अवधि दिखाएँ।',
    showRemaining: '{time}, {duration}। शेष समय दिखाएँ।',
    position: '{duration} में से {current}',
    unknown: 'मीडिया लोड नहीं हुआ, समय अज्ञात है।',
  },
  playback: {
    rate: 'प्लेबैक दर, {rate}',
  },
  volume: {
    mutedValue: '{percent}, म्यूट',
    muted: 'म्यूट',
    label: 'वॉल्यूम',
    value: 'वॉल्यूम {value}',
  },
  status: {
    captionsOn: 'कैप्शन चालू',
    captionsOff: 'कैप्शन बंद',
    paused: 'रोका गया',
    playing: 'चल रहा है',
    fullscreen: 'पूर्ण स्क्रीन',
    pip: 'पिक्चर में पिक्चर',
    exitPip: 'पिक्चर में पिक्चर बंद हुआ',
    seekedTo: '{time} पर पहुँचा',
  },
  container: {
    label: 'मीडिया प्लेयर',
  },
  errors: {
    aborted: 'आपने मीडिया के पूरा होने से पहले ही उसे चलाना बंद कर दिया।',
    network: 'नेटवर्क या सर्वर की समस्या की वजह से यह मीडिया लोड नहीं हो सका।',
    decode: 'यह मीडिया चलाया नहीं जा सका। हो सकता है कि यह खराब हो या आपका ब्राउज़र इसके फ़ॉर्मैट के साथ काम न करता हो।',
    source: 'यह मीडिया लोड नहीं हो सका। हो सकता है कि यह उपलब्ध न हो या आपका ब्राउज़र इसके फ़ॉर्मैट के साथ काम न करता हो।',
    encrypted: 'यह मीडिया चलाया नहीं जा सका, क्योंकि इसे डिक्रिप्ट नहीं किया जा सका।',
    unplayable: 'यह मीडिया प्लेयर द्वारा समर्थित नहीं है।',
    title: 'कुछ गड़बड़ हुई।',
    unexpected: 'कोई अनपेक्षित त्रुटि हुई।',
  },
  common: {
    empty: '',
    ok: 'बंद करें',
  },
  menu: {
    settings: 'सेटिंग्स',
    quality: 'रेज़ोल्यूशन',
    audio: 'ऑडियो',
    default: 'डिफ़ॉल्ट',
    speed: 'स्पीड',
    captions: 'कैप्शन',
    playbackRate: 'प्लेबैक दर',
    customRate: 'कस्टम, {rate}',
    back: 'वापस',
    off: 'बंद',
    auto: 'ऑटो',
    autoWithLabel: 'ऑटो ({label})',
    subtitles: 'सबटाइटल',
    loop: 'लूप',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
