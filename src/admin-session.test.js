import test from 'node:test'
import assert from 'node:assert/strict'
import { loadAdminSession, saveAdminSession, clearAdminSession } from './admin-session.js'

const memory = () => {
  const data = new Map()
  const store = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }
  return { data, storage: () => store }
}

test('a saved session is returned until it expires, then removed', () => {
  const { data, storage } = memory()
  saveAdminSession(storage, 'tok', 100)
  assert.equal(loadAdminSession(storage, 99_000), 'tok')
  assert.equal(loadAdminSession(storage, 100_000), '')
  assert.equal(data.size, 0)
})

test('clearing forgets the device', () => {
  const { storage } = memory()
  saveAdminSession(storage, 'tok', 100)
  clearAdminSession(storage)
  assert.equal(loadAdminSession(storage, 0), '')
})

test('damaged or blocked storage means no session, not a crash', () => {
  const { data, storage } = memory()
  data.set('admin-session', '{oops')
  assert.equal(loadAdminSession(storage, 0), '')
  const blocked = () => { throw new Error('SecurityError') }
  assert.equal(loadAdminSession(blocked), '')
  saveAdminSession(blocked, 'tok', 1)
})
