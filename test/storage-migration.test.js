import test from 'node:test'
import assert from 'node:assert/strict'
import { migrateStorageKeys } from '../src/storage-migration.js'

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    get length() { return map.size },
    key(i) { return [...map.keys()][i] ?? null },
    getItem(k) { return map.has(k) ? map.get(k) : null },
    setItem(k, v) { map.set(k, String(v)) },
    removeItem(k) { map.delete(k) },
  }
}

test('migrates electralab keys to ohmiwatt and removes the old keys', () => {
  const storage = fakeStorage({
    'electralab-progress': '{"records":[]}',
    'electralab-settings': '{"speechRate":1}',
    'unrelated-key': 'leave me',
  })
  const count = migrateStorageKeys(storage)
  assert.equal(count, 2)
  assert.equal(storage.getItem('ohmiwatt-progress'), '{"records":[]}')
  assert.equal(storage.getItem('ohmiwatt-settings'), '{"speechRate":1}')
  assert.equal(storage.getItem('electralab-progress'), null)
  assert.equal(storage.getItem('unrelated-key'), 'leave me')
})

test('does not overwrite an existing ohmiwatt key', () => {
  const storage = fakeStorage({
    'electralab-progress': 'old',
    'ohmiwatt-progress': 'new',
  })
  migrateStorageKeys(storage)
  assert.equal(storage.getItem('ohmiwatt-progress'), 'new')
  assert.equal(storage.getItem('electralab-progress'), null)
})

test('is a no-op when no legacy keys exist', () => {
  const storage = fakeStorage({ 'ohmiwatt-progress': 'x' })
  assert.equal(migrateStorageKeys(storage), 0)
  assert.equal(storage.length, 1)
})
