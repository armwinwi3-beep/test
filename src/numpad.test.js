import test from 'node:test'
import assert from 'node:assert/strict'
import { pressKey, cleanTyped, groupDigits } from './numpad.js'

const type = (keys, options) => keys.reduce((value, key) => pressKey(value, key, options), '')

test('digits, decimal point and backspace build a money value', () => {
  assert.equal(type(['1', '2', '5', '.', '5']), '125.5')
  assert.equal(type(['1', '2', 'back']), '1')
  assert.equal(type(['back']), '')
})

test('at most two decimals and one point', () => {
  assert.equal(type(['9', '.', '9', '9', '9']), '9.99')
  assert.equal(type(['9', '.', '.', '5']), '9.5')
})

test('a point first becomes 0. and a leading zero is replaced', () => {
  assert.equal(type(['.', '5']), '0.5')
  assert.equal(type(['0', '7']), '7')
  assert.equal(type(['0', '.', '7']), '0.7')
})

test('whole numbers only when decimals is 0, and a digit limit', () => {
  assert.equal(type(['1', '.', '5'], { decimals: 0 }), '15')
  assert.equal(type(['1', '2', '3'], { decimals: 0, maxDigits: 2 }), '12')
  assert.equal(type(['1', '2', '3', '4'], { maxDigits: 4 }), '1234')
})

test('typed or pasted text is cleaned to what the pad allows', () => {
  assert.equal(cleanTyped('1,250.505'), '1250.50')
  assert.equal(cleanTyped('abc'), '')
  assert.equal(cleanTyped('12.5', { decimals: 0 }), '125')
})

test('large values are shown with thousands separators', () => {
  assert.equal(groupDigits('1250000.5'), '1,250,000.5')
  assert.equal(groupDigits('999'), '999')
  assert.equal(groupDigits(''), '')
})
