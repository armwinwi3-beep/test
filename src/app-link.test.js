import test from 'node:test'
import assert from 'node:assert/strict'
import { linkTarget } from './app-link.js'

test('reads the page a menu button asks for', () => {
  assert.equal(linkTarget('?open=expense'), 'expense')
  assert.equal(linkTarget('?liff.state=%3Fopen%3Dbills'), 'bills')
})

test('anything else opens the normal home page', () => {
  for (const search of ['', '?open=admin', '?open=', '?liff.state=', '?code=x&state=y']) assert.equal(linkTarget(search), '')
})
