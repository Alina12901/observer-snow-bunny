(() => {
  'use strict';
  const TABLES = ['rooms', 'bubbles', 'buddy_chats', 'summaries', 'cache', 'settings'];
  const ROOM_TABLES = TABLES.filter(n => n !== 'settings');
  const clone = value => structuredClone(value);
  const keyOf = row => JSON.stringify(row.id);
  const bytes = row => new Blob([JSON.stringify(row)]).size;
  const validReply = item => typeof item==='string'||Boolean(item&&typeof item==='object'&&!Array.isArray(item)&&typeof item.id==='string'&&['user','reader','bystander'].includes(item.role)&&typeof item.author==='string'&&typeof item.text==='string'&&(item.replyTo==null||typeof item.replyTo==='string'));
  const stripSecrets = value => {
    if (Array.isArray(value)) return value.map(stripSecrets);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).filter(([k]) => !['apikey', 'key', 'keys', 'secret', 'authorization', 'token'].includes(k.toLowerCase())).map(([k, v]) => [k, stripSecrets(v)]));
  };
  function pack(state) {
    const rows = Object.fromEntries(TABLES.map(name => [name, []]));
    const settings = stripSecrets(clone(state.settings));
    const modelCaches = (settings.apiProfiles || []).map(p => ({ id: ['models', p.id], roomId: '', kind: 'model-list', data: { models: p.models || [], modelsFor: p.modelsFor || '' } }));
    (settings.apiProfiles || []).forEach(p => { delete p.models; delete p.modelsFor; });
    rows.cache.push(...modelCaches);
    rows.settings.push({ id: 'app', data: { version: 2, active: state.active, settings, requests: state.requests, autoRequests: state.autoRequests, storageInitialized: true } });
    for (const [roomId, rec] of Object.entries(state.stories)) {
      const { messages = [], comments = [], summary, draft = '', replyDrafts = {}, buddyStates = {}, pendingPrivate, incomingReply, lastPrivateRequest, ...meta } = rec;
      rows.rooms.push({ ...clone(meta), id: roomId, roomId });
      messages.forEach((data, order) => rows.buddy_chats.push({ id: [roomId, data.id], roomId, order, data: clone(data) }));
      comments.forEach((data, order) => rows.bubbles.push({ id: [roomId, data.id], roomId, order, data: clone(data) }));
      if (summary) rows.summaries.push({ id: [roomId, 'story'], roomId, kind: 'story', data: clone(summary) });
      if (lastPrivateRequest) rows.summaries.push({ id: [roomId, 'last-request'], roomId, kind: 'last-request', data: clone(lastPrivateRequest) });
      if (draft || Object.keys(buddyStates).length || Object.values(replyDrafts).some(Boolean) || pendingPrivate || incomingReply) rows.cache.push({ id: [roomId, 'drafts'], roomId, kind: 'drafts', data: clone({ draft, replyDrafts, buddyStates, pendingPrivate, incomingReply }) });
    }
    return rows;
  }
  function unpack(rows) {
    const app = rows.settings.find(r => r.id === 'app');
    if (!app) return null;
    const state = { ...clone(app.data), stories: {} };
    for (const row of rows.rooms) {
      const { id, ...meta } = clone(row);
      state.stories[id] = { ...meta, messages: [], comments: [], draft: '', replyDrafts: {} };
    }
    for (const [table, field] of [['buddy_chats', 'messages'], ['bubbles', 'comments']]) {
      [...rows[table]].sort((a, b) => a.order - b.order).forEach(row => state.stories[row.roomId]?.[field].push(clone(row.data)));
    }
    for (const row of rows.summaries) if (state.stories[row.roomId]) {
      if (row.kind === 'story') state.stories[row.roomId].summary = clone(row.data);
      if (row.kind === 'last-request') state.stories[row.roomId].lastPrivateRequest = clone(row.data);
    }
    for (const row of rows.cache) {
      if (row.kind === 'drafts' && state.stories[row.roomId]) Object.assign(state.stories[row.roomId], clone(row.data));
      if (row.kind === 'model-list') {
        const profile = state.settings.apiProfiles?.find(p => p.id === row.id[1]);
        if (profile) Object.assign(profile, clone(row.data));
      }
    }
    return state;
  }
  function validateBackup(input) {
    if (!input || input.format !== 'observer-room-backup' || input.schemaVersion !== 1 || !input.tables) throw new Error('这不是受支持的 Observer 房间备份。');
    const tables = input.tables;
    for (const name of TABLES) if (!Array.isArray(tables[name])) throw new Error('备份缺少数据表：' + name);
    if (tables.rooms.length > 1000 || TABLES.reduce((sum, n) => sum + tables[n].length, 0) > 150000) throw new Error('备份记录过多，请分批整理后再导入。');
    const roomIds = new Set(); const bindings = new Set();
    function safeId(id) { return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,160}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id); }
    function walk(value, depth = 0) {
      if (depth > 35) throw new Error('备份嵌套层级异常。');
      if (typeof value === 'string' && value.length > 2000000) throw new Error('备份中某条文本过长。');
      if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('备份包含不支持的字段。');
        walk(item, depth + 1);
      }
    }
    walk(input);
    for (const room of tables.rooms) {
      if (!room || !safeId(room.id) || room.roomId !== room.id || roomIds.has(room.id)) throw new Error('房间 ID 缺失或重复。');
      if (typeof room.sourceId !== 'string' || typeof room.title !== 'string' || room.title.length > 500 || typeof room.characterId !== 'string' || typeof room.chatId !== 'string' || typeof room.bindingKey !== 'string') throw new Error('房间绑定信息无效。');
      let binding;try{binding=JSON.parse(room.bindingKey);}catch{}if (!Array.isArray(binding) || binding.length!==3 || binding[1]!==room.characterId || binding[2]!==room.chatId || binding[0]!==parent.ObserverSnowHost.user || bindings.has(room.bindingKey)) throw new Error('房间绑定重复、不属于当前账号或信息不一致。');
      if (!Number.isInteger(room.read) || room.read < -1 || room.read>1000000) throw new Error('已读位置无效。');
      roomIds.add(room.id); bindings.add(room.bindingKey);
    }
    for (const name of TABLES) {
      const ids = new Set();
      for (const row of tables[name]) {
        if (!row || typeof row !== 'object' || !Object.hasOwn(row, 'id')) throw new Error('备份中有无效记录。');
        const id = keyOf(row); if (ids.has(id)) throw new Error('备份中有重复记录。'); ids.add(id);
        if (name !== 'rooms' && name !== 'settings') {
          if (!Array.isArray(row.id) || row.id.length !== 2 || row.id.some(k => typeof k !== 'string')) throw new Error('记录主键无效。');
          if (row.roomId) { if (!roomIds.has(row.roomId) || row.id[0] !== row.roomId) throw new Error('备份中有找不到房间的孤立记录。'); }
          else if (name !== 'cache' || row.kind !== 'model-list' || row.id[0] !== 'models') throw new Error('记录未绑定房间。');
        }
        if (name === 'buddy_chats' && (typeof row.data?.id !== 'string' || row.id[1] !== row.data.id || typeof row.data.text !== 'string' || !['assistant', 'user', 'divider', 'notice'].includes(row.data.role) || !Number.isInteger(row.order))) throw new Error('私聊记录格式无效。');
        if (name === 'bubbles' && (typeof row.data?.id !== 'string' || row.id[1] !== row.data.id || !['cp','detail','roast','eager'].includes(row.data.type) || typeof row.data.text !== 'string' || typeof row.data.quote !== 'string' || !Array.isArray(row.data.replies) || row.data.replies.some(t => !validReply(t)) || !Number.isInteger(row.data.floor))) throw new Error('吐槽记录格式无效。');
        if(name==='bubbles'&&row.data.replyRequest){const p=row.data.replyRequest;if(!['pending','paused','error'].includes(p.status)||typeof p.id!=='string'||typeof p.userId!=='string'||typeof p.text!=='string')throw new Error('楼中楼待回复状态无效。');}
        if (name === 'summaries' && !['story', 'last-request'].includes(row.kind)) throw new Error('总结类型无效。');
        if (name === 'summaries' && row.kind === 'story' && (typeof row.data?.pin !== 'string' || typeof row.data.description !== 'string' || !Array.isArray(row.data.relations) || !Array.isArray(row.data.clues))) throw new Error('剧情总结格式无效。');
        if (name === 'summaries' && row.kind === 'story' && (row.data.relations.some(r => !Array.isArray(r) || r.length < 3 || r.slice(0,3).some(v => typeof v !== 'string')) || row.data.clues.some(r => !Array.isArray(r) || r.length < 4 || r.slice(0,3).some(v => typeof v !== 'string') || !Number.isInteger(r[3])))) throw new Error('人物关系或伏笔格式无效。');
        if (name === 'cache' && !['drafts', 'model-list'].includes(row.kind)) throw new Error('缓存类型无效。');
      }
    }
    const app = tables.settings.find(r => r.id === 'app');
    if (!app || tables.settings.length !== 1 || !app.data?.settings || typeof app.data.settings !== 'object') throw new Error('备份缺少有效的配置信息。');
    const config = app.data.settings;
    const object = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
    if (!object(config) || !['global','independent'].includes(config.modelSource) || typeof config.persona !== 'string' || typeof config.name !== 'string' || !['manual','auto','paused'].includes(config.mode)) throw new Error('备份中的插件设置无效。');
    if (!object(config.customPersonas) || !object(config.personaProfiles) || !object(config.routes) || !Array.isArray(config.apiProfiles)) throw new Error('备份中的人设或 API 配置无效。');
    if (!Number.isInteger(config.inputBudget) || config.inputBudget < 1 || ![120,240,480].includes(config.outputBudget) || ![1,3,5].includes(config.frequency) || ![3,5,10].includes(config.quota)) throw new Error('备份中的预算设置无效。');
    for (const [id, p] of Object.entries(config.customPersonas)) if (!/^custom-[a-z0-9-]+$/.test(id) || !object(p) || typeof p.title !== 'string' || typeof p.desc !== 'string') throw new Error('自定义搭子格式无效。');
    if (!['mixed','gossip','analyst','bestie','editor','detective'].includes(config.persona) && !Object.hasOwn(config.customPersonas, config.persona)) throw new Error('备份选择的搭子不存在。');
    for (const p of Object.values(config.personaProfiles)) if (!object(p) || typeof p.name !== 'string' || typeof p.prompt !== 'string' || typeof p.address !== 'string' || !Array.isArray(p.tags) || p.tags.some(t => typeof t !== 'string')) throw new Error('搭子积木格式无效。');
    const apiIds = new Set();
    for (const p of config.apiProfiles) { if (!object(p) || !safeId(p.id) || apiIds.has(p.id) || typeof p.name !== 'string' || typeof p.endpoint !== 'string' || typeof p.model !== 'string') throw new Error('API 连接库格式无效。'); apiIds.add(p.id); }
    for (const [key, route] of Object.entries(config.routes)) if (!/^(persona|reader):[a-z0-9-]+$/.test(key) || !object(route) || !['default','global','api'].includes(route.source) || (route.source === 'api' && !apiIds.has(route.apiId))) throw new Error('搭子模型绑定无效。');
    for (const row of tables.cache) {
      if (!object(row.data)) throw new Error('缓存内容无效。');
      if (row.kind === 'model-list' && (!Array.isArray(row.data.models) || row.data.models.some(v => typeof v !== 'string') || typeof row.data.modelsFor !== 'string')) throw new Error('模型列表缓存无效。');
      if (row.kind === 'drafts' && (typeof row.data.draft !== 'string' || !object(row.data.replyDrafts))) throw new Error('草稿格式无效。');
      const pending = row.data.pendingPrivate;
      if(row.data.buddyStates!==undefined){if(!object(row.data.buddyStates))throw new Error('搭子草稿格式无效。');for(const [id,thread] of Object.entries(row.data.buddyStates)){if(!safeId(id)||!object(thread)||typeof thread.draft!=='string')throw new Error('搭子草稿格式无效。');for(const packet of [thread.pendingPrivate,thread.inFlight])if(packet&&(!object(packet)||!Array.isArray(packet.texts)||packet.texts.some(t=>typeof t!=='string')||packet.persona!==id||!object(packet.profile)||!Array.isArray(packet.profile.tags)||!object(packet.route)))throw new Error('搭子待发消息无效。');}}
      if (pending && (!object(pending) || !Array.isArray(pending.texts) || pending.texts.some(t => typeof t !== 'string') || typeof pending.persona !== 'string' || !object(pending.profile) || !Array.isArray(pending.profile.tags) || !object(pending.route))) throw new Error('待发送私聊格式无效。');
      if (row.data.incomingReply && (typeof row.data.incomingReply.buffer !== 'string' || typeof row.data.incomingReply.name !== 'string')) throw new Error('接收残片格式无效。');
    }
    return { ...input, tables: stripSecrets(clone(tables)) };
  }
  class RoomStore {
    constructor(db) { this.db = db; this.tail = Promise.resolve(); this.revision = 0; this.failed = null; this.last = null; }
    static open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('此浏览器未提供 IndexedDB，数据不会降级写入 localStorage。'));
        const req = indexedDB.open('observer-st-rooms-v1-'+encodeURIComponent(parent.ObserverSnowHost.user), 1);
        req.onupgradeneeded = () => {
          for (const name of TABLES) {
            const s = req.result.createObjectStore(name, { keyPath: 'id' });
            if (name !== 'settings') s.createIndex('roomId', 'roomId', { unique: false });
            if (name === 'rooms') s.createIndex('bindingKey', 'bindingKey', { unique: true });
          }
        };
        req.onsuccess = () => { const store = new RoomStore(req.result); req.result.onversionchange = () => { req.result.close(); store.failed = new Error('数据库版本已变化，请刷新此页面。'); }; resolve(store); };
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('数据库升级被另一个页面占用，请关闭旧页面后刷新。'));
      });
    }
    async readTables() {
      await this.tail;
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(TABLES, 'readonly'); const rows = {};
        let revision = 0;
        for (const name of TABLES) { const r = tx.objectStore(name).getAll(); r.onsuccess = () => { if (name === 'settings') revision = r.result.find(row => row.id === 'clock')?.value || 0; rows[name] = r.result.filter(row => name !== 'settings' || row.id === 'app'); }; }
        tx.oncomplete = () => { Object.defineProperty(rows, 'revision', { value: revision, enumerable: false }); resolve(rows); }; tx.onabort = () => reject(tx.error || new Error('读取数据库失败。'));
      });
    }
    async load() {
      const rows = await this.readTables();
      this.revision = rows.revision;
      this.last = rows;
      return unpack(rows);
    }
    saveState(state) {
      const snapshot = pack(state);
      const job = this.tail.then(async () => {
        if (this.failed) throw this.failed;
        const previous = this.last || Object.fromEntries(TABLES.map(n => [n, []]));
        const edits = [];
        for (const name of TABLES) {
          const old = new Map(previous[name].map(row => [keyOf(row), JSON.stringify(row)])); const next = new Map(snapshot[name].map(row => [keyOf(row), row]));
          for (const row of previous[name]) if (!next.has(keyOf(row))) edits.push({ name, kind: 'delete', id: row.id });
          for (const row of snapshot[name]) if (old.get(keyOf(row)) !== JSON.stringify(row)) edits.push({ name, kind: 'put', row });
        }
        if (!edits.length) return;
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(TABLES, 'readwrite'); let conflict = false;
          const check = tx.objectStore('settings').get('clock');
          check.onsuccess = () => {
            if ((check.result?.value || 0) !== this.revision) { conflict = true; tx.abort(); return; }
            for (const edit of edits) { const s = tx.objectStore(edit.name); if (edit.kind === 'put') s.put(edit.row); else s.delete(edit.id); }
            tx.objectStore('settings').put({ id: 'clock', value: this.revision + 1 });
          };
          tx.oncomplete = () => { this.revision++; this.last = snapshot; resolve(); };
          tx.onabort = () => reject(conflict ? new Error('另一个页面已更新房间。为避免覆盖，请刷新后继续。') : tx.error || new Error('IndexedDB 保存失败，原有已提交数据保持不变。'));
        });
      });
      this.tail = job.catch(error => { this.failed = error; });
      return job;
    }
    async flush() { await this.tail; if (this.failed) throw this.failed; }
    async stats() {
      const rows = await this.readTables(); const tables = {}; const rooms = {};
      for (const name of TABLES) { tables[name] = { bytes: 0, count: rows[name].length }; for (const row of rows[name]) { const size = bytes(row); tables[name].bytes += size; if (row.roomId) { rooms[row.roomId] ||= { bytes: 0, counts: {} }; rooms[row.roomId].bytes += size; rooms[row.roomId].counts[name] = (rooms[row.roomId].counts[name] || 0) + 1; } } }
      return { tables, rooms, total: Object.values(tables).reduce((n, t) => n + t.bytes, 0), revision: this.revision };
    }
    async backup() { await this.flush(); return { format: 'observer-room-backup', schemaVersion: 1, exportedAt: new Date().toISOString(), tables: await this.readTables() }; }
    inspect() { return this.readTables(); }
  }
  window.ObserverRoomStore = Object.freeze({ open: RoomStore.open, pack, unpack, validateBackup, bytes, tables: TABLES, roomTables: ROOM_TABLES });
})();
