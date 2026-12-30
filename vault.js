/* Cópias automáticas neste aparelho (IndexedDB), separadas do banco principal.
   O banco da loja continua em localStorage, na mesma chave e no mesmo formato.
   Aqui ficam só textos JSON idênticos ao banco, para desfazer um erro:
   - uma cópia por dia de uso, a última do dia (guarda DAILY dias);
   - uma cópia antes de cada importação ou restauração (guarda CHECKPOINTS).
   Não substitui o backup em arquivo: apagar o app apaga também estas cópias. */
(function (root) {
"use strict";
const DB = "monkey-central-copias-v1", META = "indice", DATA = "dados";
const DAILY = 7, CHECKPOINTS = 4;

function open() {
  return new Promise((resolve, reject) => {
    if (!root.indexedDB) return reject(Error("Cópias automáticas indisponíveis neste navegador."));
    const request = root.indexedDB.open(DB, 1);
    // O Safari às vezes não responde: melhor avisar do que esperar para sempre.
    const giveUp = setTimeout(() => reject(Error("As cópias automáticas não responderam.")), 5000);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(META, { keyPath: "id" });
      request.result.createObjectStore(DATA);
    };
    request.onsuccess = () => { clearTimeout(giveUp); resolve(request.result); };
    request.onerror = () => { clearTimeout(giveUp); reject(request.error); };
  });
}

async function run(mode, work) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([META, DATA], mode);
      const request = work(tx.objectStore(META), tx.objectStore(DATA));
      tx.oncomplete = () => resolve(request && request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || Error("Falha ao gravar a cópia automática."));
    });
  } finally {
    db.close();
  }
}

/** Mais recentes primeiro, sem carregar o conteúdo das cópias. */
async function list() {
  const all = await run("readonly", meta => meta.getAll());
  return all.sort((a, b) => b.at.localeCompare(a.at));
}

async function put(entry, raw) {
  const existing = await list(), same = existing.find(x => x.id === entry.id);
  // Vendas e clientes nunca são apagados pelo app: se diminuíram, o banco foi perdido ou trocado.
  // A cópia mais cheia do dia fica guardada em vez de ser substituída.
  const shrunk = same?.counts && entry.counts && (entry.counts.sales < same.counts.sales || entry.counts.clients < same.counts.clients);
  const older = shrunk ? { ...same, id: same.id + "-" + Date.now() } : null;
  const kept = [...existing.filter(x => x.id !== entry.id && x.kind === entry.kind), ...(older ? [older] : [])].sort((a, b) => b.at.localeCompare(a.at));
  const limit = entry.kind === "daily" ? DAILY : CHECKPOINTS;
  const expired = kept.slice(limit - 1).map(x => x.id);
  await run("readwrite", (meta, data) => {
    const write = () => {
      meta.put(entry);
      data.put(raw, entry.id);
      for (const id of expired) { meta.delete(id); data.delete(id); }
    };
    if (!older) return write();
    const old = data.get(same.id);
    old.onsuccess = () => { meta.put(older); data.put(old.result, older.id); write(); };
  });
  return entry;
}

const describe = (raw, counts) => ({ at: new Date().toISOString(), size: raw.length, counts });

root.Vault = {
  list,
  read: id => run("readonly", (meta, data) => data.get(id)),
  /** Uma por dia: gravações seguintes do mesmo dia substituem a anterior. */
  daily: (raw, day, counts) => put({ id: "dia-" + day, kind: "daily", reason: "Cópia diária", ...describe(raw, counts) }, raw),
  checkpoint: (raw, reason, counts) => put({ id: "antes-" + Date.now(), kind: "checkpoint", reason, ...describe(raw, counts) }, raw)
};
})(globalThis);
