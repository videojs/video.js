import type { Translations } from '../params';

export default {
  buttons: {
    play: '播放',
    pause: '暫停',
    replay: '重播',
    mute: '靜音',
    unmute: '取消靜音',
  },
  seek: {
    forward: '快轉 {seconds} 秒',
    backward: '倒轉 {seconds} 秒',
  },
  fullscreen: {
    enter: '全螢幕',
    exit: '退出全螢幕',
  },
  captions: {
    enable: '開啟字幕',
    disable: '關閉字幕',
  },
  pip: {
    enter: '子母畫面',
    exit: '離開子母畫面',
  },
  loop: {
    enable: '開啟循環播放',
    disable: '關閉循環播放',
  },
  controls: {
    show: '顯示控制按鈕',
    hide: '隱藏控制按鈕',
  },
  stats: {
    title: '詳細統計資料',
    show: '顯示詳細統計資料',
    hide: '隱藏詳細統計資料',
  },
  live: {
    playing: '正在直播',
    seekToEdge: '跳轉至直播',
    badge: '直播',
  },
  cast: {
    start: '開始投放',
    stop: '停止投放',
    connecting: '連線中',
  },
  airplay: {
    start: '啟動 AirPlay',
    stop: '停止 AirPlay',
  },
  slider: {
    seek: '定位',
  },
  time: {
    current: '目前時間',
    duration: '總時長',
    remaining: '剩餘時間',
    elapsedSuffix: '已播放時間 {duration}',
    durationSuffix: '時長 {duration}',
    remainingSuffix: '剩餘 {duration}',
    showElapsed: '{time}，{duration}。顯示已播放時間。',
    showDuration: '{time}，{duration}。顯示時長。',
    showRemaining: '{time}，{duration}。顯示剩餘時間。',
    position: '{current}，總時長 {duration}',
    unknown: '媒體未載入，時間未知。',
  },
  playback: {
    rate: '播放速率，{rate}',
  },
  volume: {
    mutedValue: '{percent}，已靜音',
    muted: '已靜音',
    label: '音量',
    value: '音量 {value}',
  },
  status: {
    captionsOn: '字幕已開啟',
    captionsOff: '字幕已關閉',
    paused: '已暫停',
    playing: '正在播放',
    fullscreen: '全螢幕',
    pip: '子母畫面',
    exitPip: '離開子母畫面',
    seekedTo: '已跳轉至 {time}',
  },
  container: {
    label: '媒體播放器',
  },
  errors: {
    aborted: '您在媒體播放完成前停止了播放。',
    network: '由於網路或伺服器問題，無法載入此媒體。',
    decode: '無法播放此媒體。檔案可能已損毀，或您的瀏覽器可能不支援其格式。',
    source: '無法載入此媒體。媒體可能無法使用，或您的瀏覽器可能不支援其格式。',
    encrypted: '無法播放此媒體，因為無法解密。',
    unplayable: '播放器不支援此媒體。',
    title: '發生問題。',
    unexpected: '發生非預期的錯誤。',
  },
  common: {
    empty: '',
    ok: '關閉',
  },
  menu: {
    settings: '設定',
    quality: '畫質',
    audio: '音訊',
    default: '預設',
    speed: '速度',
    captions: '字幕',
    playbackRate: '播放速率',
    customRate: '自訂，{rate}',
    back: '返回',
    off: '關閉',
    auto: '自動',
    autoWithLabel: '自動（{label}）',
    subtitles: '字幕',
    loop: '循環播放',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
