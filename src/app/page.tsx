"use client";

import { useState, useMemo, useRef } from "react";
import AppShell from "@/components/AppShell";
import SplChart from "@/components/SplChart";
import type { ChartPoint } from "@/components/SplChart";
import { getLMS, calcZScore, AGE_MAX } from "@/lib/spl";

const EXTRA_COLORS = ["#f97316", "#a855f7", "#14b8a6", "#ec4899", "#84cc16", "#ef4444"];

interface ExtraMeasurement {
  id: string;
  ageInputMode: "manual" | "date";
  ageYear: number;
  ageMonth: number;
  measureDate: string;
  spl: string;
}

function zColor(z: number): string {
  if (z <= -2.5) return "text-red-600 dark:text-red-400";
  if (z <= -2.0) return "text-orange-500 dark:text-orange-400";
  if (z <= -1.0) return "text-amber-500 dark:text-amber-400";
  if (z <= 1.0)  return "text-emerald-600 dark:text-emerald-400";
  if (z <= 2.0)  return "text-amber-500 dark:text-amber-400";
  return "text-orange-500 dark:text-orange-400";
}

function zInterpret(z: number): string {
  if (z <= -2.5) return "ミクロペニスの可能性（−2.5 SD 未満）";
  if (z <= -2.0) return "低値（−2.5〜−2.0 SD）";
  if (z <= -1.0) return "やや低値（−2.0〜−1.0 SD）";
  if (z <= 1.0)  return "正常範囲（±1 SD 以内）";
  if (z <= 2.0)  return "やや高値（+1〜+2 SD）";
  return "高値（+2 SD 超）";
}

const inputCls =
  "w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

const inputSmCls =
  "w-full rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500";

function parsePositive(s: string): number | null {
  if (s === "") return null;
  const n = parseFloat(s);
  return !isNaN(n) && n > 0 ? n : null;
}

let idCounter = 0;
function newId() { return String(++idCounter); }

export default function Home() {
  const [ageMode, setAgeMode] = useState<"simple" | "exact">("simple");
  const [ageYear, setAgeYear] = useState<number>(0);
  const [ageMonth, setAgeMonth] = useState<number>(6);
  const [birthDate, setBirthDate] = useState<string>("");
  const [measureDate, setMeasureDate] = useState<string>(
    () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" })
  );
  const [splInput, setSplInput] = useState<string>("");
  const [extraMeasurements, setExtraMeasurements] = useState<ExtraMeasurement[]>([]);
  const [selectedPointLabel, setSelectedPointLabel] = useState<string>("1");

  const ageDecimal = useMemo((): number | null => {
    if (ageMode === "exact") {
      if (!birthDate) return null;
      const ms = new Date(measureDate).getTime() - new Date(birthDate).getTime();
      const days = ms / (1000 * 60 * 60 * 24);
      return Math.max(0, days / 365.25);
    }
    return ageYear + ageMonth / 12;
  }, [ageMode, ageYear, ageMonth, birthDate, measureDate]);

  const ageOutOfRange = ageDecimal !== null && (ageDecimal < 0 || ageDecimal > AGE_MAX);

  const mainResult = useMemo(() => {
    const spl = parsePositive(splInput);
    if (spl === null || ageDecimal === null || ageOutOfRange) return { spl, z: null, M: null, S: null, L: null };
    const { L, M, S } = getLMS(ageDecimal);
    const z = calcZScore(spl, L, M, S);
    return { spl, z, M, S, L };
  }, [splInput, ageDecimal, ageOutOfRange]);

  function extraAge(em: ExtraMeasurement, bd: string): number {
    if (em.ageInputMode === "date" && bd && em.measureDate) {
      const ms = new Date(em.measureDate).getTime() - new Date(bd).getTime();
      return Math.max(0, ms / (1000 * 60 * 60 * 24 * 365.25));
    }
    return em.ageYear + em.ageMonth / 12;
  }

  const extraPoints = useMemo((): ChartPoint[] => {
    return extraMeasurements.map((em, idx) => {
      const age = extraAge(em, birthDate);
      const spl = parsePositive(em.spl);
      const inRange = age >= 0 && age <= AGE_MAX;
      const { L, M, S } = getLMS(inRange ? age : 0);
      const z = spl !== null && inRange ? calcZScore(spl, L, M, S) : null;
      return {
        age,
        value: spl,
        z,
        label: String(idx + 2),
        color: EXTRA_COLORS[idx % EXTRA_COLORS.length],
      };
    });
  }, [extraMeasurements, birthDate]);

  const selectedPointData = useMemo(() => {
    if (selectedPointLabel === "1") return null;
    const idx = parseInt(selectedPointLabel) - 2;
    const em = extraMeasurements[idx];
    if (!em) return null;
    const age = extraAge(em, birthDate);
    if (age < 0 || age > AGE_MAX) return null;
    const spl = parsePositive(em.spl);
    const { L, M, S } = getLMS(age);
    const z = spl !== null ? calcZScore(spl, L, M, S) : null;
    return { age, spl, z, M, S, L };
  }, [selectedPointLabel, extraMeasurements, birthDate]);

  const displayResult = selectedPointData ?? mainResult;

  const focusNewId = useRef<string | null>(null);

  function addExtra() {
    const id = newId();
    focusNewId.current = id;
    setExtraMeasurements((prev) => {
      const last = prev[prev.length - 1];
      return [
        ...prev,
        {
          id,
          ageInputMode: birthDate ? "date" : "manual",
          ageYear: last?.ageYear ?? 0,
          ageMonth: last?.ageMonth ?? 6,
          measureDate: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }),
          spl: last?.spl ?? "",
        },
      ];
    });
  }

  function removeExtra(id: string) {
    setExtraMeasurements((prev) => prev.filter((em) => em.id !== id));
  }

  function updateExtra(id: string, field: keyof Omit<ExtraMeasurement, "id">, value: string | number) {
    setExtraMeasurements((prev) =>
      prev.map((em) => em.id === id ? { ...em, [field]: value } : em)
    );
  }

  return (
    <AppShell
      title="陰茎長 Zスコア"
      subtitle="0〜7 歳 · 日本人男児 · 伸展陰茎長（SPL）· Ishii 2014"
      maxWidth="6xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
        {/* Left: inputs */}
        <div className="flex flex-col gap-4">
          {/* Age mode */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 sm:p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">年齢 / 測定値</p>

            {/* Mode toggle */}
            <div className="flex gap-2 mb-3">
              {(["simple", "exact"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setAgeMode(mode)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    ageMode === mode
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                  }`}
                >
                  {mode === "simple" ? "年齢で入力" : "生年月日から計算"}
                </button>
              ))}
            </div>

            {ageMode === "simple" ? (
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex gap-3">
                  <div className="flex-1 min-w-0">
                    <select value={ageYear} onChange={(e) => setAgeYear(Number(e.target.value))} className={inputCls}>
                      {Array.from({ length: 8 }, (_, y) => y).map((y) => (
                        <option key={y} value={y}>{y} 歳</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 min-w-0">
                    <select value={ageMonth} onChange={(e) => setAgeMonth(Number(e.target.value))} className={inputCls}>
                      {Array.from({ length: 12 }, (_, m) => m).map((m) => (
                        <option key={m} value={m}>{m} か月</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 text-right">
                  {ageYear} 歳 {ageMonth} か月（{(ageYear + ageMonth / 12).toFixed(2)} 歳）
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div>
                  <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">生年月日</label>
                  <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">測定日</label>
                  <input type="date" value={measureDate} onChange={(e) => setMeasureDate(e.target.value)} className={inputCls} />
                </div>
              </div>
            )}

            {ageDecimal === null && ageMode === "exact" && (
              <p className="mt-2 text-xs text-amber-500">生年月日を入力してください</p>
            )}
            {ageOutOfRange && (
              <p className="mt-2 text-xs text-red-500 font-medium">対象年齢範囲外です（0〜7 歳のみ）</p>
            )}
            {ageDecimal !== null && !ageOutOfRange && ageMode === "exact" && (
              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500 text-right">
                {Math.floor(ageDecimal)} 歳 {Math.floor((ageDecimal - Math.floor(ageDecimal)) * 12)} か月（{ageDecimal.toFixed(2)} 歳）
              </p>
            )}

            {/* SPL input 1 */}
            <div className="mt-4">
              {extraMeasurements.length > 0 && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-block w-3 h-3 rounded-full flex-shrink-0 bg-blue-500" />
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">測定値 1</span>
                </div>
              )}
              <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">
                伸展陰茎長 — SPL (cm)
              </label>
              <input
                type="number"
                value={splInput}
                onChange={(e) => setSplInput(e.target.value)}
                placeholder="3.5"
                step={0.1}
                min={0}
                max={10}
                className={inputCls}
              />
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                恥骨結合から亀頭先端まで（最大伸展位）
              </p>
            </div>

            {/* Extra measurements */}
            {extraMeasurements.map((em, idx) => {
              const isNew = focusNewId.current === em.id;
              return (
                <div key={em.id} className="flex flex-col gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: EXTRA_COLORS[idx % EXTRA_COLORS.length] }}
                      />
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">測定値 {idx + 2}</span>
                    </div>
                    <button onClick={() => removeExtra(em.id)} className="text-xs text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors">
                      削除
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {(["manual", "date"] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => updateExtra(em.id, "ageInputMode", mode)}
                        className={`text-xs px-2 py-0.5 rounded transition-colors ${
                          em.ageInputMode === mode
                            ? "bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 font-medium"
                            : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        }`}
                      >
                        {mode === "manual" ? "年齢" : "測定日"}
                      </button>
                    ))}
                  </div>
                  {em.ageInputMode === "manual" ? (
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex gap-2">
                        <div className="flex-1 min-w-0">
                          <select value={em.ageYear} onChange={(e) => updateExtra(em.id, "ageYear", Number(e.target.value))} className={inputSmCls}>
                            {Array.from({ length: 8 }, (_, y) => y).map((y) => <option key={y} value={y}>{y} 歳</option>)}
                          </select>
                        </div>
                        <div className="flex-1 min-w-0">
                          <select value={em.ageMonth} onChange={(e) => updateExtra(em.id, "ageMonth", Number(e.target.value))} className={inputSmCls}>
                            {Array.from({ length: 12 }, (_, m) => m).map((m) => <option key={m} value={m}>{m} か月</option>)}
                          </select>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 text-right">{em.ageYear} 歳 {em.ageMonth} か月</p>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">測定日</label>
                      <input
                        type="date"
                        value={em.measureDate}
                        onChange={(e) => updateExtra(em.id, "measureDate", e.target.value)}
                        className={inputSmCls}
                        ref={(el) => { if (isNew && el) { el.focus(); focusNewId.current = null; } }}
                      />
                      {!birthDate && <p className="text-xs text-amber-500 mt-1">上部で生年月日を入力してください</p>}
                      {birthDate && em.measureDate && (() => {
                        const age = extraAge(em, birthDate);
                        const y = Math.floor(age);
                        const m = Math.floor((age - y) * 12);
                        return <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 text-right">{y} 歳 {m} か月</p>;
                      })()}
                    </div>
                  )}
                  <div>
                    <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">SPL (cm)</label>
                    <input
                      type="number"
                      value={em.spl}
                      onChange={(e) => updateExtra(em.id, "spl", e.target.value)}
                      placeholder="3.5"
                      step={0.1}
                      min={0}
                      className={inputSmCls}
                    />
                  </div>
                </div>
              );
            })}

            <button
              onClick={addExtra}
              disabled={extraMeasurements.length >= 6}
              className="mt-4 w-full py-2 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              + 測定値を追加（経時変化）
            </button>
          </div>
        </div>

        {/* Right: chart + result */}
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 sm:p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">
              伸展陰茎長 標準曲線（Ishii 2014）
            </p>

            {/* Z-score display */}
            {displayResult.z !== null && (
              <div className={`mb-3 rounded-xl px-4 py-3 flex items-center justify-between ${
                displayResult.z <= -2.5
                  ? "bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800"
                  : "bg-slate-50 dark:bg-slate-900"
              }`}>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Zスコア
                    {extraMeasurements.length > 0 ? `（測定値 ${selectedPointLabel}）` : ""}
                  </p>
                  <p className={`text-2xl font-bold tabular-nums ${zColor(displayResult.z)}`}>
                    {displayResult.z >= 0 ? "+" : ""}{displayResult.z.toFixed(2)}
                  </p>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {zInterpret(displayResult.z)}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-400 dark:text-slate-500 font-mono">
                  {displayResult.M !== null && <p>Median = {displayResult.M.toFixed(2)} cm</p>}
                  {displayResult.L !== null && displayResult.S !== null && (
                    <>
                      <p>L = {displayResult.L.toFixed(3)}</p>
                      <p>S = {displayResult.S.toFixed(3)}</p>
                    </>
                  )}
                </div>
              </div>
            )}

            <SplChart
              ageYears={ageDecimal ?? null}
              measuredValue={mainResult.spl ?? null}
              zScore={mainResult.z}
              additionalPoints={extraPoints}
              onPointClick={setSelectedPointLabel}
              selectedLabel={selectedPointLabel}
            />

            {/* Micropenis note */}
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-red-500 dark:text-red-400">ミクロペニス基準：</span>
                年齢相当の平均値より −2.5 SD 未満（形態異常・停留精巣・尿道下裂なし）
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                測定法：恥骨結合から亀頭先端まで、陰茎軸に沿って最大伸展位で測定
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
