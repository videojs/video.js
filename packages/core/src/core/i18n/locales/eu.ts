import type { Translations } from '../params';

export default {
  buttons: {
    play: 'Hasi',
    pause: 'Gelditu',
    replay: 'Berriz hasi',
    mute: 'Ixildu',
    unmute: 'Soinua jarri',
  },
  seek: {
    forward: 'Joan aurrera {seconds} segundo',
    backward: 'Joan atzera {seconds} segundo',
  },
  fullscreen: {
    enter: 'Pantaila osoa',
    exit: 'Irten pantaila osotik',
  },
  captions: {
    enable: 'Aktibatu azpitituluak',
    disable: 'Desaktibatu azpitituluak',
  },
  pip: {
    enter: 'Irudiz-irudi',
    exit: 'Irten irudiz-irudiztik',
  },
  loop: {
    enable: 'Aktibatu begizta',
    disable: 'Desaktibatu begizta',
  },
  controls: {
    show: 'Erakutsi kontrolak',
    hide: 'Ezkutatu kontrolak',
  },
  stats: {
    title: 'Estatistika aurreratuak',
    show: 'Erakutsi estatistika aurreratuak',
    hide: 'Ezkutatu estatistika aurreratuak',
  },
  live: {
    playing: 'Zuzenean erreproduzitzen',
    seekToEdge: 'Zuzeneko ertzeraino joan',
    badge: 'Zuzenean',
  },
  cast: {
    start: 'Hasi emankizuna',
    stop: 'Gelditu emankizuna',
    connecting: 'Konektatzen',
  },
  airplay: {
    start: 'Hasi AirPlay',
    stop: 'Gelditu AirPlay',
  },
  slider: {
    seek: 'Bilatu',
  },
  time: {
    current: 'Uneko denbora',
    duration: 'Iraupena',
    remaining: 'Gelditzen den denbora',
    elapsedSuffix: '{duration} igarotako denbora',
    durationSuffix: '{duration} iraupena',
    remainingSuffix: 'Geratzen den {duration}',
    showElapsed: '{time}, {duration}. Erakutsi igarotako denbora.',
    showDuration: '{time}, {duration}. Erakutsi iraupena.',
    showRemaining: '{time}, {duration}. Erakutsi geratzen den denbora.',
    position: '{current} / {duration}',
    unknown: 'Multimedia ez da kargatu, ordu ezezaguna.',
  },
  playback: {
    rate: 'Erreprodukzio-abiadura, {rate}',
  },
  volume: {
    mutedValue: '{percent}, isilarazia',
    muted: 'Isilarazia',
    label: 'Bolumena',
    value: 'Bolumena {value}',
  },
  status: {
    captionsOn: 'Oharrak aktibo',
    captionsOff: 'Oharrak ez aktibo',
    paused: 'Geldituta',
    playing: 'Erreproduzitzen',
    fullscreen: 'Pantaila osoa',
    pip: 'Irudiz irudi',
    exitPip: 'Irten irudiz irudiztik',
    seekedTo: '{time} denborara jauzi egin da',
  },
  container: {
    label: 'Multimedia-erreproduzitzailea',
  },
  errors: {
    aborted: 'Bertan behera utzi duzu',
    network: 'Sare errore batek deskargak huts egitea eragin du.',
    decode:
      'Bertan behera gelditu da fitxategia ondo ez dagoelako edo zure nabigatzailean erabili ezin diren ezaugarriak dituelako.',
    source:
      'Media ezin izan da kargatu, zerbitzariak edo sareak huts egin duelako edo formatu horretako media erabili ezin delako.',
    encrypted: 'Media zifratuta dago eta ez ditugu beharrezko gakoak.',
    unplayable: 'Erreproduzitzaileak ez du media hau onartzen.',
    title: 'Zerbait gaizki joan da.',
    unexpected: 'Errore bat gertatu da. Saiatu berriro.',
  },
  common: {
    empty: '',
    ok: 'Itxi',
  },
  menu: {
    settings: 'Ezarpenak',
    quality: 'Kalitatea',
    audio: 'Audioa',
    default: 'Lehenetsia',
    speed: 'Abiadura',
    captions: 'Azpitituluak',
    playbackRate: 'Erreprodukzio-abiadura',
    customRate: 'Pertsonalizatua, {rate}',
    back: 'Atzera',
    off: 'Desaktibatuta',
    auto: 'Automatikoa',
    autoWithLabel: 'Automatikoa ({label})',
    subtitles: 'Azpitituluak',
    loop: 'Begizta',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
