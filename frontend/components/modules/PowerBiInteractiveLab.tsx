"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, CheckCircle2, Filter, Loader2, Play, RotateCcw, Shield } from "lucide-react";

type SaleRow = {
  id_vente: string;
  date_vente: string;
  mois: number;
  mois_nom: string;
  code_produit: string;
  produit: string;
  categorie: string;
  code_client: string;
  code_region: string;
  region: string;
  responsable: string;
  quantite: number;
  prix_unitaire: number;
  cout_unitaire: number;
  montant: number;
  marge: number;
  canal: string;
};

type DaxPreset = {
  label: string;
  dax: string;
  groupBy: "region" | "mois" | "produit" | "canal";
  hint: string;
};

const DIM_PRODUITS: Record<string, { produit: string; categorie: string }> = {
  P001: { produit: "Station de Travail Data Pro", categorie: "Matériel" },
  P002: { produit: "Pack Double Écran 27 Pouces", categorie: "Affichage" },
  P003: { produit: "Serveur NAS 4 Baies Raid", categorie: "Stockage" },
  P004: { produit: "Onduleur Entreprise 1500VA", categorie: "Énergie" },
  P005: { produit: "Routeur Switch Gigabit Pro", categorie: "Réseau" },
  P006: { produit: "Accessoire Pro Connectique", categorie: "Accessoires" },
};

const DIM_REGIONS: Record<string, { region: string; responsable: string; objectif_annuel: number }> = {
  R01: { region: "Côte d'Ivoire (Abidjan)", responsable: "Moussa Traoré", objectif_annuel: 15000000 },
  R02: { region: "Sénégal (Dakar)", responsable: "Awa Diallo", objectif_annuel: 18000000 },
  R03: { region: "Togo & Bénin (Lomé/Cotonou)", responsable: "Idrissa Mensah", objectif_annuel: 11000000 },
  R04: { region: "Burkina Faso & Mali (Ouaga/Bamako)", responsable: "Fatou Camara", objectif_annuel: 9500000 },
};

const MONTH_NAMES: Record<number, string> = {
  1: "2026-01 (Jan)",
  2: "2026-02 (Fév)",
  3: "2026-03 (Mar)",
  4: "2026-04 (Avr)",
};

const CSV_FILES = [
  "/resources/power-bi-data-analyst/ventes_2026_01.csv",
  "/resources/power-bi-data-analyst/ventes_2026_02.csv",
  "/resources/power-bi-data-analyst/ventes_2026_03.csv",
  "/resources/power-bi-data-analyst/ventes_2026_04.csv",
];

function parsePowerBiCsv(text: string): SaleRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const rows: SaleRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(";");
    if (parts.length < 11) continue;
    const [id_vente, date_vente, code_produit, code_client, code_region, q, p, c, m, mg, canal] = parts;
    const mois = parseInt(date_vente.slice(5, 7), 10) || 1;
    const prod = DIM_PRODUITS[code_produit] || { produit: code_produit, categorie: "Autre" };
    const reg = DIM_REGIONS[code_region] || { region: code_region, responsable: "Équipe", objectif_annuel: 10000000 };
    rows.push({
      id_vente: id_vente.trim(),
      date_vente: date_vente.trim(),
      mois,
      mois_nom: MONTH_NAMES[mois] || `2026-0${mois}`,
      code_produit: code_produit.trim(),
      produit: prod.produit,
      categorie: prod.categorie,
      code_client: code_client.trim(),
      code_region: code_region.trim(),
      region: reg.region,
      responsable: reg.responsable,
      quantite: Number(q) || 0,
      prix_unitaire: Number(p) || 0,
      cout_unitaire: Number(c) || 0,
      montant: Number(m) || 0,
      marge: Number(mg) || 0,
      canal: canal.trim(),
    });
  }
  return rows;
}

function splitDaxArgs(raw: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQ = false;
  let cur = "";
  let hasSemi = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') inQ = !inQ;
    else if (!inQ) {
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if (ch === ";" && depth === 0) hasSemi = true;
    }
  }
  const sep = hasSemi ? ";" : ",";
  depth = 0;
  inQ = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') {
      inQ = !inQ;
      cur += ch;
    } else if (!inQ && ch === "(") {
      depth++;
      cur += ch;
    } else if (!inQ && ch === ")") {
      depth--;
      cur += ch;
    } else if (!inQ && depth === 0 && ch === sep) {
      args.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim() || args.length > 0) args.push(cur.trim());
  return args;
}

function extractColName(colRef: string): keyof SaleRow | null {
  const m = colRef.match(/\[([a-zA-Z0-9_]+)\]/);
  const raw = (m ? m[1] : colRef).trim().toLowerCase();
  const map: Record<string, keyof SaleRow> = {
    montant: "montant",
    ca: "montant",
    marge: "marge",
    quantite: "quantite",
    prix_unitaire: "prix_unitaire",
    cout_unitaire: "cout_unitaire",
    code_client: "code_client",
    code_produit: "code_produit",
    code_region: "code_region",
    canal: "canal",
    region: "region",
    categorie: "categorie",
    mois: "mois",
    id_vente: "id_vente",
  };
  return map[raw] || null;
}

function applyDaxFilterArg(
  currentRows: SaleRow[],
  allRows: SaleRow[],
  filterArg: string
): SaleRow[] {
  const f = filterArg.trim();
  const allMatch = f.match(/^ALL\(([^)]*)\)$/i);
  if (allMatch) {
    const target = allMatch[1].trim().toLowerCase();
    if (!target || target.includes("faitventes") || target.includes("ventes")) {
      return allRows;
    }
    // ALL(DimRegions) / ALL(DimProduits) / ALL(DimCalendrier) / ALL(FaitVentes[canal])
    return allRows;
  }

  // PREVIOUSMONTH(DimCalendrier[Date])
  if (/^PREVIOUSMONTH\(/i.test(f)) {
    const currentMonths = Array.from(new Set(currentRows.map((r) => r.mois))).sort((a, b) => a - b);
    if (currentMonths.length === 0) return [];
    const maxM = currentMonths[currentMonths.length - 1];
    const prevM = maxM - 1;
    if (prevM < 1) return [];
    const allowedRegs = new Set(currentRows.map((r) => r.code_region));
    const allowedProds = new Set(currentRows.map((r) => r.code_produit));
    const allowedCanals = new Set(currentRows.map((r) => r.canal));
    return allRows.filter(
      (r) =>
        r.mois === prevM &&
        allowedRegs.has(r.code_region) &&
        allowedProds.has(r.code_produit) &&
        allowedCanals.has(r.canal)
    );
  }

  // DATESYTD(DimCalendrier[Date])
  if (/^DATESYTD\(/i.test(f)) {
    const currentMonths = Array.from(new Set(currentRows.map((r) => r.mois))).sort((a, b) => a - b);
    if (currentMonths.length === 0) return [];
    const maxM = currentMonths[currentMonths.length - 1];
    const allowedRegs = new Set(currentRows.map((r) => r.code_region));
    const allowedProds = new Set(currentRows.map((r) => r.code_produit));
    const allowedCanals = new Set(currentRows.map((r) => r.canal));
    return allRows.filter(
      (r) =>
        r.mois <= maxM &&
        allowedRegs.has(r.code_region) &&
        allowedProds.has(r.code_produit) &&
        allowedCanals.has(r.canal)
    );
  }

  // Simple equality/inequality predicate: Table[col] = "val" or Table[col] >= 1000000
  const pred = f.match(/^([A-Za-z0-9_[\]]+)\s*(>=|<=|<>|=|>|<)\s*(.+)$/);
  if (pred) {
    const col = extractColName(pred[1]);
    const op = pred[2];
    const rhsRaw = pred[3].trim().replace(/^"|"$/g, "");
    if (!col) return currentRows;
    const rhsNum = Number(rhsRaw);
    return currentRows.filter((row) => {
      const val = row[col];
      if (typeof val === "number" && !Number.isNaN(rhsNum)) {
        if (op === "=") return val === rhsNum;
        if (op === "<>") return val !== rhsNum;
        if (op === ">=") return val >= rhsNum;
        if (op === "<=") return val <= rhsNum;
        if (op === ">") return val > rhsNum;
        return val < rhsNum;
      }
      const sv = String(val).toLowerCase();
      const sr = rhsRaw.toLowerCase();
      return op === "<>" ? sv !== sr : sv === sr;
    });
  }
  return currentRows;
}

function evalDaxExpr(
  rawExpr: string,
  ctxRows: SaleRow[],
  allRows: SaleRow[],
  vars: Record<string, number>
): number {
  let expr = rawExpr.trim();
  // Remove optional "Nom Mesure :=" prefix
  if (/^[A-Za-zÀ-ÿ0-9_ %().-]+\s*:=/.test(expr) && !/^VAR\s+/i.test(expr)) {
    expr = expr.replace(/^[A-Za-zÀ-ÿ0-9_ %().-]+\s*:=\s*/, "").trim();
  }
  // Remove DAX comments (-- or //)
  expr = expr
    .split(/\r?\n/)
    .map((line) => line.replace(/--.*$/, "").replace(/\/\/.*$/, ""))
    .join("\n")
    .trim();

  // VAR ... RETURN ...
  if (/\bVAR\b/i.test(expr) && /\bRETURN\b/i.test(expr)) {
    const localVars = { ...vars };
    const retIdx = expr.search(/\bRETURN\b/i);
    const varBlock = expr.slice(0, retIdx);
    const returnBody = expr.slice(retIdx + 6).trim();
    const varMatches = varBlock.split(/\bVAR\b/i).slice(1);
    for (const chunk of varMatches) {
      const eq = chunk.indexOf("=");
      if (eq === -1) continue;
      const vName = chunk.slice(0, eq).trim();
      const vExpr = chunk.slice(eq + 1).trim();
      localVars[vName] = evalDaxExpr(vExpr, ctxRows, allRows, localVars);
    }
    return evalDaxExpr(returnBody, ctxRows, allRows, localVars);
  }

  // Strip wrapping parentheses
  if (expr.startsWith("(") && expr.endsWith(")")) {
    let d = 0;
    let inQ = false;
    let wraps = true;
    for (let i = 0; i < expr.length; i++) {
      if (expr[i] === '"') inQ = !inQ;
      else if (!inQ) {
        if (expr[i] === "(") d++;
        else if (expr[i] === ")") {
          d--;
          if (d === 0 && i < expr.length - 1) {
            wraps = false;
            break;
          }
        }
      }
    }
    if (wraps) return evalDaxExpr(expr.slice(1, -1), ctxRows, allRows, vars);
  }

  // + and - at top level
  {
    let d = 0;
    let inQ = false;
    for (let i = expr.length - 1; i >= 1; i--) {
      const ch = expr[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ) {
        if (ch === ")") d++;
        else if (ch === "(") d--;
        else if (d === 0 && (ch === "+" || ch === "-")) {
          const prev = expr.slice(0, i).trimEnd().slice(-1);
          if (!prev || "+-*/(,;=".includes(prev)) continue;
          const left = evalDaxExpr(expr.slice(0, i), ctxRows, allRows, vars);
          const right = evalDaxExpr(expr.slice(i + 1), ctxRows, allRows, vars);
          return ch === "+" ? left + right : left - right;
        }
      }
    }
  }

  // * and / at top level
  {
    let d = 0;
    let inQ = false;
    for (let i = expr.length - 1; i >= 1; i--) {
      const ch = expr[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ) {
        if (ch === ")") d++;
        else if (ch === "(") d--;
        else if (d === 0 && (ch === "*" || ch === "/")) {
          const left = evalDaxExpr(expr.slice(0, i), ctxRows, allRows, vars);
          const right = evalDaxExpr(expr.slice(i + 1), ctxRows, allRows, vars);
          if (ch === "/") return right === 0 ? 0 : left / right;
          return left * right;
        }
      }
    }
  }

  // Function call
  const fn = expr.match(/^([A-Z_][A-Z0-9_]*)\(([\s\S]*)\)$/i);
  if (fn) {
    const name = fn[1].toUpperCase();
    const args = splitDaxArgs(fn[2]);
    switch (name) {
      case "SUM": {
        const col = extractColName(args[0] || "");
        if (!col) throw new Error(`Colonne inconnue : ${args[0]}`);
        return ctxRows.reduce((s, r) => s + Number(r[col] || 0), 0);
      }
      case "AVERAGE": {
        const col = extractColName(args[0] || "");
        if (!col || ctxRows.length === 0) return 0;
        return ctxRows.reduce((s, r) => s + Number(r[col] || 0), 0) / ctxRows.length;
      }
      case "MIN": {
        const col = extractColName(args[0] || "");
        if (!col || ctxRows.length === 0) return 0;
        return Math.min(...ctxRows.map((r) => Number(r[col] || 0)));
      }
      case "MAX": {
        const col = extractColName(args[0] || "");
        if (!col || ctxRows.length === 0) return 0;
        return Math.max(...ctxRows.map((r) => Number(r[col] || 0)));
      }
      case "COUNTROWS":
        return ctxRows.length;
      case "DISTINCTCOUNT": {
        const col = extractColName(args[0] || "");
        if (!col) return 0;
        return new Set(ctxRows.map((r) => String(r[col]))).size;
      }
      case "DIVIDE": {
        const num = evalDaxExpr(args[0] || "0", ctxRows, allRows, vars);
        const den = evalDaxExpr(args[1] || "1", ctxRows, allRows, vars);
        const alt = args[2] !== undefined ? evalDaxExpr(args[2], ctxRows, allRows, vars) : 0;
        return den === 0 ? alt : num / den;
      }
      case "SUMX": {
        const rowExpr = args[1] || "0";
        return ctxRows.reduce((acc, row) => {
          let replaced = rowExpr;
          replaced = replaced.replace(/[A-Za-z0-9_]*\[quantite\]/gi, String(row.quantite));
          replaced = replaced.replace(/[A-Za-z0-9_]*\[prix_unitaire\]/gi, String(row.prix_unitaire));
          replaced = replaced.replace(/[A-Za-z0-9_]*\[cout_unitaire\]/gi, String(row.cout_unitaire));
          replaced = replaced.replace(/[A-Za-z0-9_]*\[montant\]/gi, String(row.montant));
          replaced = replaced.replace(/[A-Za-z0-9_]*\[marge\]/gi, String(row.marge));
          return acc + evalDaxExpr(replaced, [row], allRows, vars);
        }, 0);
      }
      case "CALCULATE": {
        let nextCtx = ctxRows;
        for (let i = 1; i < args.length; i++) {
          nextCtx = applyDaxFilterArg(nextCtx, allRows, args[i]);
        }
        return evalDaxExpr(args[0] || "0", nextCtx, allRows, vars);
      }
      case "TOTALYTD": {
        const ytdRows = applyDaxFilterArg(ctxRows, allRows, "DATESYTD(DimCalendrier[Date])");
        return evalDaxExpr(args[0] || "0", ytdRows, allRows, vars);
      }
      case "ROUND": {
        const v = evalDaxExpr(args[0] || "0", ctxRows, allRows, vars);
        const d = Math.round(evalDaxExpr(args[1] || "0", ctxRows, allRows, vars));
        const p = Math.pow(10, d);
        return Math.round(v * p) / p;
      }
      case "ABS":
        return Math.abs(evalDaxExpr(args[0] || "0", ctxRows, allRows, vars));
      case "BLANK":
        return 0;
      default:
        throw new Error(`Fonction DAX non reconnue : ${name}`);
    }
  }

  // Variable lookup
  if (expr in vars) return vars[expr];

  // Number literal
  const num = Number(expr.replace(",", "."));
  if (!Number.isNaN(num)) return num;

  throw new Error(`Expression DAX non reconnue : ${expr}`);
}

function formatDaxValue(val: number, daxText: string): string {
  const isPct =
    /taux|part|%|variation|mom|croissance/i.test(daxText) ||
    (Math.abs(val) <= 2 && val !== 0 && /DIVIDE/i.test(daxText) && !/COUNTROWS|DISTINCTCOUNT/i.test(daxText));
  if (isPct && Math.abs(val) <= 5) {
    return `${(val * 100).toFixed(2)} %`;
  }
  return Math.round(val).toLocaleString("fr-FR");
}

function getPresetsForModule(moduleOrder: number): DaxPreset[] {
  if (moduleOrder <= 2) {
    return [
      {
        label: "1. CA Total consolidé (4 CSV)",
        dax: "CA Total := SUM(FaitVentes[montant])",
        groupBy: "mois",
        hint: "Vérifie le total exact des 4 fichiers mensuels combinés : 338 600 000 FCFA sur 320 ventes.",
      },
      {
        label: "2. Nombre de lignes importées",
        dax: "Nb Ventes := COUNTROWS(FaitVentes)",
        groupBy: "mois",
        hint: "Contrôle d'intégrité Power Query : Jan=80, Fév=75, Mar=85, Avr=80 (Total = 320).",
      },
      {
        label: "3. Marge Totale consolidée",
        dax: "Marge Totale := SUM(FaitVentes[marge])",
        groupBy: "region",
        hint: "Marge totale = 96 753 000 FCFA répartie sur les 4 régions UEMOA.",
      },
      {
        label: "4. Clients uniques actifs",
        dax: "Clients Actifs := DISTINCTCOUNT(FaitVentes[code_client])",
        groupBy: "region",
        hint: "40 clients distincts au total ; filtre par canal ou mois pour observer l'évolution.",
      },
    ];
  }
  if (moduleOrder <= 4) {
    return [
      {
        label: "1. CA par Région (Modèle en étoile)",
        dax: "CA Total := SUM(FaitVentes[montant])",
        groupBy: "region",
        hint: "Le filtre de DimRegions se propage 1→* vers FaitVentes : R03 Lomé/Cotonou mène à 92,91 M FCFA.",
      },
      {
        label: "2. CA par Mois (DimCalendrier)",
        dax: "CA Mensuel := SUM(FaitVentes[montant])",
        groupBy: "mois",
        hint: "Grâce à la colonne NumMois de DimCalendrier, les mois sont triés chronologiquement (Jan→Avr).",
      },
      {
        label: "3. Volume d'unités par Produit",
        dax: "Unités Vendues := SUM(FaitVentes[quantite])",
        groupBy: "produit",
        hint: "1 491 unités vendues sur les 6 références de DimProduits.",
      },
      {
        label: "4. Panier Moyen par Canal",
        dax: "Panier Moyen := DIVIDE(SUM(FaitVentes[montant]), COUNTROWS(FaitVentes), 0)",
        groupBy: "canal",
        hint: "Panier moyen global = 1 058 125 FCFA, calculé dynamiquement dans chaque contexte de filtre.",
      },
    ];
  }
  if (moduleOrder === 5) {
    return [
      {
        label: "1. Taux de Marge avec VAR & DIVIDE",
        dax: "Taux Marge := \nVAR ca = SUM(FaitVentes[montant])\nVAR mg = SUM(FaitVentes[marge])\nRETURN DIVIDE(mg, ca, 0)",
        groupBy: "produit",
        hint: "P006 affiche 40,00 % de marge contre 26,67 % pour P001 malgré son gros volume de CA !",
      },
      {
        label: "2. Recalcul ligne à ligne (SUMX)",
        dax: "CA SUMX := SUMX(FaitVentes, FaitVentes[quantite] * FaitVentes[prix_unitaire])",
        groupBy: "region",
        hint: "Itérateur SUMX : évalue quantité × prix sur chaque ligne puis somme, sans colonne calculée inutile.",
      },
      {
        label: "3. Panier Moyen par Client unique",
        dax: "CA par Client := DIVIDE(SUM(FaitVentes[montant]), DISTINCTCOUNT(FaitVentes[code_client]), 0)",
        groupBy: "region",
        hint: "Mesure réutilisable qui s'adapte à n'importe quel segment sans stocker de colonne.",
      },
      {
        label: "4. Marge Unitaire Moyenne",
        dax: "Marge par Unité := DIVIDE(SUM(FaitVentes[marge]), SUM(FaitVentes[quantite]), 0)",
        groupBy: "produit",
        hint: "Toujours préférer DIVIDE(SUM(), SUM()) plutôt qu'une moyenne de ratios !",
      },
    ];
  }
  if (moduleOrder === 6) {
    return [
      {
        label: "1. Part du CA global (CALCULATE + ALL)",
        dax: "Part CA % := \nVAR ca_local = SUM(FaitVentes[montant])\nVAR ca_global = CALCULATE(SUM(FaitVentes[montant]), ALL(FaitVentes))\nRETURN DIVIDE(ca_local, ca_global, 0)",
        groupBy: "produit",
        hint: "ALL() retire le filtre de ligne pour obtenir le dénominateur global : P001 pèse 45,43 % du CA !",
      },
      {
        label: "2. CA Canal En ligne uniquement (CALCULATE)",
        dax: 'CA En Ligne := CALCULATE(SUM(FaitVentes[montant]), FaitVentes[canal] = "En ligne")',
        groupBy: "region",
        hint: "CALCULATE injecte le filtre Canal = En ligne sur chaque région (total = 93 225 000 FCFA).",
      },
      {
        label: "3. Part du Digital par Région (%)",
        dax: 'Part Digital % := \nVAR ca_web = CALCULATE(SUM(FaitVentes[montant]), FaitVentes[canal] = "En ligne")\nRETURN DIVIDE(ca_web, SUM(FaitVentes[montant]), 0)',
        groupBy: "region",
        hint: "Compare le poids du canal En ligne région par région pour orienter le budget marketing.",
      },
      {
        label: "4. CA Grosses Commandes (≥ 1,5M FCFA)",
        dax: "CA Grands Deals := CALCULATE(SUM(FaitVentes[montant]), FaitVentes[montant] >= 1500000)",
        groupBy: "canal",
        hint: "Isole le chiffre d'affaires généré par les transactions à forte valeur unitaire.",
      },
    ];
  }
  if (moduleOrder === 7) {
    return [
      {
        label: "1. CA Cumulé depuis Janvier (TOTALYTD)",
        dax: "CA YTD := TOTALYTD(SUM(FaitVentes[montant]), DimCalendrier[Date])",
        groupBy: "mois",
        hint: "Observe le cumul progressif : Jan 83,99M → Fév 173,80M → Mar 258,495M → Avr 338,60M FCFA.",
      },
      {
        label: "2. CA Mois Précédent (PREVIOUSMONTH)",
        dax: "CA M-1 := CALCULATE(SUM(FaitVentes[montant]), PREVIOUSMONTH(DimCalendrier[Date]))",
        groupBy: "mois",
        hint: "En Février, CA M-1 renvoie 83 990 000 FCFA (Janvier) ; en Mars, 89 810 000 FCFA (Février).",
      },
      {
        label: "3. Variation MoM % (Mois vs M-1)",
        dax: "Variation MoM % := \nVAR ca = SUM(FaitVentes[montant])\nVAR prev = CALCULATE(SUM(FaitVentes[montant]), PREVIOUSMONTH(DimCalendrier[Date]))\nRETURN DIVIDE(ca - prev, prev, 0)",
        groupBy: "mois",
        hint: "Février : +6,93 % | Mars : -5,70 % | Avril : -5,42 % — signal immédiat pour le CODIR !",
      },
      {
        label: "4. Marge Cumulée YTD",
        dax: "Marge YTD := TOTALYTD(SUM(FaitVentes[marge]), DimCalendrier[Date])",
        groupBy: "mois",
        hint: "Suit la marge accumulée depuis le 1er janvier jusqu'à 96 753 000 FCFA fin avril.",
      },
    ];
  }
  // Modules 8..11 : Visuels, Rapport, Service & RLS
  return [
    {
      label: "1. KPI Exécutif — Taux de Marge Global",
      dax: "Taux Marge := DIVIDE(SUM(FaitVentes[marge]), SUM(FaitVentes[montant]), 0)",
      groupBy: "region",
      hint: "Active le simulateur RLS ci-dessus (ex: Moussa Traoré R01) pour voir le filtrage sécurisé par rôle !",
    },
    {
      label: "2. Part CA par Canal (Matrice & Barres)",
      dax: "Part Canal % := DIVIDE(SUM(FaitVentes[montant]), CALCULATE(SUM(FaitVentes[montant]), ALL(FaitVentes)), 0)",
      groupBy: "canal",
      hint: "Partenaire = 39,37 % | Boutique = 33,10 % | En ligne = 27,53 %.",
    },
    {
      label: "3. Variation MoM % (Courbe tendance)",
      dax: "Variation MoM % := \nVAR ca = SUM(FaitVentes[montant])\nVAR prev = CALCULATE(SUM(FaitVentes[montant]), PREVIOUSMONTH(DimCalendrier[Date]))\nRETURN DIVIDE(ca - prev, prev, 0)",
      groupBy: "mois",
      hint: "Teste les segments + rôles RLS : chaque responsable de zone ne voit que ses propres mois !",
    },
    {
      label: "4. Audit — Panier Moyen par Produit",
      dax: "Panier Produit := DIVIDE(SUM(FaitVentes[montant]), COUNTROWS(FaitVentes), 0)",
      groupBy: "produit",
      hint: "Audit qualité avant publication Power BI Service : aucune valeur BLANK ou erreur.",
    },
  ];
}

export default function PowerBiInteractiveLab({ moduleOrder }: { moduleOrder: number }) {
  const presets = useMemo(() => getPresetsForModule(moduleOrder), [moduleOrder]);
  const [allRows, setAllRows] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Segments Power BI + Simulateur RLS
  const [regionFilter, setRegionFilter] = useState<string>("ALL");
  const [moisFilter, setMoisFilter] = useState<string>("ALL");
  const [canalFilter, setCanalFilter] = useState<string>("ALL");
  const [rlsRole, setRlsRole] = useState<string>("ALL");

  const [dax, setDax] = useState<string>(presets[0]?.dax || "CA Total := SUM(FaitVentes[montant])");
  const [groupBy, setGroupBy] = useState<"region" | "mois" | "produit" | "canal">(presets[0]?.groupBy || "region");
  const [activeHint, setActiveHint] = useState<string>(presets[0]?.hint || "");

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all(CSV_FILES.map((url) => fetch(url).then((r) => (r.ok ? r.text() : ""))))
      .then((texts) => {
        if (!active) return;
        const combined = texts.flatMap((t) => parsePowerBiCsv(t));
        setAllRows(combined);
      })
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const first = presets[0];
    if (first) {
      setDax(first.dax);
      setGroupBy(first.groupBy);
      setActiveHint(first.hint);
    }
  }, [presets]);

  // Données visibles selon le rôle RLS (sécurité de niveau ligne)
  const rlsRows = useMemo(() => {
    if (rlsRole === "ALL") return allRows;
    return allRows.filter((r) => r.code_region === rlsRole);
  }, [allRows, rlsRole]);

  // Données filtrées par les segments Power BI
  const filteredRows = useMemo(() => {
    return rlsRows.filter((r) => {
      if (regionFilter !== "ALL" && r.code_region !== regionFilter) return false;
      if (moisFilter !== "ALL" && String(r.mois) !== moisFilter) return false;
      if (canalFilter !== "ALL" && r.canal !== canalFilter) return false;
      return true;
    });
  }, [rlsRows, regionFilter, moisFilter, canalFilter]);

  // 4 Cartes KPI Power BI en temps réel
  const kpis = useMemo(() => {
    const ca = filteredRows.reduce((s, r) => s + r.montant, 0);
    const marge = filteredRows.reduce((s, r) => s + r.marge, 0);
    const taux = ca > 0 ? (marge / ca) * 100 : 0;
    const clients = new Set(filteredRows.map((r) => r.code_client)).size;
    return { ca, marge, taux, count: filteredRows.length, clients };
  }, [filteredRows]);

  // Évaluation de la mesure DAX (Total + Matrice groupée)
  const daxOutput = useMemo(() => {
    if (rlsRows.length === 0) return { ok: true, total: "—", breakdown: [] as Array<{ label: string; value: number; formatted: string }> };
    try {
      const totalNum = evalDaxExpr(dax, filteredRows, rlsRows, {});
      const groups = new Map<string, SaleRow[]>();
      const orderedKeys: string[] = [];
      for (const r of filteredRows) {
        const key =
          groupBy === "region"
            ? `${r.code_region} · ${r.region}`
            : groupBy === "mois"
            ? r.mois_nom
            : groupBy === "produit"
            ? `${r.code_produit} · ${r.produit}`
            : r.canal;
        if (!groups.has(key)) {
          groups.set(key, []);
          orderedKeys.push(key);
        }
        groups.get(key)!.push(r);
      }
      orderedKeys.sort((a, b) => a.localeCompare(b, "fr"));
      const breakdown = orderedKeys.map((label) => {
        const subRows = groups.get(label) || [];
        const v = evalDaxExpr(dax, subRows, rlsRows, {});
        return { label, value: v, formatted: formatDaxValue(v, dax) };
      });
      return {
        ok: true,
        total: formatDaxValue(totalNum, dax),
        breakdown,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Erreur de syntaxe DAX",
        total: "Erreur",
        breakdown: [],
      };
    }
  }, [dax, filteredRows, rlsRows, groupBy]);

  const maxBar = Math.max(1, ...daxOutput.breakdown.map((b) => Math.abs(b.value)));

  return (
    <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_18px_rgba(11,37,69,0.06)] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <BarChart3 size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Labo Power BI &amp; DAX interactif · Modèle en étoile réel (320 ventes)
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Teste tes mesures DAX, segments et rôles RLS en direct
            </h2>
          </div>
        </div>
        {loading ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
            <Loader2 size={13} className="animate-spin" /> Chargement des 4 CSV…
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58]">
            <CheckCircle2 size={13} /> Modèle prêt ({allRows.length} lignes · 4 tables)
          </span>
        )}
      </div>

      {/* Barre Segments Power BI + Simulateur RLS */}
      <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <label className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Filter size={11} /> Segment Région
          </span>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-[#0B2545] outline-none focus:border-[#00a86b]"
          >
            <option value="ALL">Toutes les régions</option>
            {Object.entries(DIM_REGIONS).map(([code, r]) => (
              <option key={code} value={code}>
                {code} · {r.region}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Filter size={11} /> Segment Mois
          </span>
          <select
            value={moisFilter}
            onChange={(e) => setMoisFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-[#0B2545] outline-none focus:border-[#00a86b]"
          >
            <option value="ALL">Tous (Jan–Avr 2026)</option>
            {Object.entries(MONTH_NAMES).map(([m, label]) => (
              <option key={m} value={m}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Filter size={11} /> Segment Canal
          </span>
          <select
            value={canalFilter}
            onChange={(e) => setCanalFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-[#0B2545] outline-none focus:border-[#00a86b]"
          >
            <option value="ALL">Tous les canaux</option>
            <option value="Boutique">Boutique</option>
            <option value="En ligne">En ligne</option>
            <option value="Partenaire">Partenaire</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-bold text-amber-700">
            <Shield size={11} /> Afficher en tant que (RLS)
          </span>
          <select
            value={rlsRole}
            onChange={(e) => setRlsRole(e.target.value)}
            className="w-full rounded-xl border border-amber-200 bg-amber-50/50 px-2.5 py-2 text-xs font-bold text-[#0B2545] outline-none focus:border-amber-500"
          >
            <option value="ALL">Direction Générale (Toutes zones)</option>
            {Object.entries(DIM_REGIONS).map(([code, r]) => (
              <option key={code} value={code}>
                RLS {r.responsable} ({code})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 4 Cartes KPI Power BI dynamiques */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">CA Total (FCFA)</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold text-[#0B2545] font-mono">
            {kpis.ca.toLocaleString("fr-FR")}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Marge Totale</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold text-[#008b58] font-mono">
            {kpis.marge.toLocaleString("fr-FR")}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Taux de Marge</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold text-[#0B2545] font-mono">
            {kpis.taux.toFixed(2)} %
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ventes / Clients</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold text-[#0B2545] font-mono">
            {kpis.count} / {kpis.clients}
          </p>
        </div>
      </div>

      {/* Presets DAX du module */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">
          Mesures DAX guidées du Module {moduleOrder} (clique pour tester le contexte de filtre) :
        </p>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setDax(p.dax);
                setGroupBy(p.groupBy);
                setActiveHint(p.hint);
              }}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50/60 hover:text-[#008b58] transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Éditeur de mesure DAX */}
      <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600">
            Éditeur de mesure DAX (supporte <code className="font-mono text-[#0B2545]">SUM</code>,{" "}
            <code className="font-mono text-[#0B2545]">SUMX</code>,{" "}
            <code className="font-mono text-[#0B2545]">DIVIDE</code>,{" "}
            <code className="font-mono text-[#0B2545]">CALCULATE</code>,{" "}
            <code className="font-mono text-[#0B2545]">ALL</code>,{" "}
            <code className="font-mono text-[#0B2545]">TOTALYTD</code>,{" "}
            <code className="font-mono text-[#0B2545]">PREVIOUSMONTH</code>,{" "}
            <code className="font-mono text-[#0B2545]">VAR/RETURN</code>)
          </span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            {(
              [
                ["region", "Par Région"],
                ["mois", "Par Mois"],
                ["produit", "Par Produit"],
                ["canal", "Par Canal"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setGroupBy(k)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  groupBy === k ? "bg-[#0B2545] text-white" : "text-slate-600 hover:text-[#0B2545]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={dax}
          onChange={(e) => setDax(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-slate-200 bg-[#0B1528] p-3.5 font-mono text-xs sm:text-sm text-emerald-300 outline-none focus:border-[#00a86b]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          {activeHint ? (
            <p className="text-xs text-slate-600 flex-1">
              <strong className="text-[#0B2545]">À observer :</strong> {activeHint}
            </p>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => {
              setRegionFilter("ALL");
              setMoisFilter("ALL");
              setCanalFilter("ALL");
              setRlsRole("ALL");
              const first = presets[0];
              if (first) {
                setDax(first.dax);
                setGroupBy(first.groupBy);
                setActiveHint(first.hint);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-[#0B2545] hover:text-[#0B2545] transition"
          >
            <RotateCcw size={13} /> Réinitialiser filtres
          </button>
        </div>
      </div>

      {/* Résultat Visuel Matrice + Barres Power BI */}
      {!daxOutput.ok ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-2.5 text-xs font-bold text-rose-800">
          <AlertCircle size={16} className="shrink-0" />
          <span>{daxOutput.error}</span>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200/80 overflow-hidden">
          <div className="bg-emerald-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80">
            <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0B2545]">
              <Play size={13} className="text-[#008b58]" /> Visuel Matrice Power BI (calcul en direct)
            </span>
            <span className="font-mono text-sm sm:text-base font-extrabold text-[#008b58]">
              Total : {daxOutput.total}
            </span>
          </div>

          <div className="divide-y divide-slate-100 bg-white">
            {daxOutput.breakdown.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 text-center">
                Aucune ligne ne correspond à cette combinaison de filtres / rôle RLS.
              </p>
            ) : (
              daxOutput.breakdown.map((row) => {
                const pct = Math.min(100, Math.round((Math.abs(row.value) / maxBar) * 100));
                const negative = row.value < 0;
                return (
                  <div key={row.label} className="px-4 py-2.5 grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <span className="sm:col-span-5 text-xs font-bold text-[#0B2545] truncate">
                      {row.label}
                    </span>
                    <div className="sm:col-span-5 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          negative ? "bg-rose-500" : "bg-[#00a86b]"
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <span
                      className={`sm:col-span-2 text-right font-mono text-xs font-extrabold ${
                        negative ? "text-rose-600" : "text-[#0B2545]"
                      }`}
                    >
                      {row.formatted}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
