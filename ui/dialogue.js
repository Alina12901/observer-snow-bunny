(() => {
  'use strict';
  function normalizeMessages(items) {
    const clean = items.map(item => typeof item === 'string' ? item : typeof item?.text === 'string' ? item.text : '').map(text => text.trim()).filter(Boolean);
    if (clean.length <= 5) return clean;
    return [...clean.slice(0, 4), clean.slice(4).join('\n')];
  }
  function parse(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return [];
    const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    try { const json = JSON.parse(text); if (Array.isArray(json)) return normalizeMessages(json); if (Array.isArray(json.messages)) return normalizeMessages(json.messages); } catch {}
    return normalizeMessages(text.includes('|||') ? text.split('|||') : [text]);
  }
  class DelimitedReceiver {
    constructor(onMessage) { this.buffer = ''; this.onMessage = onMessage; this.ended = false; }
    push(chunk) {
      if (this.ended || typeof chunk !== 'string') return; this.buffer += chunk;
      let index; while ((index = this.buffer.indexOf('|||')) !== -1) { const text = this.buffer.slice(0, index).trim(); this.buffer = this.buffer.slice(index + 3); if (text) this.onMessage(text); }
    }
    finish() { if (this.ended) return; this.ended = true; const text = this.buffer.trim(); this.buffer = ''; if (text) this.onMessage(text); }
  }
  function delay(text) { const chars = [...String(text)].length; return Math.min(2400, Math.max(500, 440 + chars * 28)); }
  window.ObserverDialogue = Object.freeze({ parse, normalizeMessages, DelimitedReceiver, delay });
})();
