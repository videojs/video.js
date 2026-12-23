import type { Translations } from '../params';

export default {
  buttons: {
    play: 'प्ले करा',
    pause: 'थांबवा',
    replay: 'पुन्हा प्ले करा',
    mute: 'म्यूट करा',
    unmute: 'अनम्यूट करा',
  },
  seek: {
    forward: '{seconds} सेकंद पुढे जा',
    backward: '{seconds} सेकंद मागे जा',
  },
  fullscreen: {
    enter: 'फुल स्क्रीन',
    exit: 'फुल स्क्रीनमधून बाहेर पडा',
  },
  captions: {
    enable: 'कॅप्शन सुरू करा',
    disable: 'कॅप्शन बंद करा',
  },
  pip: {
    enter: 'पिक्चर-इन-पिक्चर सुरू करा',
    exit: 'पिक्चर-इन-पिक्चर बंद करा',
  },
  loop: {
    enable: 'लूप सुरू करा',
    disable: 'लूप बंद करा',
  },
  controls: {
    show: 'कंट्रोल्स दाखवा',
    hide: 'कंट्रोल्स लपवा',
  },
  stats: {
    title: 'तपशीलवार आकडेवारी',
    show: 'तपशीलवार आकडेवारी दाखवा',
    hide: 'तपशीलवार आकडेवारी लपवा',
  },
  live: {
    playing: 'थेट प्रसारण सुरू आहे',
    seekToEdge: 'थेट प्रसारणाकडे जा',
    badge: 'थेट प्रसारण',
  },
  cast: {
    start: 'कास्टिंग सुरू करा',
    stop: 'कास्टिंग थांबवा',
    connecting: 'कनेक्ट होत आहे',
  },
  airplay: {
    start: 'AirPlay सुरू करा',
    stop: 'AirPlay थांबवा',
  },
  slider: {
    seek: 'सीक करा',
  },
  time: {
    current: 'वर्तमान वेळ',
    duration: 'कालावधी',
    remaining: 'उरलेला वेळ',
    elapsedSuffix: '{duration} गेलेला वेळ',
    durationSuffix: '{duration} कालावधी',
    remainingSuffix: '{duration} उरलेला वेळ',
    showElapsed: '{time}, {duration}. गेलेला वेळ दाखवा.',
    showDuration: '{time}, {duration}. कालावधी दाखवा.',
    showRemaining: '{time}, {duration}. उरलेला वेळ दाखवा.',
    position: '{duration} पैकी {current}',
    unknown: 'मीडिया लोड झालेला नाही, वेळ अज्ञात आहे.',
  },
  playback: {
    rate: 'प्लेबॅक दर, {rate}',
  },
  volume: {
    mutedValue: '{percent}, म्यूट केलेले',
    muted: 'म्यूट केलेले',
    label: 'आवाज',
    value: 'आवाज {value}',
  },
  status: {
    captionsOn: 'कॅप्शन सुरू',
    captionsOff: 'कॅप्शन बंद',
    paused: 'थांबवले',
    playing: 'प्ले होत आहे',
    fullscreen: 'फुल स्क्रीन',
    pip: 'पिक्चर-इन-पिक्चर',
    exitPip: 'पिक्चर-इन-पिक्चर बंद झाले',
    seekedTo: '{time} वर पोहोचले',
  },
  container: {
    label: 'मीडिया प्लेयर',
  },
  errors: {
    aborted: 'मीडिया संपण्यापूर्वीच तुम्ही प्लेबॅक थांबवला.',
    network: 'नेटवर्क किंवा सर्व्हरच्या समस्येमुळे हा मीडिया लोड करता आला नाही.',
    decode: 'हा मीडिया प्ले करता आला नाही. तो खराब झालेला असू शकतो किंवा तुमच्या ब्राउझरमध्ये त्याचा फॉरमॅट समर्थित नसेल.',
    source: 'हा मीडिया लोड करता आला नाही. तो उपलब्ध नसेल किंवा तुमच्या ब्राउझरमध्ये त्याचा फॉरमॅट समर्थित नसेल.',
    encrypted: 'हा मीडिया डिक्रिप्ट करता आला नाही, त्यामुळे तो प्ले करता आला नाही.',
    unplayable: 'हे मीडिया प्लेयरद्वारे समर्थित नाही.',
    title: 'काहीतरी चुकले.',
    unexpected: 'अनपेक्षित त्रुटी आली.',
  },
  common: {
    empty: '',
    ok: 'बंद करा',
  },
  menu: {
    settings: 'सेटिंग्ज',
    quality: 'गुणवत्ता',
    audio: 'ऑडिओ',
    default: 'डीफॉल्ट',
    speed: 'वेग',
    captions: 'कॅप्शन',
    playbackRate: 'प्लेबॅक दर',
    customRate: 'कस्टम, {rate}',
    back: 'मागे',
    off: 'बंद',
    auto: 'स्वयंचलित',
    autoWithLabel: 'स्वयंचलित ({label})',
    subtitles: 'उपशीर्षके',
    loop: 'लूप',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
