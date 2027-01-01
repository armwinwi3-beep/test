// วันครบกำหนดของบิล และยอดที่ต้องเก็บต่อวันให้ทันทุกใบ
// วันครบกำหนดเป็นข้อความ "YYYY-MM-DD" ตามวันในเครื่องผู้ใช้
const pad = n => String(n).padStart(2, '0')
export const isoDay = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const dayNumber = iso => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000
}

// บิลทุกใบที่ต้องจ่ายไม่เกินวันใดวันหนึ่ง ต้องมีเงินพอภายในวันนั้น (นับวันเริ่มด้วย)
// จึงคิดยอดต่อวันของทุกวันครบกำหนด แล้วใช้วันที่ต้องเก็บหนักที่สุด
// บิลที่ไม่ตั้งวันนับถึง monthEnd ส่วนบิลที่เลยกำหนดต้องใช้เงินวันนี้
export function savingPlan(unpaid, balance, from, monthEnd) {
  const start = isoDay(from)
  const owed = new Map()
  for (const bill of unpaid) {
    const due = bill.due_date || monthEnd
    const day = due < start ? start : due
    owed.set(day, (owed.get(day) || 0) + bill.amount)
  }
  let best = { perDay: 0, need: 0, until: null, days: 0 }
  let total = 0
  for (const day of [...owed.keys()].sort()) {
    total += owed.get(day)
    const need = total - balance
    const days = dayNumber(day) - dayNumber(start) + 1
    if (need / days > best.perDay) best = { perDay: need / days, need, until: day, days }
  }
  return best
}

export function dueLabel(due, today) {
  if (!due) return null
  const left = dayNumber(due) - dayNumber(isoDay(today))
  if (left < 0) return { text: `เลยกำหนด ${-left} วัน`, late: true }
  if (left === 0) return { text: 'วันนี้', late: true }
  return { text: left === 1 ? 'พรุ่งนี้' : `อีก ${left} วัน`, late: false }
}

export const sortByDue = bills =>
  [...bills].sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))

// ยอดที่ต้องเก็บของบิลแต่ละใบ: เงินที่มีจ่ายใบที่ครบกำหนดก่อน ส่วนที่ขาดหารด้วยวันที่เหลือของใบนั้น
export function billShares(unpaid, balance, from, monthEnd) {
  const start = isoDay(from)
  const shares = new Map()
  let left = Math.max(0, balance)
  const queue = unpaid.map(bill => ({ bill, due: bill.due_date || monthEnd })).sort((a, b) => a.due.localeCompare(b.due))
  for (const { bill, due } of queue) {
    const short = Math.max(0, bill.amount - left)
    left = Math.max(0, left - bill.amount)
    const days = Math.max(1, dayNumber(due) - dayNumber(start) + 1)
    shares.set(bill.id, { short, days, perDay: short / days })
  }
  return shares
}
