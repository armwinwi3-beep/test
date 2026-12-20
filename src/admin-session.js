// จำเครื่องแอดมิน: เก็บโทเคนที่เซิร์ฟเวอร์เซ็นให้ (ไม่เก็บ PIN) ไว้ในเครื่องนี้จนหมดอายุ
const KEY = 'admin-session'

export const loadAdminSession = (storage, now = Date.now()) => {
  try {
    const saved = JSON.parse(storage().getItem(KEY))
    if (typeof saved?.session === 'string' && saved.session && saved.expires * 1000 > now) return saved.session
  } catch { /* ไม่มีของเดิม หรือเบราว์เซอร์ปิดการเก็บข้อมูล */ }
  clearAdminSession(storage)
  return ''
}

export const saveAdminSession = (storage, session, expires) => {
  try { storage().setItem(KEY, JSON.stringify({ session, expires })) } catch { /* จำไม่ได้ ก็ใส่ PIN ครั้งหน้า */ }
}

export const clearAdminSession = (storage) => {
  try { storage().removeItem(KEY) } catch { /* ไม่มีอะไรให้ลบ */ }
}
