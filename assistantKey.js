// Keeps the AI API key encrypted on disk with Windows' own protection (Electron safeStorage, DPAPI).
// The key is never written to settings.json, never exported, never sent to a page: only the main process reads it.
const fs = require('fs');

class AssistantKey {
  constructor(file, safeStorage) { this.file = file; this.ss = safeStorage; this.cache = null; }
  available() { try { return !!(this.ss && this.ss.isEncryptionAvailable()); } catch (e) { return false; } }
  has() { return !!this.get(); }
  get() {
    if (this.cache) return this.cache;
    try {
      if (!this.available() || !fs.existsSync(this.file)) return '';
      const v = this.ss.decryptString(fs.readFileSync(this.file));
      this.cache = typeof v === 'string' ? v : '';
      return this.cache;
    } catch (e) { return ''; }
  }
  set(key) {
    if (!this.available()) throw new Error('Secure storage is not available on this PC.');
    const k = String(key || '').trim();
    if (!/^[\x21-\x7e]{16,400}$/.test(k)) throw new Error('That does not look like an API key.');   // printable characters only, no spaces
    fs.writeFileSync(this.file, this.ss.encryptString(k));
    this.cache = k;
  }
  clear() { this.cache = null; try { fs.unlinkSync(this.file); } catch (e) {} }
  // only the last four characters are ever shown
  hint() { const k = this.get(); return k ? '\u2026' + k.slice(-4) : ''; }
}
module.exports = AssistantKey;
