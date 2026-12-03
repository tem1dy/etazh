import { useReducedMotion } from "motion/react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  Legend,
} from "recharts";
import type { RecordData } from "../services/api";
export function ActivityChart({ data }: { data: RecordData[] }) {
  const reduce = useReducedMotion();
  return (
    <div
      className="chart"
      role="img"
      aria-label="Зарегистрированные посещения по часам"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          barGap={2}
          margin={{ top: 8, right: 5, bottom: 0, left: -25 }}
        >
          <CartesianGrid vertical={false} stroke="#e9ebe5" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "#62695f" }}
            interval={3}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fontSize: 12, fill: "#62695f" }}
          />
          <Tooltip
            cursor={{ fill: "#f2f2ed" }}
            contentStyle={{
              border: "1px solid #e1e2db",
              borderRadius: 8,
              fontSize: 14,
            }}
          />
          <Bar
            isAnimationActive={!reduce}
            animationDuration={400}
            dataKey="kitchen"
            name="Кухня"
            fill="#b49b66"
            radius={[3, 3, 0, 0]}
          />
          {data.some((r) => r.restroom > 0) && (
            <Bar
              dataKey="restroom"
              name="Туалеты"
              fill="#666f60"
              radius={[2, 2, 0, 0]}
              isAnimationActive={!reduce}
              animationDuration={400}
            />
          )}
          <Bar
            isAnimationActive={!reduce}
            animationDuration={400}
            dataKey="shower"
            name="Душевая"
            fill="#607867"
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function SimpleChart({
  data,
  dataKey = "value",
  name = "Посещения",
  line = false,
}: {
  data: RecordData[];
  dataKey?: string;
  name?: string;
  line?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="chart" role="img" aria-label={name}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {line ? (
          <LineChart data={data} margin={{ left: -25, right: 15, top: 10 }}>
            <CartesianGrid vertical={false} stroke="#e9ebe5" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12 }}
              tickFormatter={(v) => String(v).slice(5)}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tick={{ fontSize: 12 }}
            />
            <Tooltip />
            <Line
              isAnimationActive={!reduce}
              animationDuration={400}
              type="monotone"
              dataKey={dataKey}
              name={name}
              stroke="#617b66"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ left: -25, right: 15, top: 10 }}>
            <CartesianGrid vertical={false} stroke="#e9ebe5" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tick={{ fontSize: 12 }}
            />
            <Tooltip />
            <Bar
              isAnimationActive={!reduce}
              animationDuration={400}
              dataKey={dataKey}
              name={name}
              fill="#697e6b"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function FloorComparison({ data }: { data: RecordData[] }) {
  const reduce = useReducedMotion();
  return (
    <div
      className="chart"
      role="img"
      aria-label="Посещения по этажам и типам зон"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ left: -25, right: 15, top: 10 }}>
          <CartesianGrid vertical={false} stroke="#e9ebe5" />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: "#62695f" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            tick={{ fontSize: 12, fill: "#62695f" }}
          />
          <Tooltip />
          <Bar
            dataKey="kitchen"
            name="Кухни"
            fill="#b49b66"
            radius={[2, 2, 0, 0]}
            isAnimationActive={!reduce}
            animationDuration={400}
          />
          <Bar
            dataKey="shower"
            name="Душевые"
            fill="#607867"
            radius={[2, 2, 0, 0]}
            isAnimationActive={!reduce}
            animationDuration={400}
          />
          {data.some((d) => d.restroom > 0) && (
            <Bar
              dataKey="restroom"
              name="Туалеты"
              fill="#666f60"
              isAnimationActive={!reduce}
              animationDuration={400}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
