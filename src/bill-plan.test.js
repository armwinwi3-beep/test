import test from 'node:test'
import assert from 'node:assert/strict'
import { savingPlan, billShares, dueLabel, sortByDue, isoDay } from './bill-plan.js'

const jan = day => new Date(2027, 0, day, 15, 30)
const END = '2027-01-31'
const bill = (amount, due_date = null) => ({ amount, due_date })

test('the earliest tight deadline sets the daily amount', () => {
  const plan = savingPlan([bill(1500, '2027-01-25'), bill(3000, '2027-01-05')], 1000, jan(1), END)
  assert.deepEqual(plan, { perDay: 400, need: 2000, until: '2027-01-05', days: 5 })
})
test('a later deadline wins when it is the tighter one', () => {
  const plan = savingPlan([bill(1000, '2027-01-05'), bill(9000, '2027-01-10')], 1000, jan(1), END)
  assert.deepEqual(plan, { perDay: 900, need: 9000, until: '2027-01-10', days: 10 })
})
test('bills without a date are due at month end', () => {
  assert.deepEqual(savingPlan([bill(3100)], 0, jan(1), END), { perDay: 100, need: 3100, until: END, days: 31 })
})
test('overdue and due-today bills need the money today', () => {
  const plan = savingPlan([bill(200, '2026-12-20'), bill(100, '2027-01-08')], 0, jan(8), END)
  assert.deepEqual(plan, { perDay: 300, need: 300, until: '2027-01-08', days: 1 })
})
test('deadlines can be in a later month or year', () => {
  assert.equal(savingPlan([bill(330, '2027-02-02')], 0, jan(1), END).days, 33)
  assert.equal(savingPlan([bill(300, '2027-01-02')], 0, new Date(2026, 11, 31), '2026-12-31').perDay, 100)
})
test('nothing to save when the balance covers it, or there are no bills', () => {
  assert.equal(savingPlan([bill(100, '2027-01-05')], 100, jan(1), END).perDay, 0)
  assert.equal(savingPlan([], -50, jan(1), END).perDay, 0)
})
test('labels', () => {
  assert.deepEqual(dueLabel('2027-01-05', jan(1)), { text: 'อีก 4 วัน', late: false })
  assert.deepEqual(dueLabel('2027-01-02', jan(1)), { text: 'พรุ่งนี้', late: false })
  assert.deepEqual(dueLabel('2027-01-01', jan(1)), { text: 'วันนี้', late: true })
  assert.deepEqual(dueLabel('2026-12-30', jan(1)), { text: 'เลยกำหนด 2 วัน', late: true })
  assert.equal(dueLabel(null, jan(1)), null)
})
test('bills are sorted by due date, undated last in their original order', () => {
  const list = [{ id: 1 }, { id: 2, due_date: '2027-01-09' }, { id: 3 }, { id: 4, due_date: '2027-01-02' }]
  assert.deepEqual(sortByDue(list).map(b => b.id), [4, 2, 1, 3])
})
test('isoDay uses the local day', () => assert.equal(isoDay(jan(3)), '2027-01-03'))
test('each bill gets its own daily amount; money in hand pays the earliest first', () => {
  const shares = billShares([{ id: 2, ...bill(1500, '2027-01-25') }, { id: 1, ...bill(3000, '2027-01-05') }], 1000, jan(1), END)
  assert.deepEqual(shares.get(1), { short: 2000, days: 5, perDay: 400 })
  assert.deepEqual(shares.get(2), { short: 1500, days: 25, perDay: 60 })
})
test('a covered bill needs nothing; undated counts to month end; overdue needs it all today', () => {
  const shares = billShares([{ id: 1, ...bill(310) }, { id: 2, ...bill(200, '2026-12-20') }, { id: 3, ...bill(50, '2027-02-10') }], 200, jan(1), END)
  assert.deepEqual(shares.get(2), { short: 0, days: 1, perDay: 0 })
  assert.deepEqual(shares.get(1), { short: 310, days: 31, perDay: 10 })
  assert.equal(shares.get(3).days, 41)
  assert.deepEqual(billShares([{ id: 9, ...bill(200, '2026-12-20') }], -70, jan(1), END).get(9), { short: 200, days: 1, perDay: 200 })
})
