"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, Play, RotateCcw } from "lucide-react";

type PyodideRuntime = {
  loadPackage?: (packages: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
};

type PyWindow = {
  loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideRuntime>;
  __koryxaPyodidePromise?: Promise<PyodideRuntime>;
  __koryxaDeBootPromise?: Promise<PyodideRuntime>;
};

type DePreset = {
  label: string;
  code: string;
  hint: string;
};

const PYODIDE_LOADER_URL = "/pyodide/pyodide.js";
const PYODIDE_INDEX_URL = "/pyodide/";

const DE_BOOTSTRAP = `
import csv, io, json, sqlite3, statistics
from collections import Counter, defaultdict

api_pages = []
customers = []
products = []
sales = []
conn = sqlite3.connect(":memory:")
conn.row_factory = sqlite3.Row

def _load_de_datasets(api_json, cust_csv, prod_csv, sales_csv):
    global api_pages, customers, products, sales
    api_pages = json.loads(api_json) if api_json else []
    customers = list(csv.DictReader(io.StringIO(cust_csv)))
    products = list(csv.DictReader(io.StringIO(prod_csv)))
    sales = list(csv.DictReader(io.StringIO(sales_csv)))

    cur = conn.cursor()
    cur.executescript("""
        DROP TABLE IF EXISTS fact_sales;
        DROP TABLE IF EXISTS dim_customers;
        DROP TABLE IF EXISTS dim_products;

        CREATE TABLE dim_customers (
            customer_id INTEGER PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            segment TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE dim_products (
            product_id INTEGER PRIMARY KEY,
            product_name TEXT NOT NULL,
            category TEXT NOT NULL,
            unit_price REAL NOT NULL CHECK (unit_price >= 0)
        );
        CREATE TABLE fact_sales (
            sale_id INTEGER PRIMARY KEY,
            customer_id INTEGER NOT NULL REFERENCES dim_customers(customer_id),
            product_id INTEGER NOT NULL REFERENCES dim_products(product_id),
            quantity INTEGER NOT NULL CHECK (quantity > 0),
            amount REAL NOT NULL CHECK (amount >= 0),
            sold_at TEXT NOT NULL,
            batch_id TEXT NOT NULL
        );
    """)
    cur.executemany(
        "INSERT OR REPLACE INTO dim_customers VALUES (?,?,?,?)",
        [(int(r["customer_id"]), r["email"], r["segment"], r["created_at"]) for r in customers],
    )
    cur.executemany(
        "INSERT OR REPLACE INTO dim_products VALUES (?,?,?,?)",
        [(int(r["product_id"]), r["product_name"], r["category"], float(r["unit_price"])) for r in products],
    )
    cur.executemany(
        "INSERT OR REPLACE INTO fact_sales VALUES (?,?,?,?,?,?,?)",
        [(int(r["sale_id"]), int(r["customer_id"]), int(r["product_id"]), int(r["quantity"]), float(r["amount"]), r["sold_at"], r["batch_id"]) for r in sales],
    )
    conn.commit()
    return f"Chargé : {len(customers)} clients, {len(products)} produits, {len(sales)} ventes, {len(api_pages)} pages API"

def run_sql(sql):
    cur = conn.cursor()
    cur.execute(sql)
    rows = cur.fetchall()
    if not rows:
        print("(0 ligne)")
        return []
    cols = rows[0].keys()
    print(" | ".join(f"{c}" for c in cols))
    print("-" * (len(" | ".join(cols)) + 6))
    for r in rows[:15]:
        print(" | ".join(str(r[c]) for c in cols))
    if len(rows) > 15:
        print(f"... ({len(rows)} lignes au total)")
    return [dict(r) for r in rows]
`;

function getPresetsForModule(moduleOrder: number): DePreset[] {
  if (moduleOrder <= 1) {
    return [
      {
        label: "1. Ingestion API paginée (api_sales_pages.json)",
        code: `all_items = []\nfor idx, page in enumerate(api_pages, 1):\n    items = page.get("items", page.get("data", [])) if isinstance(page, dict) else []\n    all_items.extend(items)\n    print(f"Page {idx} : {len(items)} enregistrements extraits")\nprint(f"Total API consolidé : {len(all_items)} | CSV sales : {len(sales)} | customers : {len(customers)} | products : {len(products)}")`,
        hint: "Observe la consommation paginée d'une API JSON avant stockage en zone raw.",
      },
      {
        label: "2. Audit multi-fichiers (batchs & segments)",
        code: `print("Batchs dans sales.csv :", Counter(r["batch_id"] for r in sales))\nprint("Segments clients      :", Counter(r["segment"] for r in customers))\nprint("Catégories produits   :", Counter(r["category"] for r in products))`,
        hint: "Contrôle instantané du volume et de la répartition avant de définir le schéma cible.",
      },
    ];
  }
  if (moduleOrder === 2 || moduleOrder === 3) {
    return [
      {
        label: "1. Contrôle clés étrangères & contraintes SQL",
        code: `run_sql("""\nSELECT\n  (SELECT COUNT(*) FROM dim_customers) AS nb_clients,\n  (SELECT COUNT(*) FROM dim_products) AS nb_produits,\n  (SELECT COUNT(*) FROM fact_sales) AS nb_ventes,\n  (SELECT COUNT(*) FROM fact_sales s LEFT JOIN dim_customers c ON c.customer_id = s.customer_id WHERE c.customer_id IS NULL) AS orphelins_clients,\n  (SELECT COUNT(*) FROM fact_sales s LEFT JOIN dim_products p ON p.product_id = s.product_id WHERE p.product_id IS NULL) AS orphelins_produits;\n""")`,
        hint: "Vérifie l'intégrité référentielle complète sur les 400 ventes, 100 clients et 30 produits.",
      },
      {
        label: "2. Validation contrat de données (schéma + bornes)",
        code: `required = {"sale_id", "customer_id", "product_id", "quantity", "amount", "sold_at", "batch_id"}\nerreurs = []\nfor r in sales:\n    if not required.issubset(r.keys()): erreurs.append(("schema", r.get("sale_id")))\n    if int(r["quantity"]) <= 0 or float(r["amount"]) < 0: erreurs.append(("range", r["sale_id"]))\nprint(f"Contrat vérifié sur {len(sales)} lignes -> {len(erreurs)} violation(s)")`,
        hint: "Un contrat de données bloque les dérives de schéma avant qu'elles ne cassent le warehouse.",
      },
    ];
  }
  if (moduleOrder === 4 || moduleOrder === 5) {
    return [
      {
        label: "1. Chargement incrémental par Watermark (sold_at)",
        code: `watermark = "2026-06-15T00:00:00Z"\ndelta = [r for r in sales if r["sold_at"] > watermark]\nprint(f"Watermark : {watermark}")\nprint(f"Lignes totales : {len(sales)} | Nouvelles lignes à charger (delta) : {len(delta)}")\nprint(f"Nouveau watermark après succès : {max(r['sold_at'] for r in delta)}")`,
        hint: "Ne retraiter que le delta après le watermark rend ton pipeline rapide et économique.",
      },
      {
        label: "2. Suite de 4 tests qualité + Quarantaine",
        code: `ids = [r["sale_id"] for r in sales]\ntests = {\n  "unicite_sale_id": len(ids) == len(set(ids)),\n  "quantite_positive": all(int(r["quantity"]) > 0 for r in sales),\n  "montant_non_negatif": all(float(r["amount"]) >= 0 for r in sales),\n  "email_valide_clients": all("@" in c["email"] for c in customers),\n}\nfor name, ok in tests.items():\n    print(f"[{'PASS' if ok else 'FAIL'}] {name}")`,
        hint: "Les tests automatisés séparent les lignes saines des anomalies envoyées en table de quarantaine.",
      },
    ];
  }
  if (moduleOrder === 6 || moduleOrder === 7) {
    return [
      {
        label: "1. Mart Analytique SQL (modèle en étoile / dbt)",
        code: `run_sql("""\nSELECT\n  p.category,\n  c.segment,\n  COUNT(*) AS nb_ventes,\n  SUM(s.quantity) AS unites,\n  ROUND(SUM(s.amount), 2) AS ca_total\nFROM fact_sales s\nJOIN dim_products p ON p.product_id = s.product_id\nJOIN dim_customers c ON c.customer_id = s.customer_id\nGROUP BY p.category, c.segment\nORDER BY ca_total DESC;\n""")`,
        hint: "C'est exactement la requête d'un modèle dbt Mart prêt pour la BI.",
      },
      {
        label: "2. Contrôle réconciliation Raw vs Mart",
        code: `raw_total = round(sum(float(r["amount"]) for r in sales), 2)\nmart_total = round(conn.execute("SELECT SUM(amount) FROM fact_sales").fetchone()[0], 2)\nprint(f"CA Raw  : {raw_total:,.2f}")\nprint(f"CA Mart : {mart_total:,.2f}")\nprint(f"Écart   : {abs(raw_total - mart_total):.4f} (attendu = 0.0000)")`,
        hint: "Un bon Data Engineer prouve toujours la conservation exacte des montants entre Raw et Mart.",
      },
    ];
  }
  // Modules 8, 9, 10, 11 : Airflow, Docker, Observabilité & CI/CD
  return [
    {
      label: "1. Simulation DAG Airflow + Logs JSON structurés",
      code: `import time\ndag = ["extract_api", "validate_contract", "load_raw", "dbt_run_marts", "dq_tests"]\nfor step in dag:\n    log = {"pipeline": "koryxa_sales_daily", "task": step, "status": "success", "rows": len(sales), "ts": "2026-12-31T08:00:00Z"}\n    print(json.dumps(log, ensure_ascii=False))`,
      hint: "Les logs JSON structurés facilitent l'alerting automatique et le diagnostic de panne en production.",
    },
    {
      label: "2. Test d'idempotence (relancer 2× le même batch)",
      code: `before = conn.execute("SELECT COUNT(*), ROUND(SUM(amount), 2) FROM fact_sales").fetchone()\n# Rejeu du même batch avec UPSERT (INSERT OR REPLACE)\nconn.executemany("INSERT OR REPLACE INTO fact_sales VALUES (?,?,?,?,?,?,?)", [(int(r["sale_id"]), int(r["customer_id"]), int(r["product_id"]), int(r["quantity"]), float(r["amount"]), r["sold_at"], r["batch_id"]) for r in sales[:50]])\nafter = conn.execute("SELECT COUNT(*), ROUND(SUM(amount), 2) FROM fact_sales").fetchone()\nprint(f"Avant rejeu : count={before[0]} | sum={before[1]:,.2f}")\nprint(f"Après rejeu : count={after[0]} | sum={after[1]:,.2f}")\nprint("Idempotence validée :", before == after)`,
      hint: "Un pipeline idempotent peut être relancé (backfill/retry Airflow) sans JAMAIS créer de doublons !",
    },
  ];
}

async function ensureDePyodide(): Promise<PyodideRuntime> {
  const w = window as unknown as PyWindow;
  if (w.__koryxaDeBootPromise) return w.__koryxaDeBootPromise;

  w.__koryxaDeBootPromise = (async () => {
    if (!w.__koryxaPyodidePromise) {
      w.__koryxaPyodidePromise = new Promise<PyodideRuntime>((resolve, reject) => {
        const boot = async () => {
          try {
            if (!w.loadPyodide) throw new Error("Pyodide introuvable");
            const py = await w.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
            resolve(py);
          } catch (e) {
            reject(e);
          }
        };
        if (w.loadPyodide) {
          boot();
          return;
        }
        const script = document.createElement("script");
        script.src = PYODIDE_LOADER_URL;
        script.async = true;
        script.onload = () => boot();
        script.onerror = () => reject(new Error("Impossible de charger le moteur Python/SQL local."));
        document.head.appendChild(script);
      });
    }

    const py = await w.__koryxaPyodidePromise;
    if (py.loadPackage) {
      await py.loadPackage("sqlite3");
    }
    await py.runPythonAsync(DE_BOOTSTRAP);

    const base = "/resources/data-engineering-python-sql";
    const [apiRes, custRes, prodRes, salesRes] = await Promise.all([
      fetch(`${base}/api_sales_pages.json`),
      fetch(`${base}/customers.csv`),
      fetch(`${base}/products.csv`),
      fetch(`${base}/sales.csv`),
    ]);
    const apiTxt = apiRes.ok ? await apiRes.text() : "[]";
    const custTxt = custRes.ok ? await custRes.text() : "";
    const prodTxt = prodRes.ok ? await prodRes.text() : "";
    const salesTxt = salesRes.ok ? await salesRes.text() : "";

    await py.runPythonAsync(
      `_load_de_datasets(${JSON.stringify(apiTxt)}, ${JSON.stringify(custTxt)}, ${JSON.stringify(prodTxt)}, ${JSON.stringify(salesTxt)})`
    );
    return py;
  })();

  return w.__koryxaDeBootPromise;
}

export default function DataEngineeringLab({ moduleOrder }: { moduleOrder: number }) {
  const presets = useMemo(() => getPresetsForModule(moduleOrder), [moduleOrder]);
  const [code, setCode] = useState<string>(presets[0]?.code || "");
  const [activeHint, setActiveHint] = useState<string>(presets[0]?.hint || "");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const pyRef = useRef<PyodideRuntime | null>(null);

  useEffect(() => {
    const first = presets[0];
    if (first) {
      setCode(first.code);
      setActiveHint(first.hint);
      setOutput("");
      setError("");
    }
  }, [presets]);

  const runCode = useCallback(
    async (scriptText = code) => {
      setRunning(true);
      setError("");
      try {
        const py = pyRef.current || (await ensureDePyodide());
        pyRef.current = py;
        setReady(true);
        const wrapped = `
import io as _io, contextlib as _cl
_buf = _io.StringIO()
with _cl.redirect_stdout(_buf):
${scriptText
  .split("\n")
  .map((line) => "    " + line)
  .join("\n")}
_buf.getvalue()
`;
        const res = await py.runPythonAsync(wrapped);
        setOutput(String(res ?? "").trim() || "(Exécuté sans sortie texte)");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erreur d'exécution pipeline");
      } finally {
        setRunning(false);
      }
    },
    [code]
  );

  return (
    <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_18px_rgba(11,37,69,0.06)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Database size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Labo Data Engineering · Python + SQL + API JSON + 400 ventes préchargés
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Exécute tes pipelines ETL, tests qualité et requêtes Warehouse en direct
            </h2>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58]">
          {ready ? (
            <>
              <CheckCircle2 size={13} /> Python + SQL prêt
            </>
          ) : (
            <>
              <Database size={13} /> Chargement au 1er clic (~2 s)
            </>
          )}
        </span>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">
          Pipelines guidés du Module {moduleOrder} (variables :{" "}
          <code className="font-mono text-[#0B2545]">api_pages</code>,{" "}
          <code className="font-mono text-[#0B2545]">sales</code>,{" "}
          <code className="font-mono text-[#0B2545]">customers</code>,{" "}
          <code className="font-mono text-[#0B2545]">products</code>,{" "}
          <code className="font-mono text-[#0B2545]">run_sql(...)</code>,{" "}
          <code className="font-mono text-[#0B2545]">conn</code>) :
        </p>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setCode(p.code);
                setActiveHint(p.hint);
                runCode(p.code);
              }}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50/60 hover:text-[#008b58] transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-3">
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={6}
          spellCheck={false}
          className="w-full rounded-xl border border-slate-200 bg-[#0B1528] p-4 font-mono text-xs sm:text-sm text-emerald-300 leading-6 outline-none focus:border-[#00a86b]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {activeHint ? (
            <p className="text-xs text-slate-600 flex-1">
              <strong className="text-[#0B2545]">À observer :</strong> {activeHint}
            </p>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => runCode(code)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00a86b] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-xs hover:bg-[#008b58] transition disabled:opacity-50"
            >
              {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
              {running ? "Exécution…" : "Exécuter le pipeline"}
            </button>
            <button
              type="button"
              onClick={() => {
                const first = presets[0];
                if (first) {
                  setCode(first.code);
                  setActiveHint(first.hint);
                  setOutput("");
                  setError("");
                }
              }}
              title="Réinitialiser"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:border-[#0B2545] hover:text-[#0B2545] transition"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-2.5 text-xs font-mono text-rose-800 whitespace-pre-wrap">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {output && (
        <div className="rounded-2xl border border-emerald-200/80 overflow-hidden">
          <div className="bg-emerald-50/80 px-4 py-2.5 border-b border-emerald-200/80 text-xs font-extrabold uppercase tracking-wider text-[#008b58]">
            Sortie Pipeline Python / SQL
          </div>
          <pre className="bg-[#0B1528] p-4 font-mono text-xs sm:text-sm text-emerald-200 overflow-x-auto leading-6">
            {output}
          </pre>
        </div>
      )}
    </section>
  );
}
