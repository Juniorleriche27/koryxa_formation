"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Code2, Loader2, Play, RotateCcw } from "lucide-react";

type PyodideRuntime = {
  runPythonAsync: (code: string) => Promise<unknown>;
};

type PyWindow = {
  loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideRuntime>;
  __koryxaPyodidePromise?: Promise<PyodideRuntime>;
  __koryxaMlBootPromise?: Promise<PyodideRuntime>;
};

type MlPreset = {
  label: string;
  code: string;
  hint: string;
};

const PYODIDE_LOADER_URL = "/pyodide/pyodide.js";
const PYODIDE_INDEX_URL = "/pyodide/";

const PYTHON_ML_BOOTSTRAP = `
import csv, io, math, random, statistics
from collections import Counter, defaultdict

churn_rows = []
immo_rows = []

def _load_ml_datasets(churn_csv, immo_csv):
    global churn_rows, immo_rows
    churn_rows = []
    for r in csv.DictReader(io.StringIO(churn_csv)):
        churn_rows.append({
            "client_id": int(r["client_id"]),
            "anciennete_mois": float(r["anciennete_mois"]),
            "montant_mensuel": float(r["montant_mensuel"]),
            "tickets_90j": float(r["tickets_90j"]),
            "usage_30j": float(r["usage_30j"]),
            "type_contrat": r["type_contrat"].strip(),
            "canal": r["canal"].strip(),
            "churn_30j": int(r["churn_30j"]),
        })
    immo_rows = []
    for r in csv.DictReader(io.StringIO(immo_csv)):
        immo_rows.append({
            "bien_id": int(r["bien_id"]),
            "surface_m2": float(r["surface_m2"]),
            "pieces": float(r["pieces"]),
            "age_bien": float(r["age_bien"]),
            "distance_centre_km": float(r["distance_centre_km"]),
            "prix": float(r["prix"]),
        })
    return f"{len(churn_rows)} churn, {len(immo_rows)} immo"

def stratified_split(rows, y_key="churn_30j", test_size=0.25, seed=42):
    rng = random.Random(seed)
    by_y = defaultdict(list)
    for r in rows:
        by_y[r[y_key]].append(r)
    tr, te = [], []
    for cls, grp in by_y.items():
        g = list(grp)
        rng.shuffle(g)
        cut = max(1, int(round(len(g) * test_size)))
        te.extend(g[:cut])
        tr.extend(g[cut:])
    rng.shuffle(tr); rng.shuffle(te)
    return tr, te

def random_split(rows, test_size=0.25, seed=42):
    rng = random.Random(seed)
    g = list(rows)
    rng.shuffle(g)
    cut = max(1, int(round(len(g) * test_size)))
    return g[cut:], g[:cut]

def encode_churn_features(rows, engineered=False):
    names = ["anciennete_mois", "montant_mensuel", "tickets_90j", "usage_30j", "is_mensuel", "is_web"]
    if engineered:
        names += ["tickets_par_usage", "revenu_cumule_est"]
    X = []
    for r in rows:
        v = [
            r["anciennete_mois"], r["montant_mensuel"], r["tickets_90j"], r["usage_30j"],
            1.0 if r["type_contrat"] == "Mensuel" else 0.0,
            1.0 if r["canal"] == "Web" else 0.0,
        ]
        if engineered:
            v.append(r["tickets_90j"] / (r["usage_30j"] + 1.0))
            v.append(r["anciennete_mois"] * r["montant_mensuel"])
        X.append(v)
    y = [r["churn_30j"] for r in rows]
    return X, y, names

def fit_scaler(X_train):
    d = len(X_train[0])
    means = [sum(x[j] for x in X_train) / len(X_train) for j in range(d)]
    stds = [max(1e-8, math.sqrt(sum((x[j] - means[j])**2 for x in X_train) / len(X_train))) for j in range(d)]
    return means, stds

def apply_scaler(X, scaler):
    means, stds = scaler
    return [[(x[j] - means[j]) / stds[j] for j in range(len(means))] for x in X]

def fit_ridge(X, y, alpha=1.0, lr=0.05, epochs=600):
    d = len(X[0]); n = len(X)
    w = [0.0] * d; b = sum(y) / n
    for _ in range(epochs):
        gw = [0.0] * d; gb = 0.0
        for xi, yi in zip(X, y):
            err = (sum(wj * xj for wj, xj in zip(w, xi)) + b) - yi
            gb += err
            for j in range(d):
                gw[j] += err * xi[j]
        b -= lr * gb / n
        for j in range(d):
            w[j] -= lr * (gw[j] / n + alpha * w[j] / n)
    return w, b

def predict_reg(X, model):
    w, b = model
    return [sum(wj * xj for wj, xj in zip(w, xi)) + b for xi in X]

def reg_metrics(y_true, y_pred):
    n = len(y_true)
    mae = sum(abs(a - b) for a, b in zip(y_true, y_pred)) / n
    rmse = math.sqrt(sum((a - b)**2 for a, b in zip(y_true, y_pred)) / n)
    my = sum(y_true) / n
    ss_res = sum((a - b)**2 for a, b in zip(y_true, y_pred))
    ss_tot = sum((a - my)**2 for a in y_true) or 1.0
    return {"mae": mae, "rmse": rmse, "r2": 1.0 - ss_res / ss_tot}

def _sigmoid(z):
    z = max(-30.0, min(30.0, z))
    return 1.0 / (1.0 + math.exp(-z))

def fit_logreg(X, y, balanced=False, l2=0.1, lr=0.15, epochs=700):
    d = len(X[0]); n = len(X)
    pos = sum(y); neg = n - pos
    w_pos = (n / (2.0 * pos)) if (balanced and pos) else 1.0
    w_neg = (n / (2.0 * neg)) if (balanced and neg) else 1.0
    w = [0.0] * d; b = 0.0
    for _ in range(epochs):
        gw = [0.0] * d; gb = 0.0
        for xi, yi in zip(X, y):
            p = _sigmoid(sum(wj * xj for wj, xj in zip(w, xi)) + b)
            sw = w_pos if yi == 1 else w_neg
            err = (p - yi) * sw
            gb += err
            for j in range(d):
                gw[j] += err * xi[j]
        b -= lr * gb / n
        for j in range(d):
            w[j] -= lr * (gw[j] / n + l2 * w[j] / n)
    return w, b

def predict_proba(X, model):
    w, b = model
    return [_sigmoid(sum(wj * xj for wj, xj in zip(w, xi)) + b) for xi in X]

def cls_metrics(y_true, probs, threshold=0.5):
    tp = fp = tn = fn = 0
    for y, p in zip(y_true, probs):
        pred = 1 if p >= threshold else 0
        if pred == 1 and y == 1: tp += 1
        elif pred == 1 and y == 0: fp += 1
        elif pred == 0 and y == 0: tn += 1
        else: fn += 1
    acc = (tp + tn) / max(1, len(y_true))
    prec = tp / max(1, tp + fp)
    rec = tp / max(1, tp + fn)
    f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) else 0.0
    # ROC-AUC via Mann-Whitney pairs
    pos_p = [p for y, p in zip(y_true, probs) if y == 1]
    neg_p = [p for y, p in zip(y_true, probs) if y == 0]
    wins = sum((1.0 if a > b else (0.5 if a == b else 0.0)) for a in pos_p for b in neg_p)
    auc = wins / max(1, len(pos_p) * len(neg_p))
    return {"tp": tp, "fp": fp, "tn": tn, "fn": fn, "accuracy": acc, "precision": prec, "recall": rec, "f1": f1, "roc_auc": auc}
`;

function getPresetsForModule(moduleOrder: number): MlPreset[] {
  if (moduleOrder === 0) {
    return [
      {
        label: "1. Baseline DummyClassifier (le piège 93,75 % !)",
        code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\ny_te = [r["churn_30j"] for r in te]\n# Baseline majoritaire : prédit toujours 0 (aucun churn)\nbase = cls_metrics(y_te, [0.0] * len(y_te), threshold=0.5)\nprint(f"Dataset churn : {len(churn_rows)} clients ({sum(r['churn_30j'] for r in churn_rows)} churns = {sum(r['churn_30j'] for r in churn_rows)/len(churn_rows)*100:.2f}%)")\nprint(f"Baseline 'toujours 0' -> Accuracy={base['accuracy']*100:.1f}% | Recall churn={base['recall']*100:.1f}% | F1={base['f1']:.2f}")`,
        hint: "Prédire 0 partout donne ~93,3 % d'accuracy mais 0 % de rappel : voilà pourquoi l'accuracy trompe sur les classes déséquilibrées !",
      },
      {
        label: "2. Split stratifié : vérifier la proportion de cible",
        code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nprint(f"Train : n={len(tr)} | churn={sum(r['churn_30j'] for r in tr)/len(tr)*100:.2f}%")\nprint(f"Test  : n={len(te)} | churn={sum(r['churn_30j'] for r in te)/len(te)*100:.2f}%")`,
        hint: "La stratification préserve exactement le même taux de churn dans Train et Test.",
      },
    ];
  }
  if (moduleOrder === 1 || moduleOrder === 2) {
    return [
      {
        label: "1. StandardScaler fit sur Train uniquement (zéro fuite)",
        code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nX_tr, y_tr, names = encode_churn_features(tr, engineered=True)\nX_te, y_te, _ = encode_churn_features(te, engineered=True)\nscaler = fit_scaler(X_tr)\nX_tr_s = apply_scaler(X_tr, scaler)\nX_te_s = apply_scaler(X_te, scaler)\nprint("Variables créées :", names)\nprint("Moyennes Train (avant scaling) :", [round(m, 2) for m in scaler[0][:4]])\nprint("Moyennes Train (après scaling) :", [round(sum(x[j] for x in X_tr_s)/len(X_tr_s), 3) for j in range(4)])`,
        hint: "On ajuste les moyennes/écarts-types UNIQUEMENT sur X_train, puis on applique ce scaler au test.",
      },
      {
        label: "2. Impact du Feature Engineering sur ROC-AUC",
        code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nfor eng in [False, True]:\n    X_tr, y_tr, _ = encode_churn_features(tr, engineered=eng)\n    X_te, y_te, _ = encode_churn_features(te, engineered=eng)\n    sc = fit_scaler(X_tr)\n    m = fit_logreg(apply_scaler(X_tr, sc), y_tr, balanced=True)\n    res = cls_metrics(y_te, predict_proba(apply_scaler(X_te, sc), m), threshold=0.5)\n    print(f"engineered={str(eng):5s} -> ROC-AUC={res['roc_auc']:.3f} | Recall={res['recall']*100:.1f}% | F1={res['f1']:.3f}")`,
        hint: "Des variables métier bien pensées (tickets_par_usage, revenu_cumule) renforcent le signal sans fuite.",
      },
    ];
  }
  if (moduleOrder === 3) {
    return [
      {
        label: "1. Régression Immobilier : Baseline vs Ridge",
        code: `tr, te = random_split(immo_rows, test_size=0.25, seed=42)\ncols = ["surface_m2", "pieces", "age_bien", "distance_centre_km"]\nX_tr = [[r[c] for c in cols] for r in tr]; y_tr = [r["prix"] for r in tr]\nX_te = [[r[c] for c in cols] for r in te]; y_te = [r["prix"] for r in te]\nbase = reg_metrics(y_te, [statistics.mean(y_tr)] * len(y_te))\nsc = fit_scaler(X_tr)\nfor alpha in [0.0, 1.0, 10.0]:\n    mod = fit_ridge(apply_scaler(X_tr, sc), y_tr, alpha=alpha)\n    m = reg_metrics(y_te, predict_reg(apply_scaler(X_te, sc), mod))\n    print(f"Ridge alpha={alpha:4.1f} -> MAE={m['mae']:>9,.0f} | RMSE={m['rmse']:>9,.0f} | R²={m['r2']*100:.1f}%")\nprint(f"Baseline moyenne -> MAE={base['mae']:>9,.0f} | RMSE={base['rmse']:>9,.0f} | R²={base['r2']*100:.1f}%")`,
        hint: "Compare immédiatement la réduction d'erreur MAE/RMSE par rapport à la baseline moyenne.",
      },
    ];
  }
  if (moduleOrder === 4 || moduleOrder === 5 || moduleOrder === 6) {
    return [
      {
        label: "1. LogReg Standard vs class_weight='balanced'",
        code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nX_tr, y_tr, _ = encode_churn_features(tr, engineered=True)\nX_te, y_te, _ = encode_churn_features(te, engineered=True)\nsc = fit_scaler(X_tr)\nfor bal in [False, True]:\n    mod = fit_logreg(apply_scaler(X_tr, sc), y_tr, balanced=bal)\n    res = cls_metrics(y_te, predict_proba(apply_scaler(X_te, sc), mod), threshold=0.5)\n    print(f"balanced={str(bal):5s} | TP={res['tp']} FP={res['fp']} FN={res['fn']} | Prec={res['precision']*100:.1f}% | Rec={res['recall']*100:.1f}% | F1={res['f1']:.3f} | AUC={res['roc_auc']:.3f}")`,
        hint: "Observe comment la pondération des classes réveille le rappel sur la classe minoritaire churn=1 !",
      },
      {
        label: "2. Balayage du seuil de décision (0.2 → 0.8)",
        code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nX_tr, y_tr, _ = encode_churn_features(tr, engineered=True)\nX_te, y_te, _ = encode_churn_features(te, engineered=True)\nsc = fit_scaler(X_tr)\nmod = fit_logreg(apply_scaler(X_tr, sc), y_tr, balanced=True)\nprobs = predict_proba(apply_scaler(X_te, sc), mod)\nfor th in [0.25, 0.40, 0.50, 0.65, 0.80]:\n    r = cls_metrics(y_te, probs, threshold=th)\n    print(f"Seuil={th:.2f} -> TP={r['tp']} FP={r['fp']:2d} FN={r['fn']} | Prec={r['precision']*100:5.1f}% | Recall={r['recall']*100:5.1f}% | F1={r['f1']:.3f}")`,
        hint: "Le seuil optimal dépend toujours du coût métier d'un faux négatif (client perdu) vs d'un faux positif (appel de rétention).",
      },
    ];
  }
  if (moduleOrder === 7 || moduleOrder === 8) {
    return [
      {
        label: "1. Validation croisée 4-Fold sans fuite + Tuning L2",
        code: `for l2 in [0.01, 0.1, 1.0, 5.0]:\n    aucs = []\n    for seed in [11, 22, 33, 44]:\n        tr, va = stratified_split(churn_rows, test_size=0.25, seed=seed)\n        X_tr, y_tr, _ = encode_churn_features(tr, engineered=True)\n        X_va, y_va, _ = encode_churn_features(va, engineered=True)\n        sc = fit_scaler(X_tr)\n        mod = fit_logreg(apply_scaler(X_tr, sc), y_tr, balanced=True, l2=l2)\n        aucs.append(cls_metrics(y_va, predict_proba(apply_scaler(X_va, sc), mod))["roc_auc"])\n    print(f"L2={l2:4.2f} -> Mean ROC-AUC = {statistics.mean(aucs):.3f} (+/- {statistics.stdev(aucs):.3f})")`,
        hint: "Chaque fold ajuste son propre StandardScaler : zéro data leakage pendant la recherche d'hyperparamètres !",
      },
    ];
  }
  // Modules 9, 10, 11 : Interprétabilité, robustesse sous-groupes & Model Card
  return [
    {
      label: "1. Poids standardisés & Permutation Importance",
      code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nX_tr, y_tr, names = encode_churn_features(tr, engineered=True)\nX_te, y_te, _ = encode_churn_features(te, engineered=True)\nsc = fit_scaler(X_tr)\nX_te_s = apply_scaler(X_te, sc)\nmod = fit_logreg(apply_scaler(X_tr, sc), y_tr, balanced=True)\nbase_auc = cls_metrics(y_te, predict_proba(X_te_s, mod))["roc_auc"]\nprint(f"ROC-AUC de référence : {base_auc:.3f}")\nrng = random.Random(7)\nfor j, name in enumerate(names):\n    col = [row[j] for row in X_te_s]; rng.shuffle(col)\n    X_perm = [row[:j] + [col[i]] + row[j+1:] for i, row in enumerate(X_te_s)]\n    drop = base_auc - cls_metrics(y_te, predict_proba(X_perm, mod))["roc_auc"]\n    print(f"  {name:20s} | poids={mod[0][j]:+6.2f} | chute AUC si permutée = {drop:+.3f}")`,
      hint: "La permutation importance mesure combien le score s'effondre lorsqu'on brouille une variable.",
    },
    {
      label: "2. Audit de robustesse par sous-groupe (type_contrat)",
      code: `tr, te = stratified_split(churn_rows, test_size=0.25, seed=42)\nX_tr, y_tr, _ = encode_churn_features(tr, engineered=True)\nX_te, y_te, _ = encode_churn_features(te, engineered=True)\nsc = fit_scaler(X_tr)\nmod = fit_logreg(apply_scaler(X_tr, sc), y_tr, balanced=True)\nprobs = predict_proba(apply_scaler(X_te, sc), mod)\nfor grp in sorted(set(r["type_contrat"] for r in te)):\n    idx = [i for i, r in enumerate(te) if r["type_contrat"] == grp]\n    sub_y = [y_te[i] for i in idx]; sub_p = [probs[i] for i in idx]\n    m = cls_metrics(sub_y, sub_p, threshold=0.5)\n    print(f"Contrat {grp:10s} (n={len(idx):2d}, churns={sum(sub_y)}) -> Acc={m['accuracy']*100:.1f}% | Recall={m['recall']*100:.1f}% | FP={m['fp']}")`,
      hint: "Un bon score global peut cacher une faille sur un segment de contrat précis — audit obligatoire avant la Model Card !",
    },
  ];
}

async function ensureMlPyodide(): Promise<PyodideRuntime> {
  const w = window as unknown as PyWindow;
  if (w.__koryxaMlBootPromise) return w.__koryxaMlBootPromise;

  w.__koryxaMlBootPromise = (async () => {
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
    await py.runPythonAsync(PYTHON_ML_BOOTSTRAP);

    const [churnRes, immoRes] = await Promise.all([
      fetch("/resources/machine-learning-python/clients_churn.csv"),
      fetch("/resources/machine-learning-python/biens_immobiliers.csv"),
    ]);
    const churnCsv = churnRes.ok ? await churnRes.text() : "";
    const immoCsv = immoRes.ok ? await immoRes.text() : "";
    await py.runPythonAsync(
      `_load_ml_datasets(${JSON.stringify(churnCsv)}, ${JSON.stringify(immoCsv)})`
    );
    return py;
  })();

  return w.__koryxaMlBootPromise;
}

export default function MachineLearningPythonLab({ moduleOrder }: { moduleOrder: number }) {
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
        const py = pyRef.current || (await ensureMlPyodide());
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
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
            <Code2 size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Labo Machine Learning Python · Churn (240) &amp; Immobilier (180) préchargés
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Entraîne, évalue et audite tes modèles ML en direct
            </h2>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58]">
          {ready ? (
            <>
              <CheckCircle2 size={13} /> Moteur ML prêt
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
          Expériences guidées du Module {moduleOrder} (variables :{" "}
          <code className="font-mono text-[#0B2545]">churn_rows</code>,{" "}
          <code className="font-mono text-[#0B2545]">immo_rows</code>,{" "}
          <code className="font-mono text-[#0B2545]">fit_logreg</code>,{" "}
          <code className="font-mono text-[#0B2545]">fit_ridge</code>,{" "}
          <code className="font-mono text-[#0B2545]">cls_metrics</code>) :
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
              {running ? "Entraînement…" : "Exécuter le modèle"}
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
            Résultat Console Machine Learning
          </div>
          <pre className="bg-[#0B1528] p-4 font-mono text-xs sm:text-sm text-emerald-200 overflow-x-auto leading-6">
            {output}
          </pre>
        </div>
      )}
    </section>
  );
}
