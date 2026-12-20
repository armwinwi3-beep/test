import test from 'node:test'
import assert from 'node:assert/strict'
import { rubberBand, flingTarget, changedIds } from './motion.js'

test('rubber band resists more the further it is pulled and never passes its limit', () => {
  assert.equal(rubberBand(0, 140), 0)
  assert.ok(rubberBand(50, 140) < 50)
  assert.ok(rubberBand(200, 140) - rubberBand(100, 140) < rubberBand(100, 140))
  assert.ok(rubberBand(100000, 140) < 140)
  assert.equal(rubberBand(-80, 140), -rubberBand(80, 140))
})

test('a short quick flick counts, a short slow drag does not', () => {
  assert.equal(flingTarget(30, 0.9, 110), 1)
  assert.equal(flingTarget(-30, -0.9, 110), -1)
  assert.equal(flingTarget(30, 0.05, 110), 0)
  assert.equal(flingTarget(140, 0, 110), 1)
})

test('flicking back cancels a long drag without triggering the opposite way', () => {
  assert.equal(flingTarget(120, -0.9, 110), 0)
  assert.equal(flingTarget(40, -3, 110), 0)
})

test('changedIds finds only rows that were not there before', () => {
  assert.deepEqual([...changedIds([{ id: 1 }, { id: 2 }], [{ id: 1 }, { id: '2' }, { id: 3 }])], ['3'])
})
