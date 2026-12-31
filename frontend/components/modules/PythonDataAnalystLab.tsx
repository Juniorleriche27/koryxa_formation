"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Code2, Loader2, Play, RotateCcw } from "lucide-react";

type PyodideRuntime = {
  runPythonAsync: (code: string) => Promise<unknown>;
};

type PyWindow = {
  loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideRuntime>;
  __koryxaPyodidePromise?: Promise<PyodideRuntime>;
  __koryxaPydaBootPromise?: Promise<PyodideRuntime>;
};

type PyPreset = {
  label: string;
  code: string;
  hint: string;
};

const PYODIDE_LOADER_URL = "/pyodide/pyodide.js";
const PYODIDE_INDEX_URL = "/pyodide/";

const PYTHON_DA_BOOTSTRAP = `
import csv, io, math, statistics
from collections import Counter, defaultdict

ventes_brut = []
ventes = []

def _to_float(v, default=0.0):
    try:
        s = str(v).strip().replace(",", ".")
        return float(s) if s != "" else default
    except Exception:
        return default

def _load_pyda_datasets(brut_csv, propre_csv):
    global ventes_brut, ventes
    ventes_brut = list(csv.DictReader(io.StringIO(brut_csv)))
    ventes = []
    for r in csv.DictReader(io.StringIO(propre_csv)):
        ventes.append({
            "id_transaction": r["id_transaction"].strip(),
            "date_heure": r["date_heure"].strip(),
            "annee": r["date_heure"][:4],
            "mois": r["date_heure"][:7],
            "nom_client": r["nom_client"].strip(),
            "ville": r["ville"].strip(),
            "pays": r["pays"].strip(),
            "canal_acquisition": r["canal_acquisition"].strip(),
            "formation_achetee": r["formation_achetee"].strip(),
            "type_offre": r["type_offre"].strip(),
            "montant_brut": _to_float(r["montant_brut"]),
            "remise_pourcent": _to_float(r["remise_pourcent"]),
            "montant_net": _to_float(r["montant_net"]),
            "mode_paiement": r["mode_paiement"].strip(),
            "statut_paiement": r["statut_paiement"].strip(),
            "note_satisfaction": _to_float(r["note_satisfaction"], None),
        })
    return f"{len(ventes_brut)} brutes, {len(ventes)} propres"

def groupby_sum(rows, key, val="montant_net"):
    acc = defaultdict(float)
    for r in rows:
        acc[r[key]] += float(r.get(val, 0) or 0)
    return sorted(acc.items(), key=lambda kv: kv[1], reverse=True)

def ascii_bar(items, width=28):
    if not items:
        return
    mx = max(v for _, v in items) or 1
    for k, v in items:
        bar = "#" * max(1, int(round((v / mx) * width)))
        print(f"{str(k):28s} | {bar:<28s} | {v:>12,.0f}")
`;

function getPresetsForModule(moduleOrder: number): PyPreset[] {
  if (moduleOrder === 0) {
    return [
      {
        label: "1. Vérifier Python & taille des CSV KORYXA",
        code: `import sys\nprint("Python :", sys.version.split()[0])\nprint(f"Fichier brut   : {len(ventes_brut)} transactions")\nprint(f"Fichier propre : {len(ventes)} transactions")\nprint("Colonnes :", list(ventes[0].keys()))`,
        hint: "Python 3.12 tourne directement dans ton navigateur avec les 2 835 transactions brutes et 2 800 propres de KORYXA.",
      },
      {
        label: "2. Aperçu des 3 premières transactions",
        code: `for row in ventes[:3]:\n    print(row["id_transaction"], "|", row["pays"], "|", row["formation_achetee"], "|", f"{row['montant_net']:,.0f} FCFA")`,
        hint: "Chaque ligne du CSV est un dictionnaire Python facile à inspecter et transformer.",
      },
    ];
  }
  if (moduleOrder === 1) {
    return [
      {
        label: "1. Fonction métier de remise & marge",
        code: `def calculer_net(brut, remise_pct):\n    return round(brut * (1 - remise_pct / 100), 2)\n\nfor prix, rem in [(49000, 0), (29000, 10), (35000, 20)]:\n    print(f"Brut {prix:>6,} FCFA (-{rem:2d}%) -> Net = {calculer_net(prix, rem):>8,.0f} FCFA")`,
        hint: "Une fonction propre encapsule la règle métier et évite tout copier-coller fragile.",
      },
      {
        label: "2. Compréhensions de listes sur les ventes Wave",
        code: `wave_payees = [r["montant_net"] for r in ventes if r["mode_paiement"] == "Wave" and r["statut_paiement"] == "Payé"]\nprint(f"Transactions Wave payées : {len(wave_payees)}")\nprint(f"CA Wave payé             : {sum(wave_payees):,.0f} FCFA")\nprint(f"Panier moyen Wave        : {sum(wave_payees)/len(wave_payees):,.0f} FCFA")`,
        hint: "Les compréhensions de listes filtrent et transforment 2 800 lignes en 1 ligne lisible.",
      },
    ];
  }
  if (moduleOrder === 2) {
    return [
      {
        label: "1. Calcul vectorisé : CA, moyenne, écart-type, percentiles",
        code: `montants = [r["montant_net"] for r in ventes if r["statut_paiement"] == "Payé"]\ns = sorted(montants)\nn = len(s)\nprint(f"N payées   : {n}")\nprint(f"CA Total   : {sum(s):,.0f} FCFA")\nprint(f"Moyenne    : {statistics.mean(s):,.0f} FCFA | Médiane : {statistics.median(s):,.0f} FCFA")\nprint(f"Écart-type : {statistics.stdev(s):,.0f} FCFA | P90 : {s[int(0.9*n)]:,.0f} FCFA")`,
        hint: "Toujours comparer moyenne, médiane et percentiles avant de résumer une distribution financière.",
      },
      {
        label: "2. Normalisation Min-Max & Z-score",
        code: `montants = [r["montant_net"] for r in ventes if r["statut_paiement"] == "Payé"]\nmu, sigma = statistics.mean(montants), statistics.stdev(montants)\nzscores = [(x - mu) / sigma for x in montants]\nprint(f"Z-score min={min(zscores):.2f} | max={max(zscores):.2f} | >2σ : {sum(1 for z in zscores if z > 2)} ventes")`,
        hint: "La standardisation Z-score repère instantanément les ventes exceptionnellement élevées.",
      },
    ];
  }
  if (moduleOrder === 3) {
    return [
      {
        label: "1. GroupBy : CA net par formation (Payé)",
        code: `payees = [r for r in ventes if r["statut_paiement"] == "Payé"]\nfor form, ca in groupby_sum(payees, "formation_achetee"):\n    print(f"{form:35s} : {ca:>12,.0f} FCFA")`,
        hint: "Équivalent direct de df[df['statut_paiement']=='Payé'].groupby('formation_achetee')['montant_net'].sum().",
      },
      {
        label: "2. Répartition par pays et mode de paiement",
        code: `payees = [r for r in ventes if r["statut_paiement"] == "Payé"]\nprint("--- TOP PAYS ---")\nfor k, v in groupby_sum(payees, "pays"):\n    print(f"  {k:18s} : {v:>11,.0f} FCFA")\nprint("--- MODES DE PAIEMENT ---")\nprint(Counter(r["mode_paiement"] for r in payees))`,
        hint: "Compare en 1 seconde les pays moteurs et la part de Mobile Money (Wave, Orange Money, MTN).",
      },
    ];
  }
  if (moduleOrder === 4) {
    return [
      {
        label: "1. Audit qualité : doublons & espaces sales (Brut)",
        code: `ids = [r["id_transaction"] for r in ventes_brut]\ndoublons = len(ids) - len(set(ids))\ncanaux_bruts = Counter(r["canal_acquisition"] for r in ventes_brut)\nprint(f"Lignes brutes : {len(ventes_brut)} | Doublons exacts d'ID : {doublons}")\nprint("Canaux bruts (repère les espaces !) :")\nfor k, v in canaux_bruts.most_common(12):\n    print(f"  {repr(k):22s} : {v}")`,
        hint: "Regarde la différence entre ' site web ' et 'Site Web' dans le brut : sans .strip().title(), tes KPI sont faux !",
      },
      {
        label: "2. Pipeline de nettoyage reproductible",
        code: `vus = set()\npropre = []\nfor r in ventes_brut:\n    tid = r["id_transaction"].strip()\n    if tid in vus: continue\n    vus.add(tid)\n    c = r["canal_acquisition"].strip().title()\n    propre.append({**r, "canal_propre": c})\nprint(f"Avant : {len(ventes_brut)} -> Après déduplication : {len(propre)}")\nprint("Canaux propres :", Counter(r["canal_propre"] for r in propre))`,
        hint: "De 2 835 lignes brutes, on retrouve exactement 2 800 transactions uniques et des canaux harmonisés.",
      },
    ];
  }
  if (moduleOrder === 5) {
    return [
      {
        label: "1. Graphique barres : CA par canal d'acquisition",
        code: `payees = [r for r in ventes if r["statut_paiement"] == "Payé"]\nascii_bar(groupby_sum(payees, "canal_acquisition"))`,
        hint: "Toujours trier les catégories par valeur décroissante pour rendre la lecture immédiate.",
      },
      {
        label: "2. Graphique barres : CA par pays UEMOA/CEMAC",
        code: `payees = [r for r in ventes if r["statut_paiement"] == "Payé"]\nascii_bar(groupby_sum(payees, "pays"))`,
        hint: "Vérifie les chiffres exacts avant de tracer tes graphiques Matplotlib/Seaborn dans Jupyter.",
      },
    ];
  }
  if (moduleOrder === 6) {
    return [
      {
        label: "1. EDA : Taux de paiement réussi par mode",
        code: `by_mode = defaultdict(lambda: [0, 0])\nfor r in ventes:\n    by_mode[r["mode_paiement"]][0] += 1\n    if r["statut_paiement"] == "Payé":\n        by_mode[r["mode_paiement"]][1] += 1\nfor mode, (tot, ok) in sorted(by_mode.items()):\n    print(f"{mode:18s} : {ok:4d}/{tot:4d} payés ({ok/tot*100:.1f}%)")`,
        hint: "L'EDA révèle si un mode de paiement a plus d'échecs que les autres — un levier direct de chiffre d'affaires !",
      },
      {
        label: "2. EDA : Satisfaction moyenne par formation",
        code: `by_f = defaultdict(list)\nfor r in ventes:\n    if r["note_satisfaction"] is not None:\n        by_f[r["formation_achetee"]].append(r["note_satisfaction"])\nfor f, notes in sorted(by_f.items(), key=lambda kv: statistics.mean(kv[1]), reverse=True):\n    print(f"{f:35s} : {statistics.mean(notes):.2f}/5 (n={len(notes)})")`,
        hint: "Croise volume de ventes et satisfaction pour repérer les produits stars et les axes d'amélioration.",
      },
    ];
  }
  // Module 7 : Projet final
  return [
    {
      label: "1. Scorecard Exécutive CODIR (Projet Final)",
      code: `payees = [r for r in ventes if r["statut_paiement"] == "Payé"]\nca_net = sum(r["montant_net"] for r in payees)\nca_brut = sum(r["montant_brut"] for r in payees)\ntaux_conv = len(payees) / len(ventes) * 100\ntop_canal, top_canal_ca = groupby_sum(payees, "canal_acquisition")[0]\ntop_form, top_form_ca = groupby_sum(payees, "formation_achetee")[0]\nprint(f"Transactions uniques : {len(ventes)} | Payées : {len(payees)} ({taux_conv:.1f}%)")\nprint(f"CA Brut : {ca_brut:,.0f} FCFA | CA Net encaissé : {ca_net:,.0f} FCFA")\nprint(f"Remise moyenne effective : {(1 - ca_net/ca_brut)*100:.2f}%")\nprint(f"Top Canal     : {top_canal} ({top_canal_ca:,.0f} FCFA)")\nprint(f"Top Formation : {top_form} ({top_form_ca:,.0f} FCFA)")`,
      hint: "Base chiffrée irréfutable pour ton rapport exécutif de fin de parcours.",
    },
    {
      label: "2. Évolution mensuelle du CA encaissé",
      code: `payees = [r for r in ventes if r["statut_paiement"] == "Payé"]\npar_mois = sorted(groupby_sum(payees, "mois"), key=lambda kv: kv[0])\nfor m, ca in par_mois[-8:]:\n    print(f"{m} : {ca:>11,.0f} FCFA")`,
      hint: "Observe la tendance des derniers mois pour formuler des recommandations chiffrées.",
    },
  ];
}

async function ensurePydaPyodide(): Promise<PyodideRuntime> {
  const w = window as unknown as PyWindow;
  if (w.__koryxaPydaBootPromise) return w.__koryxaPydaBootPromise;

  w.__koryxaPydaBootPromise = (async () => {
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
        script.onerror = () => reject(new Error("Impossible de charger le moteur Python local."));
        document.head.appendChild(script);
      });
    }

    const py = await w.__koryxaPyodidePromise;
    await py.runPythonAsync(PYTHON_DA_BOOTSTRAP);

    const [brutRes, propreRes] = await Promise.all([
      fetch("/resources/python-data-analyst/ventes_koryxa.csv"),
      fetch("/resources/python-data-analyst/ventes_koryxa_entreprises_propre.csv"),
    ]);
    const brutCsv = brutRes.ok ? await brutRes.text() : "";
    const propreCsv = propreRes.ok ? await propreRes.text() : "";
    await py.runPythonAsync(
      `_load_pyda_datasets(${JSON.stringify(brutCsv)}, ${JSON.stringify(propreCsv)})`
    );
    return py;
  })();

  return w.__koryxaPydaBootPromise;
}

export default function PythonDataAnalystLab({ moduleOrder }: { moduleOrder: number }) {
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
        const py = pyRef.current || (await ensurePydaPyodide());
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
        setError(err instanceof Error ? err.message : "Erreur d'exécution Python");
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
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Code2 size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Labo Python Data Analyst · 2 835 transactions KORYXA préchargées
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Écris et exécute ton code Python en direct (zéro installation)
            </h2>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58]">
          {ready ? (
            <>
              <CheckCircle2 size={13} /> Python 3.12 prêt
            </>
          ) : (
            <>
              <Code2 size={13} /> Chargement au 1er clic (~2 s)
            </>
          )}
        </span>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">
          Scripts guidés du Module {moduleOrder} (variables préchargées :{" "}
          <code className="font-mono text-[#0B2545]">ventes_brut</code>,{" "}
          <code className="font-mono text-[#0B2545]">ventes</code>,{" "}
          <code className="font-mono text-[#0B2545]">groupby_sum</code>,{" "}
          <code className="font-mono text-[#0B2545]">ascii_bar</code>) :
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
              {running ? "Exécution…" : "Exécuter Python"}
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
            Résultat Console Python
          </div>
          <pre className="bg-[#0B1528] p-4 font-mono text-xs sm:text-sm text-emerald-200 overflow-x-auto leading-6">
            {output}
          </pre>
        </div>
      )}
    </section>
  );
}
