"use client";

import { useCallback, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, Play, RotateCcw, Table2 } from "lucide-react";

type SqlPyodideRuntime = {
  loadPackage?: (packages: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
};

type SqlWindow = {
  loadPyodide?: (config?: { indexURL?: string }) => Promise<SqlPyodideRuntime>;
  __koryxaPyodidePromise?: Promise<SqlPyodideRuntime>;
  __koryxaSqlDbReady?: Promise<SqlPyodideRuntime>;
};

const PYODIDE_LOADER_URL = "/pyodide/pyodide.js";
const PYODIDE_INDEX_URL = "/pyodide/";

const TABLES = [
  { name: "regions", desc: "4 régions" },
  { name: "produits", desc: "5 produits" },
  { name: "clients", desc: "Portefeuille" },
  { name: "ventes", desc: "Transactions" },
  { name: "objectifs", desc: "Objectifs CA" },
];

function getPresetsForModule(moduleOrder: number): Array<{ label: string; sql: string }> {
  if (moduleOrder === 0) {
    return [
      {
        label: "1. Voir les 4 régions",
        sql: "SELECT code_region, region, responsable\nFROM regions;",
      },
      {
        label: "2. Marges & taux de marge",
        sql: "SELECT\n  code_produit,\n  produit,\n  prix_unitaire,\n  cout_unitaire,\n  (prix_unitaire - cout_unitaire) AS marge_unitaire,\n  ROUND(((prix_unitaire - cout_unitaire) * 100.0) / prix_unitaire, 1) AS taux_marge_pct\nFROM produits;",
      },
      {
        label: "3. 10 premiers clients",
        sql: "SELECT code_client, client, segment, code_region\nFROM clients\nLIMIT 10;",
      },
      {
        label: "4. Compter les ventes",
        sql: "SELECT COUNT(*) AS nb_total_ventes\nFROM ventes;",
      },
    ];
  }
  return [
    {
      label: "Explorer produits",
      sql: "SELECT code_produit, produit, categorie, prix_unitaire, cout_unitaire\nFROM produits;",
    },
    {
      label: "Ventes × Produits (JOIN)",
      sql: "SELECT\n  p.produit,\n  COUNT(*) AS nb_ventes,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nGROUP BY p.produit\nORDER BY ca_total DESC;",
    },
    {
      label: "Clients par segment",
      sql: "SELECT segment, COUNT(*) AS nb_clients\nFROM clients\nGROUP BY segment\nORDER BY nb_clients DESC;",
    },
  ];
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (window.loadPyodide) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Impossible de charger le moteur SQL.")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.koryxaPyodide = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Impossible de charger le moteur SQL local."));
    document.head.appendChild(script);
  });
}

async function getInitializedSqlRuntime(): Promise<SqlPyodideRuntime> {
  const win = window as unknown as SqlWindow;
  if (win.__koryxaSqlDbReady) return win.__koryxaSqlDbReady;

  const initPromise: Promise<SqlPyodideRuntime> = (async () => {
    if (!win.__koryxaPyodidePromise) {
      win.__koryxaPyodidePromise = (async () => {
        if (!win.loadPyodide) {
          await loadScript(PYODIDE_LOADER_URL);
        }
        if (!win.loadPyodide) {
          throw new Error("Le moteur SQL du navigateur n'est pas disponible.");
        }
        return win.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
      })();
    }

    const [pyodide, regionsCsv, produitsCsv, clientsCsv, ventesCsv, objectifsCsv] = await Promise.all([
      win.__koryxaPyodidePromise,
      fetch("/resources/sql-data-analyst/regions.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/produits.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/clients.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/ventes.csv").then((r) => r.text()),
      fetch("/resources/sql-data-analyst/objectifs.csv").then((r) => r.text()),
    ]);

    if (pyodide.loadPackage) {
      try {
        await pyodide.loadPackage("sqlite3");
      } catch {
        await pyodide.loadPackage("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/sqlite3-1.0.0.zip");
      }
    }

    const setupPy = `
import sqlite3, csv, io, json, re

_koryxa_conn = sqlite3.connect(":memory:")
_koryxa_conn.row_factory = sqlite3.Row
_cur = _koryxa_conn.cursor()

_cur.executescript("""
CREATE TABLE regions (
  code_region TEXT PRIMARY KEY,
  region TEXT NOT NULL,
  responsable TEXT NOT NULL
);
CREATE TABLE produits (
  code_produit TEXT PRIMARY KEY,
  produit TEXT NOT NULL,
  categorie TEXT NOT NULL,
  prix_unitaire REAL NOT NULL,
  cout_unitaire REAL NOT NULL
);
CREATE TABLE clients (
  code_client TEXT PRIMARY KEY,
  client TEXT NOT NULL,
  segment TEXT NOT NULL,
  code_region TEXT REFERENCES regions(code_region),
  email TEXT
);
CREATE TABLE ventes (
  id_vente TEXT PRIMARY KEY,
  date_vente TEXT NOT NULL,
  code_produit TEXT NOT NULL REFERENCES produits(code_produit),
  code_client TEXT NOT NULL REFERENCES clients(code_client),
  quantite INTEGER NOT NULL,
  canal TEXT NOT NULL
);
CREATE TABLE objectifs (
  mois TEXT PRIMARY KEY,
  objectif_ca REAL NOT NULL
);
""")

def _load_csv(raw_text, table_name, numeric_cols=set(), int_cols=set()):
    reader = csv.DictReader(io.StringIO(raw_text.strip()), delimiter=';')
    cols = reader.fieldnames or []
    placeholders = ",".join(["?"] * len(cols))
    col_sql = ",".join(cols)
    rows = []
    for r in reader:
        vals = []
        for c in cols:
            v = (r.get(c) or "").strip()
            if v == "":
                vals.append(None)
            elif c in int_cols:
                vals.append(int(float(v.replace(",", "."))))
            elif c in numeric_cols:
                vals.append(float(v.replace(",", ".")))
            else:
                vals.append(v)
        rows.append(vals)
    _cur.executemany(f"INSERT INTO {table_name} ({col_sql}) VALUES ({placeholders})", rows)

_load_csv(${JSON.stringify(regionsCsv)}, "regions")
_load_csv(${JSON.stringify(produitsCsv)}, "produits", numeric_cols={"prix_unitaire", "cout_unitaire"})
_load_csv(${JSON.stringify(clientsCsv)}, "clients")
_load_csv(${JSON.stringify(ventesCsv)}, "ventes", int_cols={"quantite"})
_load_csv(${JSON.stringify(objectifsCsv)}, "objectifs", numeric_cols={"objectif_ca"})
_koryxa_conn.commit()

def _run_koryxa_sql(raw_sql):
    cleaned = raw_sql.strip()
    if not cleaned:
        return json.dumps({"error": "Écris une requête SQL avant d'exécuter."})
    # Compatibilité légère avec le préfixe de schéma PostgreSQL formation_sql.
    cleaned = re.sub(r"\\bformation_sql\\.", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bSET\\s+search_path[^;]*;?", "", cleaned, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"::(numeric|integer|int|float|real|text)\\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bILIKE\\b", "LIKE", cleaned, flags=re.IGNORECASE)
    cur = _koryxa_conn.cursor()
    try:
        cur.execute(cleaned)
        if cur.description:
            cols = [d[0] for d in cur.description]
            rows = [list(r) for r in cur.fetchmany(200)]
            return json.dumps({"columns": cols, "rows": rows, "truncated": len(rows) == 200})
        else:
            _koryxa_conn.commit()
            return json.dumps({"columns": [], "rows": [], "message": f"Requête exécutée ({cur.rowcount} ligne(s) affectée(s))."})
    except Exception as exc:
        return json.dumps({"error": str(exc)})
`;
    await pyodide.runPythonAsync(setupPy);
    return pyodide;
  })();

  win.__koryxaSqlDbReady = initPromise;
  initPromise.catch(() => {
    win.__koryxaSqlDbReady = undefined;
  });

  return initPromise;
}

export default function SqlInteractiveLab({ moduleOrder }: { moduleOrder: number }) {
  const presets = getPresetsForModule(moduleOrder);
  const [sql, setSql] = useState(presets[0].sql);
  const [running, setRunning] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<unknown[][]>([]);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const runningRef = useRef(false);

  const runQuery = useCallback(async (queryToRun: string) => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    setError(null);
    setInfoMessage(null);
    const t0 = performance.now();

    try {
      const pyodide = await getInitializedSqlRuntime();
      setEngineReady(true);
      const rawResult = await pyodide.runPythonAsync(
        `_run_koryxa_sql(${JSON.stringify(queryToRun)})`
      );
      const parsed = JSON.parse(String(rawResult)) as {
        columns?: string[];
        rows?: unknown[][];
        truncated?: boolean;
        message?: string;
        error?: string;
      };
      setElapsedMs(Math.max(1, Math.round(performance.now() - t0)));

      if (parsed.error) {
        setError(parsed.error);
        setColumns([]);
        setRows([]);
      } else {
        setColumns(parsed.columns || []);
        setRows(parsed.rows || []);
        if (parsed.message) {
          setInfoMessage(parsed.message);
        } else if (parsed.truncated) {
          setInfoMessage("Affichage limité aux 200 premières lignes.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'exécution SQL.");
    } finally {
      setRunning(false);
      runningRef.current = false;
    }
  }, []);

  return (
    <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-7 shadow-[0_4px_20px_rgba(11,37,69,0.06)] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B2545] text-emerald-300">
            <Database size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Pratique directe dans le navigateur · 0 installation
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2545] tracking-tight">
              Laboratoire SQL interactif
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
              Les 5 vraies tables de la base <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-[#0B2545]">formation_sql</code> sont déjà chargées. Écris ta requête et exécute-la en direct.
            </p>
          </div>
        </div>
        {engineReady && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58] shrink-0">
            <CheckCircle2 size={13} /> Base prête
          </span>
        )}
      </div>

      {/* Inspecter les 5 tables en 1 clic */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          Tables :
        </span>
        {TABLES.map((t) => (
          <button
            key={t.name}
            type="button"
            onClick={() => {
              const q = `SELECT *\nFROM ${t.name}\nLIMIT 10;`;
              setSql(q);
              runQuery(q);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50 hover:text-[#008b58] transition"
          >
            <Table2 size={12} className="text-[#00a86b]" />
            <span>{t.name}</span>
            <span className="text-[10px] font-medium text-slate-400">({t.desc})</span>
          </button>
        ))}
      </div>

      {/* Exemples guidés du module */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          Exemples :
        </span>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setSql(p.sql);
              runQuery(p.sql);
            }}
            className="rounded-lg bg-emerald-50/80 border border-emerald-200/80 px-3 py-1 text-xs font-bold text-[#008b58] hover:bg-[#00a86b] hover:text-white transition"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Éditeur SQL */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1528] shadow-sm">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] font-semibold text-slate-400">
          <span>Éditeur SQL · Ctrl + Entrée pour exécuter</span>
          <button
            type="button"
            onClick={() => setSql(presets[0].sql)}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition"
          >
            <RotateCcw size={12} /> Réinitialiser
          </button>
        </div>
        <textarea
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              runQuery(sql);
            }
          }}
          rows={6}
          spellCheck={false}
          className="w-full resize-y bg-[#0B1528] p-4 font-mono text-xs sm:text-sm leading-6 text-emerald-300 outline-none placeholder:text-slate-500"
          placeholder="SELECT * FROM produits LIMIT 5;"
        />
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0F1D36] px-4 py-2.5">
          <span className="text-[11px] text-slate-400">
            {running
              ? engineReady
                ? "Exécution en cours…"
                : "Initialisation de la base formation_sql (quelques secondes au 1er clic)…"
              : elapsedMs !== null
              ? `${rows.length} ligne${rows.length > 1 ? "s" : ""} · ${elapsedMs} ms`
              : "Clique sur Exécuter pour voir le tableau résultat"}
          </span>
          <button
            type="button"
            onClick={() => runQuery(sql)}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-full bg-[#00a86b] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#008b58] transition disabled:opacity-60"
          >
            {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} className="fill-white" />}
            {running ? "Exécution…" : "Exécuter SQL"}
          </button>
        </div>
      </div>

      {/* Erreur SQL claire */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800">
          <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Erreur dans ta requête SQL</p>
            <p className="mt-0.5 font-mono text-xs">{error}</p>
          </div>
        </div>
      )}

      {infoMessage && (
        <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-[#008b58]">
          {infoMessage}
        </p>
      )}

      {/* Tableau résultat */}
      {columns.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className="bg-[#F4F7FA] text-[#0B2545]">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="border-b border-slate-200 px-3.5 py-2.5 font-mono text-xs font-extrabold whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-6 text-center text-slate-500">
                    La requête a réussi mais n&apos;a retourné aucune ligne.
                  </td>
                </tr>
              ) : (
                rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-emerald-50/40 transition">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2 text-slate-700 whitespace-nowrap font-medium"
                      >
                        {cell === null || cell === undefined ? (
                          <span className="italic text-slate-400">NULL</span>
                        ) : (
                          String(cell)
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
