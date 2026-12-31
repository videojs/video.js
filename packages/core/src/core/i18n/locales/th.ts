import type { Translations } from '../params';

export default {
  buttons: {
    play: 'เล่น',
    pause: 'หยุดชั่วคราว',
    replay: 'เล่นซ้ำ',
    mute: 'ปิดเสียง',
    unmute: 'เปิดเสียง',
  },
  seek: {
    forward: 'กรอไปข้างหน้า {seconds} วินาที',
    backward: 'ย้อนกลับ {seconds} วินาที',
  },
  fullscreen: {
    enter: 'เต็มหน้าจอ',
    exit: 'ออกจากโหมดเต็มหน้าจอ',
  },
  captions: {
    enable: 'เปิดคำบรรยาย',
    disable: 'ปิดคำบรรยาย',
  },
  pip: {
    enter: 'ภาพซ้อนภาพ',
    exit: 'ออกจากภาพซ้อนภาพ',
  },
  loop: {
    enable: 'เปิดเล่นวนซ้ำ',
    disable: 'ปิดเล่นวนซ้ำ',
  },
  controls: {
    show: 'แสดงปุ่มควบคุม',
    hide: 'ซ่อนปุ่มควบคุม',
  },
  stats: {
    title: 'สถิติสำหรับผู้เชี่ยวชาญ',
    show: 'แสดงสถิติสำหรับผู้เชี่ยวชาญ',
    hide: 'ซ่อนสถิติสำหรับผู้เชี่ยวชาญ',
  },
  live: {
    playing: 'กำลังถ่ายทอดสด',
    seekToEdge: 'ไปยังจุดถ่ายทอดสด',
    badge: 'ถ่ายทอดสด',
  },
  cast: {
    start: 'เริ่มแคสต์',
    stop: 'หยุดแคสต์',
    connecting: 'กำลังเชื่อมต่อ',
  },
  airplay: {
    start: 'เริ่ม AirPlay',
    stop: 'หยุด AirPlay',
  },
  slider: {
    seek: 'แถบเลื่อนค้นหา',
  },
  time: {
    current: 'เวลาปัจจุบัน',
    duration: 'ระยะเวลา',
    remaining: 'เวลาที่เหลือ',
    elapsedSuffix: 'เวลาที่ผ่านไป {duration}',
    durationSuffix: 'ระยะเวลา {duration}',
    remainingSuffix: 'เหลือ {duration}',
    showElapsed: '{time} {duration} แสดงเวลาที่ผ่านไป',
    showDuration: '{time} {duration} แสดงระยะเวลา',
    showRemaining: '{time} {duration} แสดงเวลาที่เหลือ',
    position: '{current} จาก {duration}',
    unknown: 'ไม่ได้โหลดสื่อ ไม่ทราบเวลา',
  },
  playback: {
    rate: 'อัตราการเล่น {rate}',
  },
  volume: {
    mutedValue: '{percent}, ปิดเสียงแล้ว',
    muted: 'ปิดเสียงแล้ว',
    label: 'ระดับเสียง',
    value: 'ระดับเสียง {value}',
  },
  status: {
    captionsOn: 'คำบรรยายเปิดอยู่',
    captionsOff: 'คำบรรยายปิดอยู่',
    paused: 'หยุดชั่วคราวอยู่',
    playing: 'กำลังเล่น',
    fullscreen: 'เต็มหน้าจอ',
    pip: 'ภาพซ้อนภาพ',
    exitPip: 'ออกจากภาพซ้อนภาพแล้ว',
    seekedTo: 'เลื่อนไปที่ {time}',
  },
  container: {
    label: 'เครื่องเล่นสื่อ',
  },
  errors: {
    aborted: 'คุณหยุดเล่นสื่อก่อนที่จะเล่นจบ',
    network: 'ไม่สามารถโหลดสื่อนี้ได้เนื่องจากปัญหาของเครือข่ายหรือเซิร์ฟเวอร์',
    decode: 'ไม่สามารถเล่นสื่อนี้ได้ สื่ออาจเสียหายหรือเบราว์เซอร์ของคุณอาจไม่รองรับรูปแบบของสื่อ',
    source: 'ไม่สามารถโหลดสื่อนี้ได้ สื่ออาจไม่พร้อมใช้งานหรือเบราว์เซอร์ของคุณอาจไม่รองรับรูปแบบของสื่อ',
    encrypted: 'ไม่สามารถเล่นสื่อนี้ได้เนื่องจากไม่สามารถถอดรหัสได้',
    unplayable: 'เครื่องเล่นสื่อไม่รองรับสื่อนี้',
    title: 'เกิดข้อผิดพลาด',
    unexpected: 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
  },
  common: {
    empty: '',
    ok: 'ปิด',
  },
  menu: {
    settings: 'การตั้งค่า',
    quality: 'คุณภาพ',
    audio: 'เสียง',
    default: 'ค่าเริ่มต้น',
    speed: 'ความเร็ว',
    captions: 'คำบรรยาย',
    playbackRate: 'อัตราการเล่น',
    customRate: 'กำหนดเอง {rate}',
    back: 'กลับ',
    off: 'ปิด',
    auto: 'อัตโนมัติ',
    autoWithLabel: 'อัตโนมัติ ({label})',
    subtitles: 'คำบรรยาย',
    loop: 'เล่นวนซ้ำ',
    feedback: 'Send feedback',
  },
} as const satisfies Translations;
