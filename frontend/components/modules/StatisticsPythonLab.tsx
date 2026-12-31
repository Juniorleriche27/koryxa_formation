"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Code2, Loader2, Play, RotateCcw } from "lucide-react";

type PyodideRuntime = {
  runPythonAsync: (code: string) => Promise<unknown>;
};

type PyWindow = {
  loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideRuntime>;
  __koryxaPyodidePromise?: Promise<PyodideRuntime>;
  __koryxaStatsBootPromise?: Promise<PyodideRuntime>;
};

type StatsPreset = {
  label: string;
  code: string;
  hint: string;
};

const PYODIDE_LOADER_URL = "/pyodide/pyodide.js";
const PYODIDE_INDEX_URL = "/pyodide/";

const PYTHON_STATS_BOOTSTRAP = `
import csv, io, json, math, random, statistics
from collections import Counter, defaultdict

def _mean(xs):
    return sum(xs) / len(xs) if xs else 0.0

def _median(xs):
    return statistics.median(xs) if xs else 0.0

def _stdev(xs):
    return statistics.stdev(xs) if len(xs) > 1 else 0.0

def _quantile(xs, q):
    s = sorted(xs)
    if not s: return 0.0
    pos = (len(s) - 1) * q
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    return s[lo] + (s[hi] - s[lo]) * (pos - lo)

def _iqr(xs):
    return _quantile(xs, 0.75) - _quantile(xs, 0.25)

def _skewness(xs):
    n = len(xs)
    if n < 3: return 0.0
    m = _mean(xs); s = _stdev(xs)
    if s == 0: return 0.0
    return sum(((x - m) / s) ** 3 for x in xs) * n / ((n - 1) * (n - 2))

def _pearson_r(xs, ys):
    n = len(xs)
    mx, my = _mean(xs), _mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den = math.sqrt(sum((x - mx)**2 for x in xs) * sum((y - my)**2 for y in ys))
    return num / den if den else 0.0

def _rankdata(xs):
    indexed = sorted(enumerate(xs), key=lambda p: p[1])
    ranks = [0.0] * len(xs)
    i = 0
    while i < len(indexed):
        j = i
        while j + 1 < len(indexed) and indexed[j + 1][1] == indexed[i][1]:
            j += 1
        avg_r = (i + j) / 2.0 + 1.0
        for k in range(i, j + 1):
            ranks[indexed[k][0]] = avg_r
        i = j + 1
    return ranks

def _spearman_r(xs, ys):
    return _pearson_r(_rankdata(xs), _rankdata(ys))

def _ols_simple(xs, ys):
    mx, my = _mean(xs), _mean(ys)
    sxx = sum((x - mx)**2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx if sxx else 0.0
    intercept = my - slope * mx
    r = _pearson_r(xs, ys)
    preds = [intercept + slope * x for x in xs]
    rmse = math.sqrt(sum((y - p)**2 for y, p in zip(ys, preds)) / len(ys))
    return {"slope": slope, "intercept": intercept, "r": r, "r2": r*r, "rmse": rmse}

def _norm_cdf(z):
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))

def _welch_ttest(a, b):
    na, nb = len(a), len(b)
    ma, mb = _mean(a), _mean(b)
    va, vb = statistics.variance(a), statistics.variance(b)
    se = math.sqrt(va / na + vb / nb)
    t_stat = (ma - mb) / se if se else 0.0
    p_approx = 2.0 * (1.0 - _norm_cdf(abs(t_stat)))
    pooled = math.sqrt(((na - 1) * va + (nb - 1) * vb) / (na + nb - 2))
    d = (ma - mb) / pooled if pooled else 0.0
    return {"mean_a": ma, "mean_b": mb, "diff": ma - mb, "t_stat": t_stat, "p_value": p_approx, "cohen_d": d}

def _bootstrap_ci(xs, stat_fn=_mean, n_boot=500, alpha=0.05, seed=42):
    rng = random.Random(seed)
    n = len(xs)
    samples = sorted(stat_fn([xs[rng.randrange(n)] for _ in range(n)]) for _ in range(n_boot))
    lo = _quantile(samples, alpha / 2.0)
    hi = _quantile(samples, 1.0 - alpha / 2.0)
    return {"estimate": stat_fn(xs), "ci_low": lo, "ci_high": hi}

def _anova_oneway(groups_dict):
    all_vals = [v for g in groups_dict.values() for v in g]
    grand_mean = _mean(all_vals)
    k = len(groups_dict)
    n = len(all_vals)
    ss_between = sum(len(g) * (_mean(g) - grand_mean)**2 for g in groups_dict.values())
    ss_within = sum(sum((x - _mean(g))**2 for x in g) for g in groups_dict.values())
    ms_b = ss_between / max(1, k - 1)
    ms_w = ss_within / max(1, n - k)
    f_stat = ms_b / ms_w if ms_w else 0.0
    eta2 = ss_between / (ss_between + ss_within) if (ss_between + ss_within) else 0.0
    return {"f_stat": f_stat, "eta_squared": eta2, "k": k, "n": n}

def _kmeans_rfm(rows, k=3, seed=42, iters=15):
    pts = [(r["recence_jours"], r["frequence_achats"], math.log1p(r["montant_total_fcfa"])) for r in rows]
    means = [_mean([p[j] for p in pts]) for j in range(3)]
    stds = [max(1e-9, _stdev([p[j] for p in pts])) for j in range(3)]
    norm = [tuple((p[j] - means[j]) / stds[j] for j in range(3)) for p in pts]
    rng = random.Random(seed)
    centers = [norm[i] for i in rng.sample(range(len(norm)), k)]
    labels = [0] * len(norm)
    for _ in range(iters):
        for idx, p in enumerate(norm):
            best = min(range(k), key=lambda c: sum((p[j] - centers[c][j])**2 for j in range(3)))
            labels[idx] = best
        for c in range(k):
            members = [norm[i] for i, lb in enumerate(labels) if lb == c]
            if members:
                centers[c] = tuple(_mean([m[j] for m in members]) for j in range(3))
    return labels

class _KS:
    mean = staticmethod(_mean)
    median = staticmethod(_median)
    stdev = staticmethod(_stdev)
    quantile = staticmethod(_quantile)
    iqr = staticmethod(_iqr)
    skewness = staticmethod(_skewness)
    pearson_r = staticmethod(_pearson_r)
    spearman_r = staticmethod(_spearman_r)
    ols_simple = staticmethod(_ols_simple)
    welch_ttest = staticmethod(_welch_ttest)
    bootstrap_ci = staticmethod(_bootstrap_ci)
    anova_oneway = staticmethod(_anova_oneway)
    kmeans_rfm = staticmethod(_kmeans_rfm)

ks = _KS()
clients = []
ventes = []

def _load_koryxa_datasets(clients_csv, ventes_csv):
    global clients, ventes
    clients = []
    for row in csv.DictReader(io.StringIO(clients_csv)):
        clients.append({
            "id_client": row["id_client"],
            "ville": row["ville"],
            "pays": row["pays"],
            "segment": row["segment"],
            "canal_principal": row["canal_principal"],
            "anciennete_mois": int(row["anciennete_mois"]),
            "recence_jours": int(row["recence_jours"]),
            "frequence_achats": int(row["frequence_achats"]),
            "montant_total_fcfa": float(row["montant_total_fcfa"]),
            "panier_moyen_fcfa": float(row["panier_moyen_fcfa"]),
            "taux_satisfaction": float(row["taux_satisfaction"]),
            "score_engagement": float(row["score_engagement"]),
            "a_churn": int(row["a_churn"]),
        })
    ventes = []
    for row in csv.DictReader(io.StringIO(ventes_csv)):
        ventes.append({
            "date": row["date"],
            "ventes_fcfa": float(row["ventes_fcfa"]),
            "quantite_articles": int(row["quantite_articles"]),
            "commandes_nb": int(row["commandes_nb"]),
            "jour_semaine": int(row["jour_semaine"]),
            "nom_jour": row["nom_jour"],
            "mois": int(row["mois"]),
            "annee": int(row["annee"]),
            "est_weekend": int(row["est_weekend"]),
            "promo_active": int(row["promo_active"]),
        })
    return f"Datasets chargés : {len(clients)} clients, {len(ventes)} jours de ventes"
`;

function getPresetsForModule(moduleOrder: number): StatsPreset[] {
  if (moduleOrder === 0) {
    return [
      {
        label: "1. Auditer grain & taille des 2 tables",
        code: `print(f"Clients uniques : {len(clients)} | Jours de ventes : {len(ventes)}")\nprint("Segments :", Counter(c["segment"] for c in clients))\nprint("Pays (8) :", Counter(c["pays"] for c in clients))`,
        hint: "1 ligne = 1 client unique (2 500 lignes) et 1 ligne = 1 jour calendaire (730 jours).",
      },
      {
        label: "2. Taux de churn global vs par segment",
        code: `churn_global = ks.mean([c["a_churn"] for c in clients]) * 100\nprint(f"Churn global : {churn_global:.2f}%")\nfor seg in sorted(set(c["segment"] for c in clients)):\n    sub = [c["a_churn"] for c in clients if c["segment"] == seg]\n    print(f"  {seg:15s} (n={len(sub):4d}) -> churn = {ks.mean(sub)*100:.1f}%")`,
        hint: "Avant tout modèle, compare toujours la variable cible par sous-population.",
      },
      {
        label: "3. Effet de confusion Promo vs Week-end",
        code: `p1 = [v["ventes_fcfa"] for v in ventes if v["promo_active"] == 1]\np0 = [v["ventes_fcfa"] for v in ventes if v["promo_active"] == 0]\nprint(f"Jours Promo  (n={len(p1):3d}) : {ks.mean(p1):,.0f} FCFA")\nprint(f"Jours Normal (n={len(p0):3d}) : {ks.mean(p0):,.0f} FCFA")\nprint(f"Écart relatif : +{(ks.mean(p1)/ks.mean(p0)-1)*100:.1f}%")`,
        hint: "Une hausse de ventes peut être liée à une promo, à la saison ou au jour de la semaine : ne conclus pas trop vite !",
      },
    ];
  }
  if (moduleOrder === 1) {
    return [
      {
        label: "1. Moyenne vs Médiane (le piège ×9 !)",
        code: `m = [c["montant_total_fcfa"] for c in clients]\nprint(f"Moyenne   : {ks.mean(m):>12,.0f} FCFA")\nprint(f"Médiane   : {ks.median(m):>12,.0f} FCFA")\nprint(f"Écart-type: {ks.stdev(m):>12,.0f} FCFA")\nprint(f"IQR (Q3-Q1): {ks.iqr(m):>11,.0f} FCFA")\nprint(f"Asymétrie (Skewness) : {ks.skewness(m):.2f}")`,
        hint: "La moyenne (5,54M) est 9× plus élevée que la médiane (608k) à cause de la forte asymétrie à droite !",
      },
      {
        label: "2. Statistiques groupées par segment",
        code: `for seg in ["Particulier", "Professionnel", "PME", "Grand Compte"]:\n    vals = [c["montant_total_fcfa"] for c in clients if c["segment"] == seg]\n    print(f"{seg:14s} | n={len(vals):4d} | moy={ks.mean(vals):>11,.0f} | med={ks.median(vals):>11,.0f} | IQR={ks.iqr(vals):>10,.0f}")`,
        hint: "Dès qu'on segmente la population, moyenne et médiane se rapprochent fortement.",
      },
      {
        label: "3. Quantiles du panier moyen",
        code: `p = [c["panier_moyen_fcfa"] for c in clients]\nfor q in [0.1, 0.25, 0.5, 0.75, 0.9, 0.95]:\n    print(f"Quantile {int(q*100):2d}% : {ks.quantile(p, q):>10,.0f} FCFA")`,
        hint: "Les quantiles décrivent la distribution réelle bien mieux qu'une moyenne isolée.",
      },
    ];
  }
  if (moduleOrder === 2) {
    return [
      {
        label: "1. Détection outliers méthode IQR (Tukey)",
        code: `p = [c["panier_moyen_fcfa"] for c in clients]\nq1, q3 = ks.quantile(p, 0.25), ks.quantile(p, 0.75)\nseuil_haut = q3 + 1.5 * (q3 - q1)\noutliers = [c for c in clients if c["panier_moyen_fcfa"] > seuil_haut]\nprint(f"Q1={q1:,.0f} | Q3={q3:,.0f} | Seuil Tukey={seuil_haut:,.0f} FCFA")\nprint(f"Outliers détectés : {len(outliers)} / {len(clients)} ({len(outliers)/len(clients)*100:.1f}%)")\nprint("Segments des outliers :", Counter(c["segment"] for c in outliers))`,
        hint: "Ces « outliers » sont surtout de vrais Grands Comptes : ne jamais les supprimer aveuglément !",
      },
      {
        label: "2. Avant / Après transformation log(1+x)",
        code: `brut = [c["montant_total_fcfa"] for c in clients]\nlog_vals = [math.log1p(x) for x in brut]\nprint(f"Skewness brut       : {ks.skewness(brut):.2f}")\nprint(f"Skewness log(1+CA)  : {ks.skewness(log_vals):.2f}")`,
        hint: "La transformation logarithmique ramène l'asymétrie extrême vers une distribution quasi symétrique.",
      },
      {
        label: "3. Mini-histogramme texte (ventes journalières)",
        code: `vals = [v["ventes_fcfa"] / 1e6 for v in ventes]\nbins = [2, 3, 4, 5, 6, 7, 10]\nfor a, b in zip(bins, bins[1:]):\n    cnt = sum(1 for x in vals if a <= x < b)\n    bar = "#" * (cnt // 6)\n    print(f"[{a:2d}M - {b:2d}M[ : {cnt:3d} j | {bar}")`,
        hint: "Visualise instantanément la cloche principale entre 3M et 5M et la queue droite des jours promo.",
      },
    ];
  }
  if (moduleOrder === 3) {
    return [
      {
        label: "1. Probabilité conditionnelle P(Churn | Satisfaction < 3.5)",
        code: `p_churn = ks.mean([c["a_churn"] for c in clients])\nlow_sat = [c for c in clients if c["taux_satisfaction"] < 3.5]\nhigh_sat = [c for c in clients if c["taux_satisfaction"] >= 4.0]\nprint(f"P(Churn) global                    = {p_churn*100:.1f}%")\nprint(f"P(Churn | Satisfaction < 3.5)      = {ks.mean([c['a_churn'] for c in low_sat])*100:.1f}% (n={len(low_sat)})")\nprint(f"P(Churn | Satisfaction >= 4.0)     = {ks.mean([c['a_churn'] for c in high_sat])*100:.1f}% (n={len(high_sat)})")`,
        hint: "Compare le risque de départ conditionné à la satisfaction client.",
      },
      {
        label: "2. Loi Binomiale : simuler 100 prospects (p=12%)",
        code: `rng = random.Random(42)\np = 0.12; n = 100\nventes_sim = [sum(1 for _ in range(n) if rng.random() < p) for _ in range(1000)]\nprint(f"Espérance théorique n*p = {n*p:.1f} | Simulée = {ks.mean(ventes_sim):.2f}")\nprint(f"Écart-type théorique    = {math.sqrt(n*p*(1-p)):.2f} | Simulé  = {ks.stdev(ventes_sim):.2f}")\nprint(f"P(>= 15 ventes)         = {sum(1 for x in ventes_sim if x>=15)/len(ventes_sim)*100:.1f}%")`,
        hint: "Relie la formule théorique E[X]=np et σ=√(np(1-p)) à 1 000 tirages simulés.",
      },
    ];
  }
  if (moduleOrder === 4) {
    return [
      {
        label: "1. Intervalle de confiance Bootstrap 95% (Médiane)",
        code: `p = [c["panier_moyen_fcfa"] for c in clients]\nres = ks.bootstrap_ci(p, stat_fn=ks.median, n_boot=600, seed=42)\nprint(f"Médiane panier : {res['estimate']:,.0f} FCFA")\nprint(f"IC 95% Bootstrap : [{res['ci_low']:,.0f} ; {res['ci_high']:,.0f}] FCFA")`,
        hint: "Le bootstrap fonctionne même sur la médiane où aucune formule normale simple ne s'applique !",
      },
      {
        label: "2. Erreur standard selon la taille d'échantillon n",
        code: `vals = [v["ventes_fcfa"] for v in ventes]\ns = ks.stdev(vals)\nfor n in [30, 100, 300, 730]:\n    se = s / math.sqrt(n)\n    print(f"n={n:3d} -> Erreur standard = {se:>9,.0f} FCFA | Marge 95% = +/- {1.96*se:>9,.0f} FCFA")`,
        hint: "Diviser l'incertitude par 2 exige de multiplier la taille d'échantillon par 4 (racine de n).",
      },
    ];
  }
  if (moduleOrder === 5 || moduleOrder === 6) {
    return [
      {
        label: "1. Test t de Welch : Promo vs Sans Promo",
        code: `p1 = [v["ventes_fcfa"] for v in ventes if v["promo_active"] == 1]\np0 = [v["ventes_fcfa"] for v in ventes if v["promo_active"] == 0]\nres = ks.welch_ttest(p1, p0)\nprint(f"Promo={res['mean_a']:,.0f} vs Normal={res['mean_b']:,.0f} (Diff = +{res['diff']:,.0f} FCFA)")\nprint(f"t = {res['t_stat']:.2f} | p-value = {res['p_value']:.2e} | Cohen d = {res['cohen_d']:.2f}")`,
        hint: "Un d de Cohen > 0,8 confirme un effet métier massif (pas seulement statistiquement significatif).",
      },
      {
        label: "2. Test t de Welch : Semaine vs Week-end",
        code: `sem = [v["ventes_fcfa"] for v in ventes if v["est_weekend"] == 0]\nwe  = [v["ventes_fcfa"] for v in ventes if v["est_weekend"] == 1]\nres = ks.welch_ttest(sem, we)\nprint(f"Semaine={res['mean_a']:,.0f} vs Week-end={res['mean_b']:,.0f}")\nprint(f"t = {res['t_stat']:.2f} | p-value = {res['p_value']:.2e} | Cohen d = {res['cohen_d']:.2f}")`,
        hint: "La baisse du week-end (-605k FCFA/jour) est réelle et statistiquement robuste.",
      },
      {
        label: "3. ANOVA 1 facteur : Panier Moyen par Segment",
        code: `groups = defaultdict(list)\nfor c in clients:\n    groups[c["segment"]].append(c["panier_moyen_fcfa"])\nres = ks.anova_oneway(groups)\nprint(f"ANOVA F = {res['f_stat']:.1f} | Eta-carré (part variance expliquée) = {res['eta_squared']*100:.1f}%")`,
        hint: "L'êta-carré indique quelle part de la variabilité totale du panier est expliquée par le segment.",
      },
    ];
  }
  if (moduleOrder === 7) {
    return [
      {
        label: "1. Corrélation Pearson vs Spearman (Fréquence ↔ CA)",
        code: `x = [c["frequence_achats"] for c in clients]\ny = [c["montant_total_fcfa"] for c in clients]\nprint(f"Pearson r  (linéaire)  = {ks.pearson_r(x, y):.3f}")\nprint(f"Spearman ρ (monotone)  = {ks.spearman_r(x, y):.3f}")`,
        hint: "Spearman résiste beaucoup mieux aux valeurs extrêmes (Grands Comptes) que Pearson.",
      },
      {
        label: "2. Régression linéaire OLS : Commandes → Ventes FCFA",
        code: `x = [v["commandes_nb"] for v in ventes]\ny = [v["ventes_fcfa"] for v in ventes]\nreg = ks.ols_simple(x, y)\nprint(f"Modèle : Ventes = {reg['intercept']:,.0f} + {reg['slope']:,.0f} * Commandes")\nprint(f"R² = {reg['r2']*100:.1f}% | RMSE = {reg['rmse']:,.0f} FCFA")`,
        hint: "La pente donne l'apport marginal moyen d'une commande supplémentaire en FCFA.",
      },
    ];
  }
  if (moduleOrder === 8) {
    return [
      {
        label: "1. Segmentation K-Means RFM (K=3 clusters)",
        code: `labels = ks.kmeans_rfm(clients, k=3, seed=42)\nfor k in range(3):\n    sub = [c for c, lb in zip(clients, labels) if lb == k]\n    print(f"Cluster {k} (n={len(sub):4d}) | Réc={ks.mean([c['recence_jours'] for c in sub]):5.1f}j | Fréq={ks.mean([c['frequence_achats'] for c in sub]):4.1f} | CA moy={ks.mean([c['montant_total_fcfa'] for c in sub]):>11,.0f} | Churn={ks.mean([c['a_churn'] for c in sub])*100:.1f}%")`,
        hint: "Observe les 3 profils métier distincts après standardisation RFM + log(CA).",
      },
      {
        label: "2. Comparer K=3 vs K=4 segments",
        code: `for k in [3, 4]:\n    labels = ks.kmeans_rfm(clients, k=k, seed=42)\n    counts = Counter(labels)\n    print(f"K={k} -> tailles clusters :", dict(sorted(counts.items())))`,
        hint: "Un bon choix de K reste équilibré, interprétable et actionnable par l'équipe marketing.",
      },
    ];
  }
  if (moduleOrder === 9) {
    return [
      {
        label: "1. Série temporelle : Baseline Naïve vs Saisonnière J-7",
        code: `y = [v["ventes_fcfa"] for v in ventes]\ntest_start = len(y) - 90\nmae_naive = ks.mean([abs(y[i] - y[i-1]) for i in range(test_start, len(y))])\nmae_j7    = ks.mean([abs(y[i] - y[i-7]) for i in range(test_start, len(y))])\nwape_j7   = sum(abs(y[i] - y[i-7]) for i in range(test_start, len(y))) / sum(y[test_start:]) * 100\nprint(f"90 derniers jours — MAE Naïve (J-1) : {mae_naive:,.0f} FCFA")\nprint(f"90 derniers jours — MAE Sais. (J-7) : {mae_j7:,.0f} FCFA | WAPE = {wape_j7:.1f}%")`,
        hint: "Sans fuite temporelle, la baseline saisonnière J-7 sert de barre minimale à battre !",
      },
      {
        label: "2. Saisonnalité par jour de la semaine",
        code: `for j in range(7):\n    sub = [v for v in ventes if v["jour_semaine"] == j]\n    print(f"{sub[0]['nom_jour']:10s} : moyenne = {ks.mean([v['ventes_fcfa'] for v in sub]):>10,.0f} FCFA")`,
        hint: "Repère immédiatement le creux du samedi/dimanche par rapport aux jours ouvrés.",
      },
    ];
  }
  // Modules 10 & 11 : Évaluation, robustesse & restitution CODIR
  return [
    {
      label: "1. Validation temporelle Train (2024) → Test (2025)",
      code: `tr = [v for v in ventes if v["annee"] == 2024]\nte = [v for v in ventes if v["annee"] == 2025]\nreg = ks.ols_simple([v["commandes_nb"] for v in tr], [v["ventes_fcfa"] for v in tr])\npreds_te = [reg["intercept"] + reg["slope"] * v["commandes_nb"] for v in te]\nmae_te = ks.mean([abs(v["ventes_fcfa"] - p) for v, p in zip(te, preds_te)])\nwape_te = sum(abs(v["ventes_fcfa"] - p) for v, p in zip(te, preds_te)) / sum(v["ventes_fcfa"] for v in te) * 100\nprint(f"Train 2024 (n={len(tr)}) R²={reg['r2']*100:.1f}% -> Test 2025 (n={len(te)}) MAE={mae_te:,.0f} FCFA | WAPE={wape_te:.1f}%")`,
      hint: "Entraîner sur 2024 et tester sur 2025 mesure honnêtement la capacité de généralisation.",
    },
    {
      label: "2. Synthèse CODIR — Top 3 leviers chiffrés",
      code: `p1 = [v["ventes_fcfa"] for v in ventes if v["promo_active"] == 1]\np0 = [v["ventes_fcfa"] for v in ventes if v["promo_active"] == 0]\nres = ks.welch_ttest(p1, p0)\nchurn_gc = ks.mean([c["a_churn"] for c in clients if c["segment"] == "Grand Compte"]) * 100\nprint("1. Effet Promo :", f"+{res['diff']:,.0f} FCFA/jour (d={res['cohen_d']:.2f}, p<0.001)")\nprint("2. Risque Churn Grands Comptes :", f"{churn_gc:.1f}% sur un segment à 37,2M FCFA/client")\nprint("3. Médiane vs Moyenne CA :", f"608k vs 5,54M -> piloter par segment, jamais par moyenne globale")`,
      hint: "Une restitution exécutive relie toujours chiffre statistique, intervalle de certitude et décision business.",
    },
  ];
}

async function ensureStatsPyodide(): Promise<PyodideRuntime> {
  const w = window as unknown as PyWindow;
  if (w.__koryxaStatsBootPromise) return w.__koryxaStatsBootPromise;

  w.__koryxaStatsBootPromise = (async () => {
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
    await py.runPythonAsync(PYTHON_STATS_BOOTSTRAP);

    const [clientsRes, ventesRes] = await Promise.all([
      fetch("/resources/statistics-data-science/transactions_clients.csv"),
      fetch("/resources/statistics-data-science/ventes_journalieres.csv"),
    ]);
    const clientsCsv = clientsRes.ok ? await clientsRes.text() : "";
    const ventesCsv = ventesRes.ok ? await ventesRes.text() : "";
    await py.runPythonAsync(
      `_load_koryxa_datasets(${JSON.stringify(clientsCsv)}, ${JSON.stringify(ventesCsv)})`
    );
    return py;
  })();

  return w.__koryxaStatsBootPromise;
}

export default function StatisticsPythonLab({ moduleOrder }: { moduleOrder: number }) {
  const presets = useMemo(() => getPresetsForModule(moduleOrder), [moduleOrder]);
  const [code, setCode] = useState<string>(presets[0]?.code || "");
  const [activeHint, setActiveHint] = useState<string>(presets[0]?.hint || "");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<string>("");
  const [error, setError] = useState<string>("");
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
        const py = pyRef.current || (await ensureStatsPyodide());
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
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <Code2 size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Labo Python Statistiques · 2 500 clients &amp; 730 jours de ventes préchargés
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Exécute ton code statistique Python directement ici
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

      {/* Presets du module */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">
          Scripts guidés du Module {moduleOrder} (variables préchargées :{" "}
          <code className="font-mono text-[#0B2545]">clients</code>,{" "}
          <code className="font-mono text-[#0B2545]">ventes</code>,{" "}
          <code className="font-mono text-[#0B2545]">ks</code>) :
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

      {/* Éditeur Python */}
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
              {running ? "Calcul en cours…" : "Exécuter Python"}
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

      {/* Console de sortie */}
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
