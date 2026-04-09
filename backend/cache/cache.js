/**
 * Simple in-memory cache with per-entry TTL.
 * Used to cache theater and showtime responses for the current day window.
 */

class Cache {
  constructor() {
    this._store = new Map();
  }

  /** Store a value with a TTL in milliseconds (default 30 minutes). */
  set(key, value, ttlMs = 30 * 60 * 1000) {
    this._store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  /** Retrieve a value, or undefined if missing / expired. */
  get(key) {
    const entry = this._store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this._store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  has(key) {
    return this.get(key) !== undefined;
  }

  delete(key) {
    this._store.delete(key);
  }

  /** Remove all expired entries. */
  prune() {
    const now = Date.now();
    for (const [key, entry] of this._store.entries()) {
      if (now > entry.expiresAt) this._store.delete(key);
    }
  }
}

// Shared singleton used across all route handlers
module.exports = new Cache();
