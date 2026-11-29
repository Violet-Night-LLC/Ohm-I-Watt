// One-time rename migration: copy electralab-* keys to ohmiwatt-* so existing
// users keep progress, settings, and scratch work after the rebrand.
const OLD_PREFIX = 'electralab-'
const NEW_PREFIX = 'ohmiwatt-'

export function migrateStorageKeys(storage = globalThis.localStorage) {
  try {
    const renamed = []
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key && key.startsWith(OLD_PREFIX)) renamed.push(key)
    }
    for (const oldKey of renamed) {
      const newKey = NEW_PREFIX + oldKey.slice(OLD_PREFIX.length)
      if (storage.getItem(newKey) === null) storage.setItem(newKey, storage.getItem(oldKey))
      storage.removeItem(oldKey)
    }
    return renamed.length
  } catch {
    return 0
  }
}
