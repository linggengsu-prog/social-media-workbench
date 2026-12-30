/* ==========================================================================
   浏览器端 IndexedDB 本地数据池适配层（scripts/localDb.js）
   目标：零后端、大容量、刷新不丢失地持久化作品底表、异常隔离队列与导入批次。
   安全约定：所有操作均包裹 try/catch 并在不可用（如受限隐私模式）时静默降级，
   绝不抛出未捕获 Promise 拒绝。
   ========================================================================== */

(function (global) {
  "use strict";

  var DB_NAME = "smw_local_pool_v1";
  var DB_VERSION = 1;
  var STORES = {
    works: "works",
    dirtyRows: "dirtyRows",
    meta: "meta"
  };

  var status = {
    supported: Boolean(global.indexedDB),
    available: false,
    dbName: DB_NAME,
    lastSyncAt: null,
    lastError: null
  };

  var dbPromise = null;

  function formatNow() {
    var d = new Date();
    function pad(n) { return String(n).padStart(2, "0"); }
    return (
      d.getFullYear() + "-" +
      pad(d.getMonth() + 1) + "-" +
      pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" +
      pad(d.getMinutes()) + ":" +
      pad(d.getSeconds())
    );
  }

  function isSupported() {
    status.supported = Boolean(global.indexedDB);
    return status.supported;
  }

  function getStatus() {
    return {
      supported: isSupported(),
      available: status.available,
      dbName: DB_NAME,
      lastSyncAt: status.lastSyncAt,
      lastError: status.lastError
    };
  }

  function openDb() {
    if (!isSupported()) {
      status.available = false;
      status.lastError = "当前浏览器不支持 IndexedDB";
      return Promise.resolve(null);
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise(function (resolve) {
      try {
        var req = global.indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = function (e) {
          try {
            var db = e.target.result;
            if (!db.objectStoreNames.contains(STORES.works)) {
              var ws = db.createObjectStore(STORES.works, { keyPath: "_pk" });
              ws.createIndex("platform", "platform", { unique: false });
              ws.createIndex("publishedAt", "publishedAt", { unique: false });
              ws.createIndex("accountName", "accountName", { unique: false });
            }
            if (!db.objectStoreNames.contains(STORES.dirtyRows)) {
              db.createObjectStore(STORES.dirtyRows, { keyPath: "_rowId" });
            }
            if (!db.objectStoreNames.contains(STORES.meta)) {
              db.createObjectStore(STORES.meta, { keyPath: "key" });
            }
          } catch (err) {
            status.lastError = err && err.message ? err.message : String(err);
          }
        };

        req.onsuccess = function (e) {
          var db = e.target.result;
          db.onversionchange = function () {
            try { db.close(); } catch (err) {}
            dbPromise = null;
          };
          status.available = true;
          status.lastError = null;
          resolve(db);
        };

        req.onerror = function (e) {
          var err = e && e.target && e.target.error;
          status.available = false;
          status.lastError = err && err.message ? err.message : "IndexedDB 打开失败";
          dbPromise = null;
          resolve(null);
        };

        req.onblocked = function () {
          status.available = false;
          status.lastError = "IndexedDB 被其他标签页阻塞";
          dbPromise = null;
          resolve(null);
        };
      } catch (err) {
        status.available = false;
        status.lastError = err && err.message ? err.message : String(err);
        dbPromise = null;
        resolve(null);
      }
    });

    return dbPromise;
  }

  function readAllFromStore(store) {
    return new Promise(function (resolve) {
      try {
        var req = store.getAll();
        req.onsuccess = function () {
          resolve(Array.isArray(req.result) ? req.result : []);
        };
        req.onerror = function () {
          resolve([]);
        };
      } catch (err) {
        resolve([]);
      }
    });
  }

  function loadPool() {
    return openDb().then(function (db) {
      if (!db) {
        return {
          ok: false,
          hasUserData: false,
          works: [],
          dirtyRows: [],
          poolMeta: null,
          importBatches: [],
          error: status.lastError || "IndexedDB 不可用"
        };
      }

      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORES.works, STORES.dirtyRows, STORES.meta], "readonly");
          var pWorks = readAllFromStore(tx.objectStore(STORES.works));
          var pDirty = readAllFromStore(tx.objectStore(STORES.dirtyRows));
          var pMeta = readAllFromStore(tx.objectStore(STORES.meta));

          Promise.all([pWorks, pDirty, pMeta]).then(function (res) {
            var works = res[0].map(function (item) {
              var copy = Object.assign({}, item);
              delete copy._pk;
              return copy;
            });
            var dirtyRows = res[1];
            var metaMap = {};
            res[2].forEach(function (entry) {
              if (entry && entry.key) metaMap[entry.key] = entry.value;
            });
            var poolMeta = metaMap.poolMeta || null;
            var importBatches = Array.isArray(metaMap.importBatches) ? metaMap.importBatches : [];
            var hasUserData = Boolean(
              poolMeta && poolMeta.mode === "user"
            ) || works.length > 0 || dirtyRows.length > 0;

            resolve({
              ok: true,
              hasUserData: hasUserData,
              works: works,
              dirtyRows: dirtyRows,
              poolMeta: poolMeta,
              importBatches: importBatches
            });
          }).catch(function (err) {
            resolve({
              ok: false,
              hasUserData: false,
              works: [],
              dirtyRows: [],
              poolMeta: null,
              importBatches: [],
              error: err && err.message ? err.message : String(err)
            });
          });
        } catch (err) {
          resolve({
            ok: false,
            hasUserData: false,
            works: [],
            dirtyRows: [],
            poolMeta: null,
            importBatches: [],
            error: err && err.message ? err.message : String(err)
          });
        }
      });
    });
  }

  function savePool(snapshot) {
    snapshot = snapshot || {};
    var works = Array.isArray(snapshot.works) ? snapshot.works : [];
    var dirtyRows = Array.isArray(snapshot.dirtyRows) ? snapshot.dirtyRows : [];
    var importBatches = Array.isArray(snapshot.importBatches) ? snapshot.importBatches.slice(0, 20) : [];
    var syncAt = formatNow();
    var poolMeta = Object.assign({}, snapshot.poolMeta || {}, {
      updatedAt: syncAt
    });

    return openDb().then(function (db) {
      if (!db) {
        return {
          ok: false,
          savedCount: 0,
          error: status.lastError || "IndexedDB 不可用"
        };
      }

      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORES.works, STORES.dirtyRows, STORES.meta], "readwrite");
          var worksStore = tx.objectStore(STORES.works);
          var dirtyStore = tx.objectStore(STORES.dirtyRows);
          var metaStore = tx.objectStore(STORES.meta);

          worksStore.clear();
          dirtyStore.clear();

          var deduped = {};
          var savedWorks = 0;
          works.forEach(function (w, idx) {
            if (!w || typeof w !== "object") return;
            var pf = String(w.platform || "douyin");
            var wid = String(w.workId || ("ROW-" + (idx + 1)));
            var pk = pf + "|" + wid;
            deduped[pk] = Object.assign({}, w, {
              platform: pf,
              workId: wid,
              _pk: pk
            });
          });
          Object.keys(deduped).forEach(function (pk) {
            worksStore.put(deduped[pk]);
            savedWorks += 1;
          });

          dirtyRows.forEach(function (r, idx) {
            if (!r || typeof r !== "object") return;
            var rowId = String(r._rowId || ("dirty-" + idx));
            dirtyStore.put(Object.assign({}, r, { _rowId: rowId }));
          });

          metaStore.put({ key: "poolMeta", value: poolMeta });
          metaStore.put({ key: "importBatches", value: importBatches });

          tx.oncomplete = function () {
            status.available = true;
            status.lastSyncAt = syncAt;
            status.lastError = null;
            resolve({
              ok: true,
              savedCount: savedWorks,
              dirtyCount: dirtyRows.length,
              syncAt: syncAt
            });
          };

          tx.onerror = function (e) {
            var err = e && e.target && e.target.error;
            status.lastError = err && err.message ? err.message : "IndexedDB 写入失败";
            resolve({ ok: false, savedCount: 0, error: status.lastError });
          };

          tx.onabort = function (e) {
            var err = e && e.target && e.target.error;
            status.lastError = err && err.message ? err.message : "IndexedDB 事务中止";
            resolve({ ok: false, savedCount: 0, error: status.lastError });
          };
        } catch (err) {
          status.lastError = err && err.message ? err.message : String(err);
          resolve({ ok: false, savedCount: 0, error: status.lastError });
        }
      });
    });
  }

  function clearPool() {
    return openDb().then(function (db) {
      if (!db) {
        return { ok: false, error: status.lastError || "IndexedDB 不可用" };
      }

      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORES.works, STORES.dirtyRows, STORES.meta], "readwrite");
          tx.objectStore(STORES.works).clear();
          tx.objectStore(STORES.dirtyRows).clear();
          tx.objectStore(STORES.meta).clear();

          tx.oncomplete = function () {
            status.lastSyncAt = null;
            status.lastError = null;
            resolve({ ok: true });
          };
          tx.onerror = function (e) {
            var err = e && e.target && e.target.error;
            status.lastError = err && err.message ? err.message : "IndexedDB 清空失败";
            resolve({ ok: false, error: status.lastError });
          };
        } catch (err) {
          status.lastError = err && err.message ? err.message : String(err);
          resolve({ ok: false, error: status.lastError });
        }
      });
    });
  }

  function estimateUsage() {
    try {
      if (global.navigator && global.navigator.storage && typeof global.navigator.storage.estimate === "function") {
        return global.navigator.storage.estimate().then(function (est) {
          return {
            usage: typeof est.usage === "number" ? est.usage : null,
            quota: typeof est.quota === "number" ? est.quota : null
          };
        }).catch(function () {
          return null;
        });
      }
    } catch (err) {}
    return Promise.resolve(null);
  }

  global.SMW_LocalDB = {
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,
    STORES: STORES,
    isSupported: isSupported,
    getStatus: getStatus,
    loadPool: loadPool,
    savePool: savePool,
    clearPool: clearPool,
    estimateUsage: estimateUsage
  };
})(window);
