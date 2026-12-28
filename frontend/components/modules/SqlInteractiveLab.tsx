"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  { name: "produits", desc: "6 produits" },
  { name: "clients", desc: "40 clients" },
  { name: "ventes", desc: "120 ventes" },
  { name: "objectifs", desc: "12 mois" },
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
  if (moduleOrder === 1) {
    return [
      {
        label: "1. PME & Grands comptes (R01/R02)",
        sql: "SELECT code_client, client, segment, code_region\nFROM clients\nWHERE segment IN ('PME', 'Grand compte')\n  AND code_region IN ('R01', 'R02')\nORDER BY segment ASC, client ASC;",
      },
      {
        label: "2. Ventes Janvier (qté ≥ 4)",
        sql: "SELECT id_vente, date_vente, code_produit, quantite, canal\nFROM ventes\nWHERE date_vente BETWEEN '2026-01-01' AND '2026-01-31'\n  AND quantite >= 4\nORDER BY date_vente ASC;",
      },
      {
        label: "3. Canaux distincts",
        sql: "SELECT DISTINCT canal\nFROM ventes\nORDER BY canal ASC;",
      },
      {
        label: "4. Contrôle NULL & LIKE",
        sql: "SELECT code_client, client, email\nFROM clients\nWHERE client LIKE '%01%'\n  AND email IS NOT NULL\nORDER BY code_client;",
      },
    ];
  }
  if (moduleOrder === 2) {
    return [
      {
        label: "1. Statut de marge (CASE)",
        sql: "SELECT\n  v.id_vente,\n  v.date_vente,\n  p.produit,\n  v.quantite,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge,\n  ROUND(((v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0) / NULLIF(v.quantite * p.prix_unitaire, 0), 1) AS taux_marge_pct,\n  CASE\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'\n    ELSE 'Faible'\n  END AS statut_marge\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nORDER BY marge DESC, v.id_vente\nLIMIT 10;",
      },
      {
        label: "2. Répartition Fort / Moyen / Faible",
        sql: "SELECT\n  CASE\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 300000 THEN 'Fort'\n    WHEN v.quantite * (p.prix_unitaire - p.cout_unitaire) >= 150000 THEN 'Moyen'\n    ELSE 'Faible'\n  END AS statut_marge,\n  COUNT(*) AS nb_ventes\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nGROUP BY statut_marge\nORDER BY nb_ventes DESC;",
      },
      {
        label: "3. Nettoyage CRM (COALESCE & SPLIT_PART)",
        sql: "SELECT\n  code_client,\n  CONCAT(client, ' - ', segment) AS libelle_client,\n  COALESCE(LOWER(TRIM(email)), 'Email non renseigné') AS email_propre,\n  SPLIT_PART(LOWER(TRIM(email)), '@', 2) AS domaine_email\nFROM clients\nORDER BY code_client\nLIMIT 10;",
      },
      {
        label: "4. Dates (DATE_TRUNC & EXTRACT)",
        sql: "SELECT\n  id_vente,\n  date_vente,\n  DATE_TRUNC('month', date_vente) AS mois_vente,\n  EXTRACT(YEAR FROM date_vente) AS annee,\n  EXTRACT(MONTH FROM date_vente) AS mois_num\nFROM ventes\nORDER BY date_vente\nLIMIT 10;",
      },
    ];
  }
  if (moduleOrder === 3) {
    return [
      {
        label: "1. Synthèse KPI globaux",
        sql: "SELECT\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total,\n  SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale,\n  ROUND((SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) * 100.0) / NULLIF(SUM(v.quantite * p.prix_unitaire), 0), 1) AS taux_marge_global_pct\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit;",
      },
      {
        label: "2. KPI par région",
        sql: "SELECT\n  r.region,\n  r.responsable,\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite) AS qte_totale,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total,\n  SUM(v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge_totale\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c ON c.code_client = v.code_client\nINNER JOIN regions r ON r.code_region = c.code_region\nGROUP BY r.region, r.responsable\nORDER BY ca_total DESC, r.region ASC;",
      },
      {
        label: "3. Segments > 35M (HAVING)",
        sql: "SELECT\n  c.segment,\n  COUNT(*) AS nb_ventes,\n  COUNT(DISTINCT v.code_client) AS clients_actifs,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c ON c.code_client = v.code_client\nGROUP BY c.segment\nHAVING SUM(v.quantite * p.prix_unitaire) > 35000000\nORDER BY ca_total DESC;",
      },
      {
        label: "4. Pivot CA par canal (CASE / FILTER)",
        sql: "SELECT\n  r.region,\n  SUM(CASE WHEN v.canal = 'Boutique'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_boutique,\n  SUM(CASE WHEN v.canal = 'En ligne'   THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_en_ligne,\n  SUM(CASE WHEN v.canal = 'Partenaire' THEN v.quantite * p.prix_unitaire ELSE 0 END) AS ca_partenaire,\n  SUM(v.quantite * p.prix_unitaire) AS ca_total\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c ON c.code_client = v.code_client\nINNER JOIN regions r ON r.code_region = c.code_region\nGROUP BY r.region\nORDER BY r.region;",
      },
    ];
  }
  if (moduleOrder === 4) {
    return [
      {
        label: "1. Ventes enrichies (4 tables)",
        sql: "SELECT\n  v.id_vente,\n  v.date_vente,\n  p.produit,\n  c.client,\n  c.segment,\n  r.region,\n  v.quantite,\n  (v.quantite * p.prix_unitaire) AS chiffre_affaires,\n  (v.quantite * (p.prix_unitaire - p.cout_unitaire)) AS marge\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nINNER JOIN clients c  ON c.code_client  = v.code_client\nINNER JOIN regions r  ON r.code_region  = c.code_region\nORDER BY v.date_vente, v.id_vente\nLIMIT 10;",
      },
      {
        label: "2. Contrôle cardinalité (avant/après)",
        sql: "SELECT\n  (SELECT COUNT(*) FROM ventes) AS nb_ventes_source,\n  (SELECT SUM(quantite) FROM ventes) AS qte_source,\n  (SELECT COUNT(*)\n   FROM ventes v\n   INNER JOIN produits p ON p.code_produit = v.code_produit\n   INNER JOIN clients c  ON c.code_client  = v.code_client\n   INNER JOIN regions r  ON r.code_region  = c.code_region) AS nb_ventes_enrichies,\n  (SELECT SUM(v.quantite)\n   FROM ventes v\n   INNER JOIN produits p ON p.code_produit = v.code_produit\n   INNER JOIN clients c  ON c.code_client  = v.code_client\n   INNER JOIN regions r  ON r.code_region  = c.code_region) AS qte_enrichie;",
      },
      {
        label: "3. Catalogue complet (LEFT JOIN)",
        sql: "SELECT\n  p.code_produit,\n  p.produit,\n  p.categorie,\n  COUNT(v.id_vente) AS nb_ventes,\n  COALESCE(SUM(v.quantite * p.prix_unitaire), 0) AS ca_total\nFROM produits p\nLEFT JOIN ventes v ON v.code_produit = p.code_produit\nGROUP BY p.code_produit, p.produit, p.categorie\nORDER BY ca_total DESC, p.code_produit;",
      },
      {
        label: "4. Anti-jointure : produits jamais vendus",
        sql: "SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire\nFROM produits p\nLEFT JOIN ventes v ON v.code_produit = p.code_produit\nWHERE v.id_vente IS NULL\nORDER BY p.code_produit;",
      },
    ];
  }
  if (moduleOrder === 5) {
    return [
      {
        label: "1. Ventes > panier moyen (scalaire)",
        sql: "SELECT\n  v.id_vente,\n  v.date_vente,\n  p.produit,\n  v.quantite,\n  (v.quantite * p.prix_unitaire) AS ca_vente\nFROM ventes v\nINNER JOIN produits p ON p.code_produit = v.code_produit\nWHERE (v.quantite * p.prix_unitaire) > (\n  SELECT AVG(v2.quantite * p2.prix_unitaire)\n  FROM ventes v2\n  INNER JOIN produits p2 ON p2.code_produit = v2.code_produit\n)\nORDER BY ca_vente DESC, v.id_vente\nLIMIT 10;",
      },
      {
        label: "2. Clients > CA moyen (table dérivée)",
        sql: "SELECT\n  t.code_client,\n  c.client,\n  c.segment,\n  t.ca_client\nFROM (\n  SELECT v.code_client, SUM(v.quantite * p.prix_unitaire) AS ca_client\n  FROM ventes v\n  INNER JOIN produits p ON p.code_produit = v.code_produit\n  GROUP BY v.code_client\n) AS t\nINNER JOIN clients c ON c.code_client = t.code_client\nWHERE t.ca_client > (\n  SELECT AVG(s.ca_client)\n  FROM (\n    SELECT v2.code_client, SUM(v2.quantite * p2.prix_unitaire) AS ca_client\n    FROM ventes v2\n    INNER JOIN produits p2 ON p2.code_produit = v2.code_produit\n    GROUP BY v2.code_client\n  ) AS s\n)\nORDER BY t.ca_client DESC, t.code_client;",
      },
      {
        label: "3. Clients VIP qté = 5 (EXISTS)",
        sql: "SELECT c.code_client, c.client, c.segment, c.code_region\nFROM clients c\nWHERE EXISTS (\n  SELECT 1\n  FROM ventes v\n  WHERE v.code_client = c.code_client\n    AND v.quantite = 5\n)\nORDER BY c.code_client;",
      },
      {
        label: "4. Produits jamais vendus (NOT EXISTS)",
        sql: "SELECT p.code_produit, p.produit, p.categorie, p.prix_unitaire\nFROM produits p\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM ventes v\n  WHERE v.code_produit = p.code_produit\n)\nORDER BY p.code_produit;",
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

# Fonctions de compatibilité PostgreSQL pour le Laboratoire SQL navigateur
def _pg_date_trunc(part, val):
    if val is None:
        return None
    s = str(val).strip()
    p = (part or "").strip().lower()
    if p == "month" and len(s) >= 7:
        return s[:7] + "-01"
    if p == "year" and len(s) >= 4:
        return s[:4] + "-01-01"
    if p == "day" and len(s) >= 10:
        return s[:10]
    return s

def _pg_split_part(val, delim, pos):
    if val is None or delim is None or pos is None:
        return None
    parts = str(val).split(str(delim))
    idx = int(pos) - 1
    if 0 <= idx < len(parts):
        return parts[idx]
    return ""

def _pg_concat(*args):
    return "".join("" if a is None else str(a) for a in args)

def _pg_left(val, n):
    if val is None or n is None:
        return None
    return str(val)[: max(0, int(n))]

def _pg_right(val, n):
    if val is None or n is None:
        return None
    k = max(0, int(n))
    return "" if k == 0 else str(val)[-k:]

def _pg_initcap(val):
    return None if val is None else str(val).title()

def _pg_to_char(val, fmt):
    if val is None:
        return None
    s = str(val).strip()
    f = (fmt or "").strip().upper()
    if f == "YYYY-MM" and len(s) >= 7:
        return s[:7]
    if f == "DD/MM/YYYY" and len(s) >= 10:
        return f"{s[8:10]}/{s[5:7]}/{s[0:4]}"
    return s

_koryxa_conn.create_function("DATE_TRUNC", 2, _pg_date_trunc)
_koryxa_conn.create_function("SPLIT_PART", 3, _pg_split_part)
_koryxa_conn.create_function("CONCAT", -1, _pg_concat)
_koryxa_conn.create_function("LEFT", 2, _pg_left)
_koryxa_conn.create_function("RIGHT", 2, _pg_right)
_koryxa_conn.create_function("INITCAP", 1, _pg_initcap)
_koryxa_conn.create_function("TO_CHAR", 2, _pg_to_char)

def _rewrite_extract(match):
    field = match.group(1).strip().upper()
    expr = match.group(2).strip()
    fmt_map = {"YEAR": "%Y", "MONTH": "%m", "DAY": "%d", "DOW": "%w"}
    if field == "QUARTER":
        return f"((CAST(strftime('%m', {expr}) AS INTEGER) - 1) / 3 + 1)"
    fmt = fmt_map.get(field)
    if not fmt:
        return match.group(0)
    return f"CAST(strftime('{fmt}', {expr}) AS INTEGER)"

def _run_koryxa_sql(raw_sql):
    cleaned = raw_sql.strip()
    if not cleaned:
        return json.dumps({"error": "Écris une requête SQL avant d'exécuter."})
    # Compatibilité légère avec le préfixe de schéma et la syntaxe PostgreSQL
    cleaned = re.sub(r"\\bformation_sql\\.", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bSET\\s+search_path[^;]*;?", "", cleaned, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"::(numeric|integer|int|float|real|text|date)\\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bILIKE\\b", "LIKE", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bEXTRACT\\s*\\(\\s*(YEAR|MONTH|DAY|DOW|QUARTER)\\s+FROM\\s+([^)]+)\\)", _rewrite_extract, cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\\bNULLS\\s+(FIRST|LAST)\\b", "", cleaned, flags=re.IGNORECASE)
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

  useEffect(() => {
    setSql(getPresetsForModule(moduleOrder)[0].sql);
    setColumns([]);
    setRows([]);
    setError(null);
    setInfoMessage(null);
  }, [moduleOrder]);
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
