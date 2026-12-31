"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Play, RotateCcw, Table2 } from "lucide-react";

type CellValue = string | number | boolean | null;
type SheetName = "Ventes" | "Produits" | "Parametres";

type SheetGrid = {
  name: SheetName;
  subtitle: string;
  headers: string[];
  rows: CellValue[][]; // Row 2..N (header is row 1)
};

type ExcelPreset = {
  label: string;
  formula: string;
  mode: "single" | "column";
  hint: string;
};

const SHEETS: Record<SheetName, SheetGrid> = {
  Ventes: {
    name: "Ventes",
    subtitle: "10 lignes (A1:I11)",
    headers: ["Ref", "Date", "Region", "Commercial", "CodeProd", "Quantite", "PrixUnit", "CoutUnit", "CA"],
    rows: [
      ["V001", "2026-01-05", "Abidjan", "Awa Diop", "P01", 4, 150000, 95000, 600000],
      ["V002", "2026-01-14", "Dakar", "Kofi Mensah", "P02", 6, 85000, 50000, 510000],
      ["V003", "2026-01-22", "Cotonou", "Aminata Koné", "P03", 3, 120000, 78000, 360000],
      ["V004", "2026-02-03", "Abidjan", "Awa Diop", "P04", 2, 240000, 155000, 480000],
      ["V005", "2026-02-11", "Lomé", "Yao Kouassi", "P01", 5, 150000, 95000, 750000],
      ["V006", "2026-02-19", "Dakar", "Kofi Mensah", "P05", 8, 45000, 24000, 360000],
      ["V007", "2026-03-04", "Abidjan", "Aminata Koné", "P02", 7, 85000, 50000, 595000],
      ["V008", "2026-03-16", "Cotonou", "Yao Kouassi", "P04", 3, 240000, 155000, 720000],
      ["V009", "2026-04-02", "Dakar", "Awa Diop", "P03", 4, 120000, 78000, 480000],
      ["V010", "2026-04-12", "Abidjan", "  kofi mensah ", "P999", 0, 0, 0, 0],
    ],
  },
  Produits: {
    name: "Produits",
    subtitle: "5 références (A1:D6)",
    headers: ["CodeProd", "Produit", "Categorie", "PrixRef"],
    rows: [
      ["P01", "Laptop Pro 14", "Informatique", 150000],
      ["P02", "Écran 27 Full HD", "Informatique", 85000],
      ["P03", "Pack Bureau Ergonomique", "Mobilier", 120000],
      ["P04", "Station Travail Data", "Informatique", 240000],
      ["P05", "Kit Accessoires USB-C", "Accessoires", 45000],
    ],
  },
  Parametres: {
    name: "Parametres",
    subtitle: "Constantes fixes (A1:B4)",
    headers: ["Parametre", "Valeur"],
    rows: [
      ["Taux_TVA", 0.18],
      ["Objectif_CA", 500000],
      ["Remise_VIP", 0.1],
    ],
  },
};

function colLettersToIndex(letters: string): number {
  let idx = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    idx = idx * 26 + (upper.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function indexToColLetters(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function getCellRaw(sheetName: SheetName, colIdx: number, rowNum: number): CellValue {
  const sheet = SHEETS[sheetName];
  if (!sheet || rowNum < 1 || colIdx < 0 || colIdx >= sheet.headers.length) return null;
  if (rowNum === 1) return sheet.headers[colIdx];
  const row = sheet.rows[rowNum - 2];
  if (!row) return null;
  return row[colIdx] ?? null;
}

function expandRange(rangeToken: string, defaultSheet: SheetName): CellValue[] {
  let sheet: SheetName = defaultSheet;
  let body = rangeToken.trim();
  const bang = body.indexOf("!");
  if (bang !== -1) {
    const rawSheet = body.slice(0, bang).replace(/^'|'$/g, "");
    if (rawSheet in SHEETS) sheet = rawSheet as SheetName;
    body = body.slice(bang + 1);
  }
  const parts = body.split(":");
  if (parts.length !== 2) return [];
  const m1 = parts[0].match(/^\$?([A-Z]+)\$?(\d+)$/i);
  const m2 = parts[1].match(/^\$?([A-Z]+)\$?(\d+)$/i);
  if (!m1 || !m2) return [];
  const c1 = colLettersToIndex(m1[1]);
  const r1 = parseInt(m1[2], 10);
  const c2 = colLettersToIndex(m2[1]);
  const r2 = parseInt(m2[2], 10);
  const values: CellValue[] = [];
  for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
      values.push(getCellRaw(sheet, c, r));
    }
  }
  return values;
}

function expandRangeMatrix(rangeToken: string, defaultSheet: SheetName): CellValue[][] {
  let sheet: SheetName = defaultSheet;
  let body = rangeToken.trim();
  const bang = body.indexOf("!");
  if (bang !== -1) {
    const rawSheet = body.slice(0, bang).replace(/^'|'$/g, "");
    if (rawSheet in SHEETS) sheet = rawSheet as SheetName;
    body = body.slice(bang + 1);
  }
  const parts = body.split(":");
  if (parts.length !== 2) return [];
  const m1 = parts[0].match(/^\$?([A-Z]+)\$?(\d+)$/i);
  const m2 = parts[1].match(/^\$?([A-Z]+)\$?(\d+)$/i);
  if (!m1 || !m2) return [];
  const c1 = colLettersToIndex(m1[1]);
  const r1 = parseInt(m1[2], 10);
  const c2 = colLettersToIndex(m2[1]);
  const r2 = parseInt(m2[2], 10);
  const matrix: CellValue[][] = [];
  for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
    const rowVals: CellValue[] = [];
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
      rowVals.push(getCellRaw(sheet, c, r));
    }
    matrix.push(rowVals);
  }
  return matrix;
}

// Décale les références relatives (sans $) quand on recopie une formule vers la ligne rowOffset
function shiftFormulaRow(formula: string, rowOffset: number): string {
  if (rowOffset === 0) return formula;
  let out = "";
  let inQuotes = false;
  let i = 0;
  while (i < formula.length) {
    const ch = formula[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      out += ch;
      i++;
      continue;
    }
    if (!inQuotes) {
      const slice = formula.slice(i);
      const match = slice.match(/^((?:[A-Za-z_][A-Za-z0-9_]*!)?\$?[A-Za-z]{1,2})(\$?)(\d+)(?![A-Za-z0-9_(])/);
      if (match) {
        const prefix = match[1];
        const rowDollar = match[2];
        const rowNum = parseInt(match[3], 10);
        // Évite de modifier les noms de fonctions ou mots collés à gauche
        const prev = i > 0 ? formula[i - 1] : "";
        if (!/[A-Za-z0-9_.]/.test(prev)) {
          const nextRow = rowDollar === "$" ? rowNum : rowNum + rowOffset;
          out += `${prefix}${rowDollar}${nextRow}`;
          i += match[0].length;
          continue;
        }
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function splitTopLevelArgs(argsStr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuotes = false;
  let current = "";
  // Utilise ';' en priorité si présent au niveau 0, sinon ','
  let hasSemicolon = false;
  for (let i = 0; i < argsStr.length; i++) {
    const c = argsStr[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (c === ";" && depth === 0) hasSemicolon = true;
    }
  }
  const sep = hasSemicolon ? ";" : ",";
  depth = 0;
  inQuotes = false;
  for (let i = 0; i < argsStr.length; i++) {
    const c = argsStr[i];
    if (c === '"') {
      inQuotes = !inQuotes;
      current += c;
    } else if (!inQuotes && c === "(") {
      depth++;
      current += c;
    } else if (!inQuotes && c === ")") {
      depth--;
      current += c;
    } else if (!inQuotes && depth === 0 && c === sep) {
      args.push(current.trim());
      current = "";
    } else {
      current += c;
    }
  }
  if (current.trim().length > 0 || args.length > 0) {
    args.push(current.trim());
  }
  return args;
}

function toNum(v: CellValue): number {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (!trimmed) return 0;
    const normalized = trimmed.replace(/\s+/g, "").replace(",", ".");
    const n = Number(normalized);
    if (!Number.isNaN(n)) return n;
    // Date ISO YYYY-MM-DD → numéro de série approximatif (jours depuis 1900)
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const ms = Date.parse(trimmed + "T00:00:00Z");
      if (!Number.isNaN(ms)) return Math.floor(ms / 86400000) + 25569;
    }
  }
  return Number.NaN;
}

function parseIsoDate(v: CellValue): Date | null {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())) {
    const d = new Date(v.trim() + "T00:00:00Z");
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function matchesCriterion(val: CellValue, criterion: CellValue): boolean {
  if (typeof criterion === "string") {
    const c = criterion.trim();
    const opMatch = c.match(/^(>=|<=|<>|>|<|=)(.*)$/);
    if (opMatch) {
      const op = opMatch[1];
      const rhsRaw = opMatch[2].trim();
      const nVal = toNum(val);
      const nRhs = toNum(rhsRaw);
      if (!Number.isNaN(nVal) && !Number.isNaN(nRhs)) {
        if (op === ">=") return nVal >= nRhs;
        if (op === "<=") return nVal <= nRhs;
        if (op === ">") return nVal > nRhs;
        if (op === "<") return nVal < nRhs;
        if (op === "<>") return nVal !== nRhs;
        return nVal === nRhs;
      }
      const sVal = String(val ?? "").toLowerCase();
      const sRhs = rhsRaw.toLowerCase();
      if (op === "<>") return sVal !== sRhs;
      return sVal === sRhs;
    }
    if (c.includes("*")) {
      const regex = new RegExp("^" + c.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", "i");
      return regex.test(String(val ?? ""));
    }
    return String(val ?? "").trim().toLowerCase() === c.toLowerCase();
  }
  return val === criterion || (toNum(val) === toNum(criterion) && !Number.isNaN(toNum(criterion)));
}

class ExcelError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function evaluateExpr(expr: string, defaultSheet: SheetName): CellValue {
  const s = expr.trim();
  if (!s) return "";

  // String literal
  if (s.startsWith('"') && s.endsWith('"')) {
    let inner = true;
    for (let i = 1; i < s.length - 1; i++) {
      if (s[i] === '"') {
        inner = false;
        break;
      }
    }
    if (inner) return s.slice(1, -1);
  }

  // Parenthesized expression
  if (s.startsWith("(") && s.endsWith(")")) {
    let depth = 0;
    let inQ = false;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '"') inQ = !inQ;
      else if (!inQ) {
        if (s[i] === "(") depth++;
        else if (s[i] === ")") {
          depth--;
          if (depth === 0 && i < s.length - 1) {
            wrapsAll = false;
            break;
          }
        }
      }
    }
    if (wrapsAll) return evaluateExpr(s.slice(1, -1), defaultSheet);
  }

  // Comparison operators at top level (=, <>, >=, <=, >, <)
  {
    let depth = 0;
    let inQ = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ) {
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (depth === 0) {
          const two = s.slice(i, i + 2);
          if (two === ">=" || two === "<=" || two === "<>") {
            const left = evaluateExpr(s.slice(0, i), defaultSheet);
            const right = evaluateExpr(s.slice(i + 2), defaultSheet);
            const nl = toNum(left);
            const nr = toNum(right);
            if (!Number.isNaN(nl) && !Number.isNaN(nr) && typeof left !== "string" && typeof right !== "string") {
              if (two === ">=") return nl >= nr;
              if (two === "<=") return nl <= nr;
              return nl !== nr;
            }
            const sl = String(left ?? "").toLowerCase();
            const sr = String(right ?? "").toLowerCase();
            if (two === "<>") return sl !== sr;
            if (two === ">=") return nl >= nr;
            return nl <= nr;
          }
          if ((ch === "=" || ch === ">" || ch === "<") && s[i - 1] !== "<" && s[i - 1] !== ">" && s[i + 1] !== "=") {
            const left = evaluateExpr(s.slice(0, i), defaultSheet);
            const right = evaluateExpr(s.slice(i + 1), defaultSheet);
            if (ch === "=") {
              if (typeof left === "number" && typeof right === "number") return left === right;
              return String(left ?? "").toLowerCase() === String(right ?? "").toLowerCase();
            }
            const nl = toNum(left);
            const nr = toNum(right);
            return ch === ">" ? nl > nr : nl < nr;
          }
        }
      }
    }
  }

  // String concatenation &
  {
    let depth = 0;
    let inQ = false;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === '"') inQ = !inQ;
      else if (!inQ) {
        if (s[i] === ")") depth++;
        else if (s[i] === "(") depth--;
        else if (depth === 0 && s[i] === "&") {
          const left = evaluateExpr(s.slice(0, i), defaultSheet);
          const right = evaluateExpr(s.slice(i + 1), defaultSheet);
          return `${left ?? ""}${right ?? ""}`;
        }
      }
    }
  }

  // + and - at top level (scan right to left for left-associativity)
  {
    let depth = 0;
    let inQ = false;
    for (let i = s.length - 1; i >= 1; i--) {
      const ch = s[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ) {
        if (ch === ")") depth++;
        else if (ch === "(") depth--;
        else if (depth === 0 && (ch === "+" || ch === "-")) {
          const prevNonSpace = s.slice(0, i).trimEnd().slice(-1);
          if (!prevNonSpace || "+-*/(&=<>".includes(prevNonSpace)) continue;
          const left = toNum(evaluateExpr(s.slice(0, i), defaultSheet));
          const right = toNum(evaluateExpr(s.slice(i + 1), defaultSheet));
          if (Number.isNaN(left) || Number.isNaN(right)) throw new ExcelError("#VALEUR!");
          return ch === "+" ? left + right : left - right;
        }
      }
    }
  }

  // * and / at top level
  {
    let depth = 0;
    let inQ = false;
    for (let i = s.length - 1; i >= 1; i--) {
      const ch = s[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ) {
        if (ch === ")") depth++;
        else if (ch === "(") depth--;
        else if (depth === 0 && (ch === "*" || ch === "/")) {
          const left = toNum(evaluateExpr(s.slice(0, i), defaultSheet));
          const right = toNum(evaluateExpr(s.slice(i + 1), defaultSheet));
          if (Number.isNaN(left) || Number.isNaN(right)) throw new ExcelError("#VALEUR!");
          if (ch === "/") {
            if (right === 0) throw new ExcelError("#DIV/0!");
            return left / right;
          }
          return left * right;
        }
      }
    }
  }

  // Unary minus
  if (s.startsWith("-")) {
    const val = toNum(evaluateExpr(s.slice(1), defaultSheet));
    if (Number.isNaN(val)) throw new ExcelError("#VALEUR!");
    return -val;
  }

  // Function call
  const fnMatch = s.match(/^([A-ZÀ-ÿ_.0-9]+)\(([\s\S]*)\)$/i);
  if (fnMatch) {
    const rawName = fnMatch[1].toUpperCase();
    const args = fnMatch[2].trim() ? splitTopLevelArgs(fnMatch[2]) : [];
    return evaluateFunction(rawName, args, defaultSheet);
  }

  // Booleans
  if (s.toUpperCase() === "VRAI" || s.toUpperCase() === "TRUE") return true;
  if (s.toUpperCase() === "FAUX" || s.toUpperCase() === "FALSE") return false;

  // Number literal (supports French decimal comma or percentage)
  if (/^\d+([.,]\d+)?%?$/.test(s)) {
    const isPct = s.endsWith("%");
    const n = Number(s.replace("%", "").replace(",", "."));
    return isPct ? n / 100 : n;
  }

  // Single cell reference (e.g. F2, $B$2, Parametres!$B$2)
  const cellMatch = s.match(/^(?:([A-Za-z_][A-Za-z0-9_]*)!)?\$?([A-Za-z]{1,2})\$?(\d+)$/);
  if (cellMatch) {
    const sheetCandidate = cellMatch[1];
    const sheet: SheetName =
      sheetCandidate && sheetCandidate in SHEETS ? (sheetCandidate as SheetName) : defaultSheet;
    const colIdx = colLettersToIndex(cellMatch[2]);
    const rowNum = parseInt(cellMatch[3], 10);
    return getCellRaw(sheet, colIdx, rowNum);
  }

  throw new ExcelError("#NOM?");
}

function collectNumericValues(args: string[], defaultSheet: SheetName): number[] {
  const nums: number[] = [];
  for (const a of args) {
    if (a.includes(":")) {
      for (const v of expandRange(a, defaultSheet)) {
        if (typeof v === "number" && !Number.isNaN(v)) nums.push(v);
      }
    } else {
      const v = evaluateExpr(a, defaultSheet);
      if (typeof v === "number" && !Number.isNaN(v)) nums.push(v);
    }
  }
  return nums;
}

function evaluateFunction(name: string, args: string[], defaultSheet: SheetName): CellValue {
  switch (name) {
    case "SOMME":
    case "SUM":
      return collectNumericValues(args, defaultSheet).reduce((acc, n) => acc + n, 0);

    case "MOYENNE":
    case "AVERAGE": {
      const nums = collectNumericValues(args, defaultSheet);
      if (nums.length === 0) throw new ExcelError("#DIV/0!");
      return nums.reduce((acc, n) => acc + n, 0) / nums.length;
    }

    case "MIN": {
      const nums = collectNumericValues(args, defaultSheet);
      return nums.length ? Math.min(...nums) : 0;
    }

    case "MAX": {
      const nums = collectNumericValues(args, defaultSheet);
      return nums.length ? Math.max(...nums) : 0;
    }

    case "NB":
    case "COUNT":
      return collectNumericValues(args, defaultSheet).length;

    case "NBVAL":
    case "COUNTA": {
      let c = 0;
      for (const a of args) {
        const vals = a.includes(":") ? expandRange(a, defaultSheet) : [evaluateExpr(a, defaultSheet)];
        for (const v of vals) {
          if (v !== null && v !== undefined && String(v) !== "") c++;
        }
      }
      return c;
    }

    case "SI":
    case "IF": {
      const cond = Boolean(evaluateExpr(args[0] || "FAUX", defaultSheet));
      return cond
        ? evaluateExpr(args[1] || "VRAI", defaultSheet)
        : evaluateExpr(args[2] || "FAUX", defaultSheet);
    }

    case "ET":
    case "AND":
      return args.every((a) => Boolean(evaluateExpr(a, defaultSheet)));

    case "OU":
    case "OR":
      return args.some((a) => Boolean(evaluateExpr(a, defaultSheet)));

    case "SIERREUR":
    case "IFERROR": {
      try {
        return evaluateExpr(args[0] || "", defaultSheet);
      } catch {
        return evaluateExpr(args[1] || '""', defaultSheet);
      }
    }

    case "ESTNUM":
    case "ISNUMBER": {
      const v = evaluateExpr(args[0] || "", defaultSheet);
      return typeof v === "number" || parseIsoDate(v) !== null;
    }

    case "ARRONDI":
    case "ROUND": {
      const n = toNum(evaluateExpr(args[0] || "0", defaultSheet));
      const d = Math.round(toNum(evaluateExpr(args[1] || "0", defaultSheet)));
      const factor = Math.pow(10, d);
      return Math.round(n * factor) / factor;
    }

    case "ABS":
      return Math.abs(toNum(evaluateExpr(args[0] || "0", defaultSheet)));

    case "DIVIDE": {
      const num = toNum(evaluateExpr(args[0] || "0", defaultSheet));
      const den = toNum(evaluateExpr(args[1] || "0", defaultSheet));
      if (den === 0) return args[2] ? evaluateExpr(args[2], defaultSheet) : 0;
      return num / den;
    }

    case "RECHERCHEX":
    case "XLOOKUP": {
      const needle = evaluateExpr(args[0] || "", defaultSheet);
      const lookupArr = expandRange(args[1] || "", defaultSheet);
      const returnArr = expandRange(args[2] || "", defaultSheet);
      const idx = lookupArr.findIndex(
        (v) => String(v ?? "").trim().toLowerCase() === String(needle ?? "").trim().toLowerCase()
      );
      if (idx === -1) {
        if (args[3] !== undefined) return evaluateExpr(args[3], defaultSheet);
        throw new ExcelError("#N/A");
      }
      return returnArr[idx] ?? null;
    }

    case "RECHERCHEV":
    case "VLOOKUP": {
      const needle = evaluateExpr(args[0] || "", defaultSheet);
      const matrix = expandRangeMatrix(args[1] || "", defaultSheet);
      const colIndex = Math.round(toNum(evaluateExpr(args[2] || "1", defaultSheet))) - 1;
      for (const row of matrix) {
        if (String(row[0] ?? "").trim().toLowerCase() === String(needle ?? "").trim().toLowerCase()) {
          if (colIndex < 0 || colIndex >= row.length) throw new ExcelError("#REF!");
          return row[colIndex] ?? null;
        }
      }
      throw new ExcelError("#N/A");
    }

    case "EQUIV":
    case "MATCH": {
      const needle = evaluateExpr(args[0] || "", defaultSheet);
      const arr = expandRange(args[1] || "", defaultSheet);
      const idx = arr.findIndex(
        (v) => String(v ?? "").trim().toLowerCase() === String(needle ?? "").trim().toLowerCase()
      );
      if (idx === -1) throw new ExcelError("#N/A");
      return idx + 1;
    }

    case "INDEX": {
      const arr = expandRange(args[0] || "", defaultSheet);
      const pos = Math.round(toNum(evaluateExpr(args[1] || "1", defaultSheet))) - 1;
      if (pos < 0 || pos >= arr.length) throw new ExcelError("#REF!");
      return arr[pos] ?? null;
    }

    case "NB.SI":
    case "COUNTIF": {
      const arr = expandRange(args[0] || "", defaultSheet);
      const crit = evaluateExpr(args[1] || "", defaultSheet);
      return arr.filter((v) => matchesCriterion(v, crit)).length;
    }

    case "SOMME.SI":
    case "SUMIF": {
      const critArr = expandRange(args[0] || "", defaultSheet);
      const crit = evaluateExpr(args[1] || "", defaultSheet);
      const sumArr = args[2] ? expandRange(args[2], defaultSheet) : critArr;
      let total = 0;
      for (let i = 0; i < critArr.length; i++) {
        if (matchesCriterion(critArr[i], crit)) {
          const n = toNum(sumArr[i]);
          if (!Number.isNaN(n)) total += n;
        }
      }
      return total;
    }

    case "SOMME.SI.ENS":
    case "SUMIFS": {
      const sumArr = expandRange(args[0] || "", defaultSheet);
      const pairs: Array<{ range: CellValue[]; crit: CellValue }> = [];
      for (let i = 1; i + 1 < args.length; i += 2) {
        pairs.push({
          range: expandRange(args[i], defaultSheet),
          crit: evaluateExpr(args[i + 1], defaultSheet),
        });
      }
      let total = 0;
      for (let idx = 0; idx < sumArr.length; idx++) {
        if (pairs.every((p) => matchesCriterion(p.range[idx], p.crit))) {
          const n = toNum(sumArr[idx]);
          if (!Number.isNaN(n)) total += n;
        }
      }
      return total;
    }

    case "NB.SI.ENS":
    case "COUNTIFS": {
      const pairs: Array<{ range: CellValue[]; crit: CellValue }> = [];
      for (let i = 0; i + 1 < args.length; i += 2) {
        pairs.push({
          range: expandRange(args[i], defaultSheet),
          crit: evaluateExpr(args[i + 1], defaultSheet),
        });
      }
      if (pairs.length === 0) return 0;
      let count = 0;
      for (let idx = 0; idx < pairs[0].range.length; idx++) {
        if (pairs.every((p) => matchesCriterion(p.range[idx], p.crit))) count++;
      }
      return count;
    }

    case "MOYENNE.SI.ENS":
    case "AVERAGEIFS": {
      const avgArr = expandRange(args[0] || "", defaultSheet);
      const pairs: Array<{ range: CellValue[]; crit: CellValue }> = [];
      for (let i = 1; i + 1 < args.length; i += 2) {
        pairs.push({
          range: expandRange(args[i], defaultSheet),
          crit: evaluateExpr(args[i + 1], defaultSheet),
        });
      }
      let sum = 0;
      let count = 0;
      for (let idx = 0; idx < avgArr.length; idx++) {
        if (pairs.every((p) => matchesCriterion(p.range[idx], p.crit))) {
          const n = toNum(avgArr[idx]);
          if (!Number.isNaN(n)) {
            sum += n;
            count++;
          }
        }
      }
      if (count === 0) throw new ExcelError("#DIV/0!");
      return sum / count;
    }

    case "SUPPRESPACE":
    case "TRIM":
      return String(evaluateExpr(args[0] || "", defaultSheet) ?? "")
        .trim()
        .replace(/\s+/g, " ");

    case "MAJUSCULE":
    case "UPPER":
      return String(evaluateExpr(args[0] || "", defaultSheet) ?? "").toUpperCase();

    case "MINUSCULE":
    case "LOWER":
      return String(evaluateExpr(args[0] || "", defaultSheet) ?? "").toLowerCase();

    case "NOMPROPRE":
    case "PROPER":
      return String(evaluateExpr(args[0] || "", defaultSheet) ?? "")
        .toLowerCase()
        .replace(/(^|\s|-)\S/g, (m) => m.toUpperCase());

    case "GAUCHE":
    case "LEFT": {
      const text = String(evaluateExpr(args[0] || "", defaultSheet) ?? "");
      const n = args[1] ? Math.round(toNum(evaluateExpr(args[1], defaultSheet))) : 1;
      return text.slice(0, Math.max(0, n));
    }

    case "DROITE":
    case "RIGHT": {
      const text = String(evaluateExpr(args[0] || "", defaultSheet) ?? "");
      const n = args[1] ? Math.round(toNum(evaluateExpr(args[1], defaultSheet))) : 1;
      return n <= 0 ? "" : text.slice(-n);
    }

    case "STXT":
    case "MID": {
      const text = String(evaluateExpr(args[0] || "", defaultSheet) ?? "");
      const start = Math.max(1, Math.round(toNum(evaluateExpr(args[1] || "1", defaultSheet)))) - 1;
      const len = Math.max(0, Math.round(toNum(evaluateExpr(args[2] || "1", defaultSheet))));
      return text.slice(start, start + len);
    }

    case "NBCAR":
    case "LEN":
      return String(evaluateExpr(args[0] || "", defaultSheet) ?? "").length;

    case "CONCAT":
    case "CONCATENER":
    case "CONCATENATE":
      return args.map((a) => String(evaluateExpr(a, defaultSheet) ?? "")).join("");

    case "ANNEE":
    case "YEAR": {
      const d = parseIsoDate(evaluateExpr(args[0] || "", defaultSheet));
      if (!d) throw new ExcelError("#VALEUR!");
      return d.getUTCFullYear();
    }

    case "MOIS":
    case "MONTH": {
      const d = parseIsoDate(evaluateExpr(args[0] || "", defaultSheet));
      if (!d) throw new ExcelError("#VALEUR!");
      return d.getUTCMonth() + 1;
    }

    case "JOUR":
    case "DAY": {
      const d = parseIsoDate(evaluateExpr(args[0] || "", defaultSheet));
      if (!d) throw new ExcelError("#VALEUR!");
      return d.getUTCDate();
    }

    case "AUJOURDHUI":
    case "TODAY":
      return new Date().toISOString().slice(0, 10);

    default:
      throw new ExcelError("#NOM?");
  }
}

function runExcelFormula(formula: string, sheet: SheetName): { ok: boolean; value: string } {
  const trimmed = formula.trim();
  if (!trimmed) return { ok: false, value: "Saisissez une formule commençant par =" };
  if (!trimmed.startsWith("=")) return { ok: true, value: trimmed };
  try {
    const res = evaluateExpr(trimmed.slice(1), sheet);
    if (typeof res === "number") {
      if (Math.abs(res) < 1 && res !== 0 && Number.isFinite(res)) {
        return { ok: true, value: `${(res * 100).toFixed(1)} % (${res.toFixed(4)})` };
      }
      return {
        ok: true,
        value: Number.isInteger(res)
          ? res.toLocaleString("fr-FR")
          : res.toLocaleString("fr-FR", { maximumFractionDigits: 2 }),
      };
    }
    if (typeof res === "boolean") return { ok: true, value: res ? "VRAI" : "FAUX" };
    return { ok: true, value: String(res ?? "") };
  } catch (err) {
    if (err instanceof ExcelError) return { ok: false, value: err.code };
    return { ok: false, value: "#ERREUR!" };
  }
}

function getPresetsForModule(moduleOrder: number): ExcelPreset[] {
  if (moduleOrder === 0) {
    return [
      {
        label: "1. Référence absolue TVA ($B$2)",
        formula: "=I2*Parametres!$B$2",
        mode: "column",
        hint: "Observe que I2 change à chaque ligne (I2→I11), tandis que Parametres!$B$2 reste verrouillé sur 18 %.",
      },
      {
        label: "2. Piège référence relative (sans $)",
        formula: "=I2*Parametres!B2",
        mode: "column",
        hint: "Sans $, B2 glisse vers B3 (500 000 !), puis B4, puis des cellules vides — voilà pourquoi $ est vital.",
      },
      {
        label: "3. CA total du classeur",
        formula: "=SOMME(I2:I11)",
        mode: "single",
        hint: "Additionne toute la plage I2:I11 de la feuille Ventes.",
      },
      {
        label: "4. Contrôle type numérique",
        formula: "=ESTNUM(G2)",
        mode: "column",
        hint: "Vérifie ligne par ligne que PrixUnit est bien un nombre exploitable.",
      },
    ];
  }
  if (moduleOrder === 1) {
    return [
      {
        label: "1. Marge commerciale par vente",
        formula: "=F2*(G2-H2)",
        mode: "column",
        hint: "Quantité × (Prix unitaire − Coût unitaire) sur chaque vente.",
      },
      {
        label: "2. Statut d'objectif (SI)",
        formula: '=SI(I2>=Parametres!$B$3;"Objectif atteint";"À suivre")',
        mode: "column",
        hint: "Compare chaque CA à l'objectif fixe de 500 000 FCFA (Parametres!$B$3).",
      },
      {
        label: "3. Taux de marge sécurisé (SIERREUR)",
        formula: '=SIERREUR(ARRONDI(((G2-H2)/G2)*100;1);"À vérifier")',
        mode: "column",
        hint: "Ligne V010 (Prix = 0) : au lieu d'afficher #DIV/0!, SIERREUR renvoie explicitement « À vérifier ».",
      },
      {
        label: "4. Vente prioritaire (SI + ET)",
        formula: '=SI(ET(I2>=500000;F2>=4);"Prioritaire";"Standard")',
        mode: "column",
        hint: "Exige deux conditions simultanées : CA ≥ 500 000 FCFA ET Quantité ≥ 4.",
      },
    ];
  }
  if (moduleOrder === 2) {
    return [
      {
        label: "1. Nettoyer espaces & casse (V010)",
        formula: "=NOMPROPRE(SUPPRESPACE(D2))",
        mode: "column",
        hint: "Regarde la ligne V010 : «   kofi mensah  » devient proprement « Kofi Mensah ».",
      },
      {
        label: "2. Détecter les lignes à 0 (anomalies)",
        formula: '=SI(F2<=0;"Anomalie quantité";"OK")',
        mode: "column",
        hint: "Repère immédiatement V010 dont la quantité vaut 0.",
      },
      {
        label: "3. Compter les ventes valides",
        formula: '=NB.SI(F2:F11;">0")',
        mode: "single",
        hint: "Compte uniquement les lignes dont la quantité est strictement supérieure à 0.",
      },
      {
        label: "4. Vérifier l'unicité de Ref",
        formula: "=NB.SI($A$2:$A$11;A2)",
        mode: "column",
        hint: "Renvoie 1 si la référence est unique ; >1 dès qu'un doublon apparaît.",
      },
    ];
  }
  if (moduleOrder === 3) {
    return [
      {
        label: "1. Nom du produit (RECHERCHEX)",
        formula: '=RECHERCHEX(E2;Produits!$A$2:$A$6;Produits!$B$2:$B$6;"Code inconnu")',
        mode: "column",
        hint: "Enrichit chaque vente depuis Produits et signale explicitement P999 comme « Code inconnu ».",
      },
      {
        label: "2. Catégorie via INDEX + EQUIV",
        formula: '=SIERREUR(INDEX(Produits!$C$2:$C$6;EQUIV(E2;Produits!$A$2:$A$6;0));"Anomalie P999")',
        mode: "column",
        hint: "Alternative compatible 100 % des versions d'Excel (avant Office 365).",
      },
      {
        label: "3. Prix catalogue via RECHERCHEV",
        formula: '=SIERREUR(RECHERCHEV(E2;Produits!$A$2:$D$6;4;FAUX);"Introuvable")',
        mode: "column",
        hint: "4e colonne de la plage Produits!$A$2:$D$6 en correspondance exacte (FAUX).",
      },
      {
        label: "4. Contrôle écart prix facturé vs catalogue",
        formula: '=SIERREUR(G2-RECHERCHEX(E2;Produits!$A$2:$A$6;Produits!$D$2:$D$6);"Code absent")',
        mode: "column",
        hint: "Audit commercial : renvoie 0 si le prix facturé correspond exactement au tarif catalogue.",
      },
    ];
  }
  if (moduleOrder === 4) {
    return [
      {
        label: "1. Nettoyer Commercial (SUPPRESPACE+NOMPROPRE)",
        formula: "=NOMPROPRE(SUPPRESPACE(D2))",
        mode: "column",
        hint: "Supprime les espaces parasites et uniformise les majuscules sur V010.",
      },
      {
        label: "2. Code clé unique (CONCAT + GAUCHE)",
        formula: '=CONCAT(A2;"-";MAJUSCULE(GAUCHE(C2;3));"-";ANNEE(B2))',
        mode: "column",
        hint: "Produit un identifiant standardisé ex. V001-ABI-2026.",
      },
      {
        label: "3. Extraire le mois (MOIS)",
        formula: "=MOIS(B2)",
        mode: "column",
        hint: "Extrait le numéro du mois (1 à 4) depuis la vraie date ISO.",
      },
      {
        label: "4. Calculer le trimestre (T1 / T2)",
        formula: '=SI(MOIS(B2)<=3;"T1 2026";"T2 2026")',
        mode: "column",
        hint: "Regroupe automatiquement chaque vente dans son trimestre.",
      },
    ];
  }
  if (moduleOrder === 5) {
    return [
      {
        label: "1. CA total Abidjan (SOMME.SI.ENS)",
        formula: '=SOMME.SI.ENS(I2:I11;C2:C11;"Abidjan")',
        mode: "single",
        hint: "Additionne uniquement les ventes réalisées à Abidjan.",
      },
      {
        label: "2. CA Abidjan sur ventes ≥ 500k",
        formula: '=SOMME.SI.ENS(I2:I11;C2:C11;"Abidjan";I2:I11;">=500000")',
        mode: "single",
        hint: "Additionne selon deux critères simultanés : Région = Abidjan ET CA ≥ 500 000 FCFA.",
      },
      {
        label: "3. Nb ventes valides Dakar (NB.SI.ENS)",
        formula: '=NB.SI.ENS(C2:C11;"Dakar";F2:F11;">0")',
        mode: "single",
        hint: "Compte les ventes de Dakar avec quantité > 0.",
      },
      {
        label: "4. Panier moyen sécurisé Abidjan",
        formula: '=SIERREUR(ARRONDI(SOMME.SI.ENS(I2:I11;C2:C11;"Abidjan")/NB.SI.ENS(C2:C11;"Abidjan";F2:F11;">0");0);"Aucune vente")',
        mode: "single",
        hint: "Calcule le panier moyen en protégeant la division contre zéro.",
      },
    ];
  }
  if (moduleOrder === 6) {
    return [
      {
        label: "1. Synthèse TCD — CA Dakar",
        formula: '=SOMME.SI.ENS(I2:I11;C2:C11;"Dakar")',
        mode: "single",
        hint: "Vérifie le chiffre exact que ton TCD doit afficher pour la ligne Dakar.",
      },
      {
        label: "2. Part de chaque vente dans le CA (%)",
        formula: "=ARRONDI((I2/SOMME($I$2:$I$11))*100;1)",
        mode: "column",
        hint: "Équivalent de l'option TCD « Afficher les valeurs → % du total général ».",
      },
      {
        label: "3. Nombre de commandes par commercial",
        formula: '=NB.SI.ENS(D2:D11;"Awa Diop";F2:F11;">0")',
        mode: "single",
        hint: "Contrôle croisé avant d'ajouter ton segment Commercial.",
      },
      {
        label: "4. Total général de contrôle",
        formula: "=SOMME(I2:I11)",
        mode: "single",
        hint: "Doit toujours correspondre exactement au Total général de ton TCD.",
      },
    ];
  }
  if (moduleOrder === 7) {
    return [
      {
        label: "1. Part CA Abidjan vs Total (%)",
        formula: '=ARRONDI((SOMME.SI.ENS(I2:I11;C2:C11;"Abidjan")/SOMME(I2:I11))*100;1)',
        mode: "single",
        hint: "Chiffre clé à mettre directement dans le titre déclaratif de ton graphique !",
      },
      {
        label: "2. Écart à l'objectif (500 000 FCFA)",
        formula: "=I2-Parametres!$B$3",
        mode: "column",
        hint: "Base idéale pour un graphique en barres d'écarts positif/négatif.",
      },
      {
        label: "3. Meilleure vente du trimestre (MAX)",
        formula: "=MAX(I2:I11)",
        mode: "single",
        hint: "Sert à calibrer l'axe et annoter le pic sur ta courbe.",
      },
      {
        label: "4. Panier moyen global (lignes valides)",
        formula: '=ARRONDI(MOYENNE.SI.ENS(I2:I11;F2:F11;">0");0)',
        mode: "single",
        hint: "Ligne de référence horizontale à tracer sur un graphique de comparaison.",
      },
    ];
  }
  if (moduleOrder === 8) {
    return [
      {
        label: "1. Simulation nettoyage Power Query (Commercial)",
        formula: "=NOMPROPRE(SUPPRESPACE(D2))",
        mode: "column",
        hint: "Équivalent exact de Text.Proper(Text.Trim([Commercial])) dans Power Query.",
      },
      {
        label: "2. Simulation jointure gauche Produits",
        formula: '=RECHERCHEX(E2;Produits!$A$2:$A$6;Produits!$B$2:$B$6;"null (non trouvé)")',
        mode: "column",
        hint: "En jointure gauche, V010 reste dans la table avec null au lieu de disparaître silencieusement.",
      },
      {
        label: "3. Contrôle nb lignes avant/après fusion",
        formula: "=NBVAL(A2:A11)",
        mode: "single",
        hint: "Après une fusion Power Query, le nombre de lignes doit rester strictement égal à 10.",
      },
      {
        label: "4. Colonne calculée Marge (Power Query)",
        formula: "=F2*(G2-H2)",
        mode: "column",
        hint: "Reproduit une colonne personnalisée ajoutée avant chargement.",
      },
    ];
  }
  if (moduleOrder === 9) {
    return [
      {
        label: "1. Mesure CA Total (= SUM)",
        formula: "=SOMME(I2:I11)",
        mode: "single",
        hint: "Équivalent de la mesure DAX : CA Total := SUM(FaitVentes[CA]).",
      },
      {
        label: "2. Mesure Taux de marge sécurisé (DIVIDE)",
        formula: "=ARRONDI(DIVIDE(I2-F2*H2;I2;0)*100;1)",
        mode: "column",
        hint: "DIVIDE gère automatiquement la division par zéro (ligne V010 → 0 % au lieu d'erreur).",
      },
      {
        label: "3. Contrôle unicité clé Dimension Produits",
        formula: "=NBVAL(Produits!A2:A6)",
        mode: "single",
        hint: "Chaque code produit doit être unique côté « 1 » de la relation 1-à-plusieurs.",
      },
      {
        label: "4. CA Informatique (P01+P02+P04)",
        formula: '=SOMME.SI(E2:E11;"P01";I2:I11)+SOMME.SI(E2:E11;"P02";I2:I11)+SOMME.SI(E2:E11;"P04";I2:I11)',
        mode: "single",
        hint: "Avec un modèle en étoile Power Pivot, un simple filtre Catégorie='Informatique' calcule ce total instantanément.",
      },
    ];
  }
  if (moduleOrder === 10) {
    return [
      {
        label: "1. Carte KPI #1 — CA Total (FCFA)",
        formula: "=SOMME(I2:I11)",
        mode: "single",
        hint: "Premier KPI en haut à gauche du Dashboard exécutif.",
      },
      {
        label: "2. Carte KPI #2 — Ventes valides",
        formula: '=NB.SI(F2:F11;">0")',
        mode: "single",
        hint: "Exclut les anomalies de quantité = 0 pour ne pas fausser le volume.",
      },
      {
        label: "3. Carte KPI #3 — Panier Moyen",
        formula: '=ARRONDI(DIVIDE(SOMME(I2:I11);NB.SI(F2:F11;">0");0);0)',
        mode: "single",
        hint: "CA Total divisé par le nombre de commandes valides.",
      },
      {
        label: "4. Carte KPI #4 — % ventes ≥ Objectif",
        formula: '=ARRONDI(DIVIDE(NB.SI(I2:I11;">=500000");NB.SI(F2:F11;">0");0)*100;1)',
        mode: "single",
        hint: "Mesure la part de transactions qui atteignent la cible de 500 000 FCFA.",
      },
    ];
  }
  // Module 11 : Audit, contrôle qualité & automatisation
  return [
    {
      label: "1. Audit — Nb de codes produits invalides",
      formula: '=NB.SI(E2:E11;"P999")',
      mode: "single",
      hint: "Indicateur de contrôle qualité à afficher dans ta feuille Lisez-moi / Audit.",
    },
    {
      label: "2. Audit — Contrôle cohérence F*G = CA",
      formula: '=SI(F2*G2=I2;"OK";"Écart détecté")',
      mode: "column",
      hint: "Vérifie automatiquement qu'aucune cellule de CA n'a été écrasée manuellement.",
    },
    {
      label: "3. Audit — Nb de lignes à quantité nulle",
      formula: '=NB.SI(F2:F11;"<=0")',
      mode: "single",
      hint: "Doit afficher 0 avant envoi au CODIR.",
    },
    {
      label: "4. Audit — Écart de contrôle Total",
      formula: "=SOMME(I2:I11)-4855000",
      mode: "single",
      hint: "Un contrôle d'équilibre doit toujours retourner 0.",
    },
  ];
}

export default function ExcelInteractiveLab({ moduleOrder }: { moduleOrder: number }) {
  const presets = useMemo(() => getPresetsForModule(moduleOrder), [moduleOrder]);
  const [activeSheet, setActiveSheet] = useState<SheetName>("Ventes");
  const [formula, setFormula] = useState<string>(presets[0]?.formula || "=SOMME(I2:I11)");
  const [mode, setMode] = useState<"single" | "column">(presets[0]?.mode || "single");
  const [activeHint, setActiveHint] = useState<string>(presets[0]?.hint || "");
  const [singleResult, setSingleResult] = useState<{ ok: boolean; value: string } | null>(null);
  const [columnResults, setColumnResults] = useState<Array<{ rowNum: number; ref: string; formula: string; ok: boolean; value: string }>>([]);

  useEffect(() => {
    const first = presets[0];
    if (first) {
      setFormula(first.formula);
      setMode(first.mode);
      setActiveHint(first.hint);
      setSingleResult(null);
      setColumnResults([]);
    }
  }, [presets]);

  const executeFormula = (expr = formula, execMode = mode) => {
    if (execMode === "single") {
      setColumnResults([]);
      setSingleResult(runExcelFormula(expr, "Ventes"));
    } else {
      setSingleResult(null);
      const rows = SHEETS.Ventes.rows.map((row, idx) => {
        const shifted = shiftFormulaRow(expr, idx);
        const res = runExcelFormula(shifted, "Ventes");
        return {
          rowNum: idx + 2,
          ref: String(row[0]),
          formula: shifted,
          ok: res.ok,
          value: res.value,
        };
      });
      setColumnResults(rows);
    }
  };

  const currentSheet = SHEETS[activeSheet];

  return (
    <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-7 shadow-[0_2px_18px_rgba(11,37,69,0.06)] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#008b58]">
            <Table2 size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008b58]">
              Labo Excel interactif · Sans installation
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Teste tes formules Excel en direct (FR &amp; EN)
            </h2>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-[#008b58]">
          <CheckCircle2 size={13} /> Moteur Excel prêt (0 ms)
        </span>
      </div>

      {/* Presets du module */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">
          Exemples guidés du Module {moduleOrder} (clique pour charger &amp; exécuter) :
        </p>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setFormula(p.formula);
                setMode(p.mode);
                setActiveHint(p.hint);
                setActiveSheet("Ventes");
                executeFormula(p.formula, p.mode);
              }}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0B2545] hover:border-[#00a86b] hover:bg-emerald-50/60 hover:text-[#008b58] transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Barre de formule Excel fx */}
      <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <span className="rounded-lg bg-[#0B2545] px-2 py-0.5 font-mono text-emerald-300">fx</span>
            <span>Barre de formule (point-virgule `;` ou virgule `,`, FR ou EN)</span>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`rounded-lg px-2.5 py-1 transition ${
                mode === "single" ? "bg-[#0B2545] text-white" : "text-slate-600 hover:text-[#0B2545]"
              }`}
            >
              1 cellule (KPI)
            </button>
            <button
              type="button"
              onClick={() => setMode("column")}
              className={`rounded-lg px-2.5 py-1 transition ${
                mode === "column" ? "bg-[#0B2545] text-white" : "text-slate-600 hover:text-[#0B2545]"
              }`}
            >
              Recopier L2 → L11
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={formula}
            onChange={(e) => setFormula(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") executeFormula(formula, mode);
            }}
            placeholder='Ex : =SOMME.SI.ENS(I2:I11;C2:C11;"Abidjan")'
            className="flex-1 rounded-xl border border-slate-200 bg-[#0B1528] px-4 py-3 font-mono text-xs sm:text-sm text-emerald-300 placeholder:text-slate-500 outline-none focus:border-[#00a86b]"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => executeFormula(formula, mode)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00a86b] px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-xs hover:bg-[#008b58] transition"
            >
              <Play size={14} /> Calculer
            </button>
            <button
              type="button"
              onClick={() => {
                const first = presets[0];
                setFormula(first?.formula || "=SOMME(I2:I11)");
                setMode(first?.mode || "single");
                setSingleResult(null);
                setColumnResults([]);
              }}
              title="Réinitialiser"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-3 text-slate-600 hover:border-[#0B2545] hover:text-[#0B2545] transition"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        {activeHint && (
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong className="text-[#0B2545]">À observer :</strong> {activeHint}
          </p>
        )}
      </div>

      {/* Résultat 1 cellule */}
      {singleResult && (
        <div
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            singleResult.ok
              ? "border-emerald-200 bg-emerald-50/70 text-[#0B2545]"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {singleResult.ok ? (
              <CheckCircle2 size={18} className="text-[#008b58] shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Résultat de la formule
            </span>
          </div>
          <span className="font-mono text-lg sm:text-xl font-extrabold text-[#0B2545]">
            {singleResult.value}
          </span>
        </div>
      )}

      {/* Résultat colonne recopiée L2 → L11 */}
      {columnResults.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-emerald-200/80">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-emerald-50 text-[#0B2545]">
              <tr>
                <th className="border-b border-emerald-200 px-3 py-2 font-bold">Ligne</th>
                <th className="border-b border-emerald-200 px-3 py-2 font-bold">Ref</th>
                <th className="border-b border-emerald-200 px-3 py-2 font-bold">Formule recopiée</th>
                <th className="border-b border-emerald-200 px-3 py-2 font-bold text-right">Résultat</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {columnResults.map((r) => (
                <tr key={r.rowNum} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2 font-mono text-slate-500">L{r.rowNum}</td>
                  <td className="px-3 py-2 font-bold text-[#0B2545]">{r.ref}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{r.formula}</td>
                  <td
                    className={`px-3 py-2 font-mono font-bold text-right ${
                      r.ok ? "text-[#008b58]" : "text-rose-600"
                    }`}
                  >
                    {r.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Classeur KORYXA consultable (3 onglets : Ventes, Produits, Parametres) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(["Ventes", "Produits", "Parametres"] as SheetName[]).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setActiveSheet(name)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  activeSheet === name
                    ? "bg-[#0B2545] text-white"
                    : "border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:text-[#0B2545]"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-slate-500">{currentSheet.subtitle}</span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#F4F7FA] text-[#0B2545]">
              <tr>
                <th className="border-b border-r border-slate-200 px-2.5 py-2 font-mono text-[11px] text-slate-400 text-center w-9">
                  #
                </th>
                {currentSheet.headers.map((h, i) => (
                  <th key={h} className="border-b border-r border-slate-200 px-2.5 py-2 font-bold">
                    <span className="mr-1 font-mono text-[10px] text-[#008b58]">
                      {indexToColLetters(i)}
                    </span>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {currentSheet.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/80">
                  <td className="border-r border-slate-200 bg-[#F8FAFC] px-2 py-1.5 font-mono text-[11px] text-slate-400 text-center">
                    {rIdx + 2}
                  </td>
                  {row.map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className={`border-r border-slate-100 px-2.5 py-1.5 whitespace-nowrap ${
                        typeof val === "number"
                          ? "font-mono text-right text-[#0B2545]"
                          : "text-slate-700"
                      }`}
                    >
                      {typeof val === "number" ? val.toLocaleString("fr-FR") : String(val ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
