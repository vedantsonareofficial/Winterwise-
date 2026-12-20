import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { HourlyPoint } from '../types/weather'
import './HourlyTemperatureChart.css'

interface HourlyTemperatureChartProps {
  data: HourlyPoint[]
}

interface CustomDotProps {
  cx?: number
  cy?: number
  payload?: HourlyPoint
}

function FeelsLikeDot({ cx, cy, payload }: CustomDotProps) {
  if (cx === undefined || cy === undefined) return null
  const isWarmest = Boolean(payload?.isWarmest)
  return (
    <g>
      {isWarmest && (
        <circle cx={cx} cy={cy} r={8} fill="rgba(142, 197, 255, 0.24)" />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={isWarmest ? 4.2 : 3.2}
        fill={isWarmest ? '#FFFFFF' : '#8EC5FF'}
        stroke="#8EC5FF"
        strokeWidth={1.5}
      />
    </g>
  )
}

/**
 * Dual-line hourly temperature graph (Feels like vs. Air temperature)
 * matching the Stitch Forecast screen, including the warmest-hour highlight band.
 */
export function HourlyTemperatureChart({ data }: HourlyTemperatureChartProps) {
  const warmestIndex = data.findIndex((point) => point.isWarmest)
  const warmestPoint = warmestIndex >= 0 ? data[warmestIndex] : undefined

  const allValues = data.flatMap((d) => [d.airTemp, d.feelsLike])
  const minVal = allValues.length > 0 ? Math.min(...allValues) : -16
  const maxVal = allValues.length > 0 ? Math.max(...allValues) : -4

  // Snap Y-axis bounds to multiples of 4°C when near the sample range, keeping generous padding
  const domainMin = Math.floor((minVal - 1) / 4) * 4
  const domainMax = Math.ceil((maxVal + 1) / 4) * 4

  return (
    <div className="ww-chart-wrap" aria-label="Hourly temperature chart">
      <ResponsiveContainer width="100%" height={190}>
        <LineChart data={data} margin={{ top: 10, right: 12, left: -24, bottom: 2 }}>
          <CartesianGrid
            vertical={false}
            stroke="rgba(255, 255, 255, 0.06)"
            strokeDasharray="3 3"
          />

          {warmestPoint && (
            <ReferenceArea
              x1={warmestIndex > 0 ? data[warmestIndex - 1].timeLabel : warmestPoint.timeLabel}
              x2={
                warmestIndex < data.length - 1
                  ? data[warmestIndex + 1].timeLabel
                  : warmestPoint.timeLabel
              }
              fill="rgba(142, 197, 255, 0.10)"
              strokeOpacity={0}
              ifOverflow="extendDomain"
            />
          )}

          <XAxis
            dataKey="timeLabel"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#7D8A9D', fontSize: 11 }}
            dy={6}
          />
          <YAxis
            domain={[domainMin, domainMax]}
            tickCount={4}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6F7D91', fontSize: 11 }}
            tickFormatter={(v: number) => `${v}°`}
          />

          <Tooltip
            cursor={{ stroke: 'rgba(142, 197, 255, 0.25)', strokeWidth: 1 }}
            contentStyle={{
              backgroundColor: '#111824',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '10px',
              fontSize: '12px',
              color: '#F3F6FB',
            }}
            formatter={(value: number, name: string) => [
              `${value}°C`,
              name === 'feelsLike' ? 'Feels like' : 'Air temperature',
            ]}
          />

          <Line
            type="monotone"
            dataKey="airTemp"
            stroke="#78869B"
            strokeWidth={1.75}
            strokeDasharray="4 4"
            dot={false}
            activeDot={{ r: 4, fill: '#98A6BA' }}
          />

          <Line
            type="monotone"
            dataKey="feelsLike"
            stroke="#8EC5FF"
            strokeWidth={2.25}
            dot={<FeelsLikeDot />}
            activeDot={{ r: 5, fill: '#FFFFFF', stroke: '#8EC5FF', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
