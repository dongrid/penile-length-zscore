// Reference: Ishii T, Matsuo N, Inokuchi M, Hasegawa T.
// A Cross-Sectional Growth Reference and Chart of Stretched Penile Length
// for Japanese Boys Aged 0–7 Years.
// Horm Res Paediatr. 2014;82:388–393. DOI: 10.1159/000368965
//
// LMS Z-score formula: z = [(X/M)^L - 1] / (L*S)   (L ≠ 0)
//                       z = ln(X/M) / S              (L = 0)
// Reverse: X = M * (1 + L*S*z)^(1/L)                (L ≠ 0)
//          X = M * exp(z*S)                          (L = 0)

interface LMSRow {
  ageYears: number; // decimal years
  L: number;
  M: number; // median SPL in cm
  S: number; // coefficient of variation
}

// Table 2 from Ishii 2014 — age in decimal years (years + months/12)
const LMS_TABLE: LMSRow[] = [
  { ageYears: 0 + 0 / 12, L: -0.44, M: 3.10, S: 0.111 },
  { ageYears: 0 + 1 / 12, L: -0.41, M: 3.16, S: 0.111 },
  { ageYears: 0 + 2 / 12, L: -0.39, M: 3.22, S: 0.112 },
  { ageYears: 0 + 3 / 12, L: -0.36, M: 3.27, S: 0.112 },
  { ageYears: 0 + 6 / 12, L: -0.27, M: 3.41, S: 0.113 },
  { ageYears: 0 + 9 / 12, L: -0.19, M: 3.52, S: 0.114 },
  { ageYears: 1 + 0 / 12, L: -0.12, M: 3.61, S: 0.115 },
  { ageYears: 1 + 6 / 12, L:  0.01, M: 3.78, S: 0.117 },
  { ageYears: 2 + 0 / 12, L:  0.11, M: 3.93, S: 0.118 },
  { ageYears: 2 + 6 / 12, L:  0.18, M: 4.05, S: 0.118 },
  { ageYears: 3 + 0 / 12, L:  0.24, M: 4.15, S: 0.119 },
  { ageYears: 3 + 6 / 12, L:  0.30, M: 4.19, S: 0.120 },
  { ageYears: 4 + 0 / 12, L:  0.35, M: 4.21, S: 0.121 },
  { ageYears: 4 + 6 / 12, L:  0.41, M: 4.26, S: 0.122 },
  { ageYears: 5 + 0 / 12, L:  0.47, M: 4.32, S: 0.124 },
  { ageYears: 5 + 6 / 12, L:  0.54, M: 4.39, S: 0.126 },
  { ageYears: 6 + 0 / 12, L:  0.61, M: 4.46, S: 0.128 },
  { ageYears: 6 + 6 / 12, L:  0.68, M: 4.51, S: 0.130 },
  { ageYears: 7 + 0 / 12, L:  0.76, M: 4.55, S: 0.132 },
];

export const AGE_MIN = 0;
export const AGE_MAX = 7;

/** Linear interpolation of L, M, S at given age (decimal years). */
export function getLMS(ageYears: number): LMSRow {
  const table = LMS_TABLE;
  if (ageYears <= table[0].ageYears) return table[0];
  if (ageYears >= table[table.length - 1].ageYears) return table[table.length - 1];

  let lo = 0;
  for (let i = 0; i < table.length - 1; i++) {
    if (table[i].ageYears <= ageYears && ageYears <= table[i + 1].ageYears) {
      lo = i;
      break;
    }
  }
  const a = table[lo];
  const b = table[lo + 1];
  const t = (ageYears - a.ageYears) / (b.ageYears - a.ageYears);
  return {
    ageYears,
    L: a.L + t * (b.L - a.L),
    M: a.M + t * (b.M - a.M),
    S: a.S + t * (b.S - a.S),
  };
}

/** Z-score from measured SPL (cm) using LMS method. */
export function calcZScore(x: number, L: number, M: number, S: number): number {
  if (Math.abs(L) < 1e-6) {
    return Math.log(x / M) / S;
  }
  return (Math.pow(x / M, L) - 1) / (L * S);
}

/** SPL value (cm) at given Z-score using LMS method. */
export function zToValue(z: number, L: number, M: number, S: number): number {
  if (Math.abs(L) < 1e-6) {
    return M * Math.exp(z * S);
  }
  const inner = 1 + L * S * z;
  if (inner <= 0) return 0;
  return M * Math.pow(inner, 1 / L);
}
