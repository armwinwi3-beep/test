// ลิงก์จาก rich menu ใน LINE เช่น https://liff.line.me/<LIFF ID>?open=expense
const TARGETS = ['expense', 'income', 'transfer', 'summary', 'calendar', 'debtors', 'bills']

export const linkTarget = (search) => {
  const params = new URLSearchParams(search)
  // เปิดนอกแอป LINE ลิงก์จะมาอยู่ใน liff.state แทน
  const state = params.get('liff.state') || ''
  const open = params.get('open') || new URLSearchParams(state.slice(state.indexOf('?') + 1)).get('open')
  return TARGETS.includes(open) ? open : ''
}
