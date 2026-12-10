import type { Translations } from '../params';

export default {
  buttons: {
    play: 'Atskaņot',
    pause: 'Pauzēt',
    replay: 'Atkārtot',
    mute: 'Izslēgt skaņu',
    unmute: 'Ieslēgt skaņu',
  },
  seek: {
    forward: 'Pārtīt uz priekšu {seconds} sek.',
    backward: 'Pārtīt atpakaļ {seconds} sek.',
  },
  fullscreen: {
    enter: 'Pilnekrāna režīms',
    exit: 'Iziet no pilnekrāna režīma',
  },
  captions: {
    enable: 'Ieslēgt subtitrus',
    disable: 'Izslēgt subtitrus',
  },
  pip: {
    enter: 'Attēls attēlā',
    exit: 'Iziet no režīma “Attēls attēlā”',
  },
  loop: {
    enable: 'Ieslēgt atkārtošanu',
    disable: 'Izslēgt atkārtošanu',
  },
  controls: {
    show: 'Rādīt vadīklas',
    hide: 'Paslēpt vadīklas',
  },
  stats: {
    title: 'Detalizēta statistika',
    show: 'Rādīt detalizētu statistiku',
    hide: 'Paslēpt detalizētu statistiku',
  },
  live: {
    playing: 'Notiek tiešraide',
    seekToEdge: 'Pāriet uz tiešraidi',
    badge: 'Tiešraide',
  },
  cast: {
    start: 'Sākt apraidi',
    stop: 'Apturēt apraidi',
    connecting: 'Savienošanās',
  },
  airplay: {
    start: 'Sākt AirPlay',
    stop: 'Apturēt AirPlay',
  },
  slider: {
    seek: 'Pārtīt',
  },
  time: {
    current: 'Pašreizējais laiks',
    duration: 'Ilgums',
    remaining: 'Atlikušais laiks',
    elapsedSuffix: '{duration} pagājušā laika',
    durationSuffix: '{duration} ilgums',
    remainingSuffix: 'Atlicis {duration}',
    showElapsed: '{time}, {duration}. Rādīt pagājušo laiku.',
    showDuration: '{time}, {duration}. Rādīt ilgumu.',
    showRemaining: '{time}, {duration}. Rādīt atlikušo laiku.',
    position: '{current} / {duration}',
    unknown: 'Multivide nav ielādēta, laiks nav zināms.',
  },
  playback: {
    rate: 'Atskaņošanas ātrums, {rate}',
  },
  volume: {
    mutedValue: '{percent}, skaņa izslēgta',
    muted: 'Skaņa izslēgta',
    label: 'Skaļums',
    value: 'Skaļums {value}',
  },
  status: {
    captionsOn: 'Subtitri ieslēgti',
    captionsOff: 'Subtitri izslēgti',
    paused: 'Pauzēts',
    playing: 'Atskaņo',
    fullscreen: 'Pilnekrāna režīms',
    pip: 'Attēls attēlā',
    exitPip: 'Režīms “Attēls attēlā” izslēgts',
    seekedTo: 'Pārtīts: {time}',
  },
  container: {
    label: 'Multivides atskaņotājs',
  },
  errors: {
    aborted: 'Jūs apturējāt multivides atskaņošanu pirms tās beigām.',
    network: 'Šo multividi nevarēja ielādēt tīkla vai servera problēmas dēļ.',
    decode: 'Šo multividi nevarēja atskaņot. Iespējams, tā ir bojāta vai pārlūkprogramma neatbalsta tās formātu.',
    source: 'Šo multividi nevarēja ielādēt. Iespējams, tā nav pieejama vai pārlūkprogramma neatbalsta tās formātu.',
    encrypted: 'Šo multividi nevarēja atskaņot, jo to nevarēja atšifrēt.',
    unplayable: 'Atskaņotājs neatbalsta šo multividi.',
    title: 'Kaut kas nogāja greizi.',
    unexpected: 'Radās neparedzēta kļūda.',
  },
  common: {
    empty: '',
    ok: 'Aizvērt',
  },
  menu: {
    settings: 'Iestatījumi',
    quality: 'Kvalitāte',
    audio: 'Audio ieraksts',
    default: 'Noklusējums',
    speed: 'Ātrums',
    captions: 'Subtitri',
    playbackRate: 'Atskaņošanas ātrums',
    customRate: 'Pielāgots, {rate}',
    back: 'Atpakaļ',
    off: 'Izslēgts',
    auto: 'Automātiski',
    autoWithLabel: 'Automātiski ({label})',
    subtitles: 'Subtitri',
    loop: 'Atkārtot',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
