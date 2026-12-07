import type { Translations } from '../params';

export default {
  buttons: {
    play: 'Відтворити',
    pause: 'Призупинити',
    replay: 'Відтворити знову',
    mute: 'Вимкнути звук',
    unmute: 'Увімкнути звук',
  },
  seek: {
    forward: 'Перемотати вперед на {seconds} с',
    backward: 'Перемотати назад на {seconds} с',
  },
  fullscreen: {
    enter: 'Повноекранний режим',
    exit: 'Вийти з повноекранного режиму',
  },
  captions: {
    enable: 'Увімкнути субтитри',
    disable: 'Вимкнути субтитри',
  },
  pip: {
    enter: 'Картинка в картинці',
    exit: 'Вийти з режиму «картинка в картинці»',
  },
  loop: {
    enable: 'Увімкнути повтор',
    disable: 'Вимкнути повтор',
  },
  controls: {
    show: 'Показати керувальники',
    hide: 'Сховати керувальники',
  },
  live: {
    playing: 'Прямий ефір',
    seekToEdge: 'Перейти до прямого ефіру',
    badge: 'Наживо',
  },
  cast: {
    start: 'Почати трансляцію',
    stop: 'Зупинити трансляцію',
    connecting: 'Підключення',
  },
  airplay: {
    start: 'Запустити AirPlay',
    stop: 'Зупинити AirPlay',
  },
  slider: {
    seek: 'Перемотка',
  },
  time: {
    current: 'Поточний час',
    duration: 'Тривалість',
    remaining: 'Час, що залишився',
    elapsedSuffix: '{duration} минулого часу',
    durationSuffix: 'Тривалість {duration}',
    remainingSuffix: 'Залишилось {duration}',
    showElapsed: 'Показати минулий час, {duration}.',
    showDuration: 'Показати тривалість, {duration}.',
    showRemaining: 'Показати час, що залишився, {duration}.',
    toggleElapsed: 'Перемикання між минулим часом і часом, що залишився.',
    toggleDuration: 'Перемикання між тривалістю і часом, що залишився.',
    position: '{current} / {duration}',
    unknown: 'Медіафайл не завантажено, час невідомий.',
  },
  playback: {
    rate: 'Швидкість відтворення, {rate}',
  },
  volume: {
    mutedValue: '{percent}, звук вимкнено',
    muted: 'Звук вимкнено',
    label: 'Гучність',
    value: 'Гучність {value}',
  },
  status: {
    captionsOn: 'Субтитри увімкнено',
    captionsOff: 'Субтитри вимкнено',
    paused: 'На паузі',
    playing: 'Відтворення',
    fullscreen: 'Повноекранний режим',
    pip: 'Картинка в картинці',
    exitPip: 'Режим «картинка в картинці» вимкнено',
    seekedTo: 'Перехід до позначки {time}',
  },
  container: {
    label: 'Медіапрогравач',
  },
  errors: {
    aborted: 'Ви зупинили відтворення медіафайлу до його завершення.',
    network: 'Не вдалося завантажити цей медіафайл через проблему з мережею або сервером.',
    decode: 'Не вдалося відтворити цей медіафайл. Можливо, він пошкоджений або ваш браузер не підтримує його формат.',
    source: 'Не вдалося завантажити цей медіафайл. Можливо, він недоступний або ваш браузер не підтримує його формат.',
    encrypted: 'Не вдалося відтворити цей медіафайл, оскільки його не вдалося розшифрувати.',
    unplayable: 'Цей медіафайл не підтримується програвачем.',
    title: 'Щось пішло не так.',
    unexpected: 'Сталася неочікувана помилка.',
  },
  common: {
    empty: '',
    ok: 'Закрити',
  },
  menu: {
    settings: 'Налаштування',
    quality: 'Якість',
    audio: 'Аудіо',
    default: 'За умовчанням',
    speed: 'Швидкість',
    captions: 'Субтитри',
    playbackRate: 'Швидкість відтворення',
    customRate: 'Інша, {rate}',
    back: 'Назад',
    off: 'Вимкнено',
    auto: 'Авто',
    autoWithLabel: 'Авто ({label})',
    subtitles: 'Субтитри',
    loop: 'Повтор',
  },
} as const satisfies Translations;
