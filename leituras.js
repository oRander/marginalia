/* Marginália — leituras salvas no próprio aparelho (IndexedDB) */
(function () {
  'use strict';
  let abrindo = null;
  function abrir() {
    if (!abrindo) {
      abrindo = new Promise((ok, erro) => {
        const r = indexedDB.open('marginalia', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('leituras', { keyPath: 'id' });
        r.onsuccess = () => ok(r.result);
        r.onerror = () => erro(r.error);
      });
      abrindo.catch(() => { abrindo = null; });
    }
    return abrindo;
  }
  async function usar(modo, acao) {
    const db = await abrir();
    return new Promise((ok, erro) => {
      const tx = db.transaction('leituras', modo);
      const r = acao(tx.objectStore('leituras'));
      tx.oncomplete = () => ok(r && r.result);
      tx.onerror = tx.onabort = () => erro(tx.error);
    });
  }

  // a data é opcional: sem ela, vale o dia em que a leitura foi salva
  const quando = l => (l.data ? new Date(l.data + 'T12:00').getTime() : l.criado);

  window.Leituras = {
    novoId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
    todas: async () => (await usar('readonly', s => s.getAll())).sort((a, b) => quando(b) - quando(a) || b.criado - a.criado),
    salvar: l => usar('readwrite', s => s.put(l)),
    salvarVarias: ls => usar('readwrite', s => { ls.forEach(l => s.put(l)); }),
    excluir: id => usar('readwrite', s => s.delete(id)),
  };
})();
