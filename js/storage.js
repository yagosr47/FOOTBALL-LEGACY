// js/storage.js — persistência (IndexedDB com fallback em localStorage), slots múltiplos, migração
import { stateChecksum, verifyChecksum } from './security.js';
import { ensurePlayerAttrs } from './database.js';

export const SAVE_VERSION = 3;
const DB_NAME = 'football-legacy';
const DB_STORE = 'saves';
const LS_PREFIX = 'fl_save_';

let _dbPromise = null;

function hasIndexedDB() {
  try { return typeof indexedDB !== 'undefined' && indexedDB !== null; } catch { return false; }
}

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    if (!hasIndexedDB()) { resolve(null); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

async function idbPut(record) {
  const db = await openDB();
  if (!db) throw new Error('IndexedDB indisponível');
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(record);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(id) {
  const db = await openDB();
  if (!db) throw new Error('IndexedDB indisponível');
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll() {
  const db = await openDB();
  if (!db) throw new Error('IndexedDB indisponível');
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(id) {
  const db = await openDB();
  if (!db) throw new Error('IndexedDB indisponível');
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

/** Migra um salvamento antigo para a versão atual. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Salvamento corrompido.');
  const save = { ...raw };
  let v = save.version || 1;

  if (v < 2) {
    save.settings = save.settings || { autosave: true, speed: 1 };
    save.news = save.news || [];
    save.achievements = save.achievements || [];
    v = 2;
  }
  if (v < 3) {
    save.history = save.history || [];
    save.cards = save.cards || { owned: {}, coins: 0, packsOpened: 0, collections: {} };
    save.staff = save.staff || [];
    v = 3;
  }
  save.version = SAVE_VERSION;
  // atributos novos (cabeceio/posicionamento/poder/visão/reflexos): saves antigos
  // têm só os 7 originais — backfill derivado, sem alterar o resto do estado
  if (save.players) {
    for (const p of Object.values(save.players)) { try { ensurePlayerAttrs(p); } catch { /* player corrompido: ignora */ } }
  }
  return save;
}

/** Salva o estado no slot indicado (autosave usa 'autosave'). */
export async function saveGame(slotId, state) {
  if (!state) throw new Error('Nada para salvar.');
  const record = {
    id: slotId,
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    label: state.meta?.label || slotId,
    clubName: state.clubs?.[state.career?.clubId]?.name || '',
    season: state.season?.year || 0,
    checksum: stateChecksum({ ...state, checksum: undefined }),
    data: JSON.parse(JSON.stringify(state)),
  };
  record.data.version = SAVE_VERSION;
  try {
    await idbPut(record);
  } catch {
    // fallback localStorage (limitado em tamanho)
    localStorage.setItem(LS_PREFIX + slotId, JSON.stringify(record));
  }
  return true;
}

/** Carrega slot; lança erro se corrompido/incompatível. */
export async function loadGame(slotId) {
  let record = null;
  try {
    record = await idbGet(slotId);
  } catch { /* fallback abaixo */ }
  if (!record) {
    const ls = localStorage.getItem(LS_PREFIX + slotId);
    if (ls) record = JSON.parse(ls);
  }
  if (!record) return null;
  const state = migrate(record.data);
  if (!verifyChecksum(state, record.checksum)) {
    console.warn('[storage] checksum divergente — salvamento pode estar adulterado.');
  }
  return state;
}

/** Lista todos os slots salvos (metadados). */
export async function listSlots() {
  let records = [];
  try { records = await idbGetAll(); } catch { records = []; }
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(LS_PREFIX)) {
      try {
        const rec = JSON.parse(localStorage.getItem(k));
        if (!records.find((r) => r.id === rec.id)) records.push(rec);
      } catch { /* ignora corrompidos */ }
    }
  }
  return records
    .map((r) => ({
      id: r.id, label: r.label, clubName: r.clubName,
      season: r.season, updatedAt: r.updatedAt, version: r.version,
    }))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function deleteSlot(slotId) {
  try { await idbDelete(slotId); } catch { /* ok */ }
  localStorage.removeItem(LS_PREFIX + slotId);
  return true;
}

export async function exportSlot(slotId) {
  const state = await loadGame(slotId);
  if (!state) throw new Error('Slot vazio.');
  return JSON.stringify({ app: 'football-legacy', version: SAVE_VERSION, state }, null, 1);
}

export async function importSlot(slotId, json) {
  const parsed = JSON.parse(json);
  const state = migrate(parsed.state || parsed);
  await saveGame(slotId, state);
  return state;
}

/** Configurações leves (fora da carreira). */
export function getPrefs() {
  try { return JSON.parse(localStorage.getItem('fl_prefs')) || {}; } catch { return {}; }
}
export function setPrefs(p) {
  localStorage.setItem('fl_prefs', JSON.stringify(p || {}));
}
