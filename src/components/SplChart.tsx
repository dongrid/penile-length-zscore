"use client";

import { useMemo } from "react";
import { getLMS, zToValue, AGE_MAX } from "@/lib/spl";

export interface ChartPoint {
  age: number;
  value: number | null;
  z: number | null;
  label: string;
  color: string;
}

interface Props {
  ageYears: number | null;
  measuredValue: number | null;
  zScore: number | null;
  additionalPoints?: ChartPoint[];
  onPointClick?: (label: string) => void;
  selectedLabel?: string | null;
}

const CHART = {
  vb: { w: 620, h: 380 },
  pad: { top: 24, right: 64, bottom: 48, left: 52 },
} as const;

const plotW = CHART.vb.w - CHART.pad.left - CHART.pad.right;
const plotH = CHART.vb.h - CHART.pad.top - CHART.pad.bottom;
const plotX0 = CHART.pad.left;
const plotY0 = CHART.pad.top;
const plotX1 = plotX0 + plotW;
const plotY1 = plotY0 + plotH;

const N_POINTS = 300;

const SD_LINES = [
  { z: 2.5,  label: "+2.5 SD", color: "#ef4444", dash: "6,3" },
  { z: 2.0,  label: "+2 SD",   color: "#f59e0b", dash: "4,2" },
  { z: 1.0,  label: "+1 SD",   color: "#94a3b8", dash: "3,2" },
  { z: 0,    label: "Median",  color: "#22c55e", dash: ""     },
  { z: -1.0, label: "−1 SD",   color: "#94a3b8", dash: "3,2" },
  { z: -2.0, label: "−2 SD",   color: "#f59e0b", dash: "4,2" },
  { z: -2.5, label: "−2.5 SD", color: "#ef4444", dash: "6,3" },
];

function toPath(pts: { x: number; y: number }[]): string {
  return pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

function toBandPath(
  top: { x: number; y: number }[],
  bot: { x: number; y: number }[]
): string {
  const fwd = toPath(top);
  const rev = [...bot].reverse().map((p) => `L${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  return `${fwd} ${rev} Z`;
}

export default function SplChart({
  ageYears,
  measuredValue,
  zScore,
  additionalPoints = [],
  onPointClick,
  selectedLabel,
}: Props) {
  const { curves, toX, toY, yTicks, xTicks } = useMemo(() => {
    const ages = Array.from({ length: N_POINTS + 1 }, (_, i) => (i / N_POINTS) * AGE_MAX);

    const curveData = ages.map((age) => {
      const { L, M, S } = getLMS(age);
      return {
        age,
        p25: zToValue(2.5, L, M, S),
        p20: zToValue(2.0, L, M, S),
        p10: zToValue(1.0, L, M, S),
        med: M,
        m10: zToValue(-1.0, L, M, S),
        m20: zToValue(-2.0, L, M, S),
        m25: zToValue(-2.5, L, M, S),
      };
    });

    const allVals = curveData.flatMap((c) => [c.m25, c.p25]);
    if (measuredValue !== null) allVals.push(measuredValue);
    for (const p of additionalPoints) {
      if (p.value !== null) allVals.push(p.value);
    }

    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const pad = (rawMax - rawMin) * 0.08;
    const yMin = rawMin - pad;
    const yMax = rawMax + pad;

    const toX = (age: number) => plotX0 + (age / AGE_MAX) * plotW;
    const toY = (val: number) => plotY1 - ((val - yMin) / (yMax - yMin)) * plotH;

    const step = (yMax - yMin) / 5;
    const yTicks = Array.from({ length: 6 }, (_, i) => yMin + step * i);
    const xTicks = [0, 1, 2, 3, 4, 5, 6, 7];

    return { curves: curveData, toX, toY, yTicks, xTicks };
  }, [measuredValue, additionalPoints]);

  const connectLine = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    if (ageYears !== null && measuredValue !== null && ageYears >= 0 && ageYears <= AGE_MAX) {
      pts.push({ x: toX(ageYears), y: toY(measuredValue) });
    }
    for (const p of additionalPoints) {
      if (p.value !== null && p.age >= 0 && p.age <= AGE_MAX) {
        pts.push({ x: toX(p.age), y: toY(p.value) });
      }
    }
    pts.sort((a, b) => a.x - b.x);
    return pts.length >= 2 ? toPath(pts) : null;
  }, [ageYears, measuredValue, additionalPoints, toX, toY]);

  const gridColor = "rgba(100,116,139,0.2)";
  const axisColor = "#94a3b8";
  const textColor = "#64748b";

  const keyOf = (c: (typeof curves)[0]) =>
    ({ 2.5: "p25", 2.0: "p20", 1.0: "p10", 0: "med", [-1.0]: "m10", [-2.0]: "m20", [-2.5]: "m25" }) as Record<number, keyof typeof c>;

  const patientX = ageYears !== null ? toX(ageYears) : null;
  const patientY = measuredValue !== null ? toY(measuredValue) : null;
  const hasMultiple = additionalPoints.length > 0;

  return (
    <svg
      viewBox={`0 0 ${CHART.vb.w} ${CHART.vb.h}`}
      className="w-full h-auto"
      aria-label="陰茎長標準曲線"
    >
      {/* Grid */}
      {yTicks.map((val, i) => (
        <line key={i} x1={plotX0} y1={toY(val)} x2={plotX1} y2={toY(val)} stroke={gridColor} strokeWidth={1} />
      ))}
      {xTicks.map((age) => (
        <line key={age} x1={toX(age)} y1={plotY0} x2={toX(age)} y2={plotY1} stroke={gridColor} strokeWidth={1} />
      ))}

      {/* ±1 SD band — green */}
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.p10) })),
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m10) }))
        )}
        fill="rgba(34,197,94,0.10)"
        stroke="none"
      />

      {/* ±1–2 SD bands — amber */}
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.p20) })),
          curves.map((c) => ({ x: toX(c.age), y: toY(c.p10) }))
        )}
        fill="rgba(245,158,11,0.12)"
        stroke="none"
      />
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m10) })),
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m20) }))
        )}
        fill="rgba(245,158,11,0.12)"
        stroke="none"
      />

      {/* Beyond ±2.5 SD — subtle red */}
      <path
        d={toBandPath(
          curves.map((c) => ({ x: toX(c.age), y: toY(c.m25) })),
          curves.map((c) => ({ x: toX(c.age), y: plotY1 }))
        )}
        fill="rgba(239,68,68,0.08)"
        stroke="none"
      />

      {/* Reference curves */}
      {SD_LINES.map(({ z, label, color, dash }) => {
        const key = ({ 2.5: "p25", 2: "p20", 1: "p10", 0: "med", [-1]: "m10", [-2]: "m20", [-2.5]: "m25" } as Record<number, keyof (typeof curves)[0]>)[z];
        const path = toPath(curves.map((c) => ({ x: toX(c.age), y: toY(c[key] as number) })));
        const last = curves[curves.length - 1];
        const ly = toY(last[key] as number);
        return (
          <g key={label}>
            <path d={path} fill="none" stroke={color} strokeWidth={z === 0 ? 2 : 1.5} strokeDasharray={dash || undefined} />
            <text x={plotX1 + 4} y={ly + 4} fontSize={9} fill={color} fontWeight={500}>
              {label}
            </text>
          </g>
        );
      })}

      {/* Connecting line */}
      {connectLine && (
        <path d={connectLine} fill="none" stroke="#3b82f6" strokeWidth={1.5} opacity={0.6} />
      )}

      {/* Additional points */}
      {additionalPoints.map((pt) => {
        if (pt.value === null || pt.age < 0 || pt.age > AGE_MAX) return null;
        const cx = toX(pt.age);
        const cy = toY(pt.value);
        const isSelected = selectedLabel === pt.label;
        return (
          <g key={pt.label} onClick={() => onPointClick?.(pt.label)} style={{ cursor: onPointClick ? "pointer" : undefined }}>
            <circle cx={cx} cy={cy} r={14} fill="transparent" />
            <circle cx={cx} cy={cy} r={isSelected ? 7 : 5} fill="#3b82f6" stroke="white" strokeWidth={isSelected ? 3 : 2} />
            <text x={cx + 8} y={cy - 6} fontSize={10} fontWeight={700} fill="#3b82f6">{pt.label}</text>
            {pt.z !== null && (
              <text x={cx + 8} y={cy + 6} fontSize={9} fill="#3b82f6">
                Z={pt.z >= 0 ? "+" : ""}{pt.z.toFixed(2)}
              </text>
            )}
          </g>
        );
      })}

      {/* Main patient point */}
      {patientX !== null && patientY !== null && (
        <g onClick={() => onPointClick?.("1")} style={{ cursor: onPointClick ? "pointer" : undefined }}>
          <circle cx={patientX} cy={patientY} r={14} fill="transparent" />
          <circle
            cx={patientX} cy={patientY}
            r={selectedLabel === "1" || selectedLabel == null ? 7 : 5}
            fill="#3b82f6" stroke="white"
            strokeWidth={selectedLabel === "1" || selectedLabel == null ? 3 : 2}
          />
          {hasMultiple && (
            <text x={patientX + 8} y={patientY - 6} fontSize={10} fontWeight={700} fill="#3b82f6">1</text>
          )}
          {zScore !== null && (
            <text
              x={hasMultiple ? patientX + 8 : patientX}
              y={hasMultiple ? patientY + 6 : patientY - 10}
              textAnchor={hasMultiple ? "start" : "middle"}
              fontSize={hasMultiple ? 9 : 11}
              fontWeight={700}
              fill="#3b82f6"
            >
              Z={zScore >= 0 ? "+" : ""}{zScore.toFixed(2)}
            </text>
          )}
        </g>
      )}

      {/* Axes */}
      <line x1={plotX0} y1={plotY0} x2={plotX0} y2={plotY1} stroke={axisColor} strokeWidth={1} />
      <line x1={plotX0} y1={plotY1} x2={plotX1} y2={plotY1} stroke={axisColor} strokeWidth={1} />

      {/* X ticks */}
      {xTicks.map((age) => (
        <g key={age}>
          <line x1={toX(age)} y1={plotY1} x2={toX(age)} y2={plotY1 + 4} stroke={axisColor} strokeWidth={1} />
          <text x={toX(age)} y={plotY1 + 16} textAnchor="middle" fontSize={11} fill={textColor}>{age}</text>
        </g>
      ))}
      <text x={plotX0 + plotW / 2} y={CHART.vb.h - 6} textAnchor="middle" fontSize={11} fill={textColor}>
        年齢（歳）
      </text>

      {/* Y ticks */}
      {yTicks.map((val, i) => (
        <g key={i}>
          <line x1={plotX0 - 4} y1={toY(val)} x2={plotX0} y2={toY(val)} stroke={axisColor} strokeWidth={1} />
          <text x={plotX0 - 8} y={toY(val) + 4} textAnchor="end" fontSize={10} fill={textColor}>
            {val.toFixed(1)}
          </text>
        </g>
      ))}
      <text
        x={16}
        y={plotY0 + plotH / 2}
        textAnchor="middle"
        fontSize={11}
        fill={textColor}
        transform={`rotate(-90, 16, ${plotY0 + plotH / 2})`}
      >
        SPL (cm)
      </text>
    </svg>
  );
}
