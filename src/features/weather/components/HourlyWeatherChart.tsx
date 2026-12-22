import type { WeatherHourlyPoint } from "../types";

const WIDTH = 720;
const HEIGHT = 220;
const PAD_X = 26;
const PAD_TOP = 26;
const PAD_BOTTOM = 42;

export function HourlyWeatherChart({
  points,
  locale,
}: {
  points: WeatherHourlyPoint[];
  locale: string;
}) {
  const visible = points.slice(0, 24);
  const temperatures = visible
    .map((point) => point.temperatureC)
    .filter((value): value is number => value != null);

  if (visible.length < 2 || temperatures.length < 2) {
    return <div className="h-48 rounded-2xl bg-surface-muted/40" />;
  }

  const min = Math.floor(Math.min(...temperatures) - 2);
  const max = Math.ceil(Math.max(...temperatures) + 2);
  const range = Math.max(max - min, 1);
  const chartHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const stepX = (WIDTH - PAD_X * 2) / (visible.length - 1);

  const coords = visible.map((point, index) => {
    const temperature = point.temperatureC ?? min;
    return {
      x: PAD_X + index * stepX,
      y: PAD_TOP + ((max - temperature) / range) * chartHeight,
      point,
    };
  });
  const linePath = coords
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ");
  const areaPath = `${linePath} L ${coords.at(-1)!.x} ${
    HEIGHT - PAD_BOTTOM
  } L ${coords[0]!.x} ${HEIGHT - PAD_BOTTOM} Z`;

  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-indigo-500/10 to-transparent">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="24-hour temperature and precipitation chart"
        className="h-auto w-full min-w-[580px]"
      >
        <defs>
          <linearGradient id="temperatureArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b9cff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8b9cff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="temperatureLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#7c8cff" />
            <stop offset="100%" stopColor="#b68cff" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((ratio) => (
          <line
            key={ratio}
            x1={PAD_X}
            x2={WIDTH - PAD_X}
            y1={PAD_TOP + ratio * chartHeight}
            y2={PAD_TOP + ratio * chartHeight}
            stroke="currentColor"
            className="text-border"
            strokeDasharray="3 6"
          />
        ))}

        {coords.map(({ x, point }, index) => {
          if (index % 4 !== 0) return null;
          return (
            <text
              key={point.time}
              x={x}
              y={HEIGHT - 14}
              textAnchor="middle"
              fill="currentColor"
              className="text-[11px] text-foreground/45"
            >
              {formatHour(point.time, locale)}
            </text>
          );
        })}

        {coords.map(({ x, point }) => {
          const rain = point.precipitationProbabilityPct;
          if (rain == null || rain <= 0) return null;
          const height = Math.min((rain / 100) * 34, 34);
          return (
            <rect
              key={`rain-${point.time}`}
              x={x - 4}
              y={HEIGHT - PAD_BOTTOM - height}
              width={8}
              height={height}
              rx={4}
              fill="#60a5fa"
              opacity={0.3}
            />
          );
        })}

        <path d={areaPath} fill="url(#temperatureArea)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#temperatureLine)"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords
          .filter((_, index) => index % 4 === 0)
          .map(({ x, y, point }) => (
            <g key={`temp-${point.time}`}>
              <circle cx={x} cy={y} r={5} fill="#a5b0ff" />
              <text
                x={x}
                y={y - 12}
                textAnchor="middle"
                fill="currentColor"
                className="text-[12px] font-semibold text-foreground"
              >
                {point.temperatureC != null
                  ? `${Math.round(point.temperatureC)}°`
                  : "—"}
              </text>
            </g>
          ))}
      </svg>
    </div>
  );
}

function formatHour(isoLocal: string, locale: string): string {
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (match) return `${match[1]}:${match[2]}`;
  const date = new Date(isoLocal);
  return Number.isNaN(date.getTime())
    ? isoLocal
    : date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}
