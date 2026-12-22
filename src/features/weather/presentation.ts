export function weatherEmoji(code: number | null): string {
  if (code == null) return "🌡️";
  if (code === 0) return "☀️";
  if (code === 1) return "🌤️";
  if (code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 57) return "🌦️";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "🌧️";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "🌨️";
  if (code >= 95) return "⛈️";
  return "🌡️";
}

export function weatherConditionKey(
  code: number | null,
):
  | "condition.clear"
  | "condition.mainlyClear"
  | "condition.partlyCloudy"
  | "condition.overcast"
  | "condition.fog"
  | "condition.drizzle"
  | "condition.rain"
  | "condition.snow"
  | "condition.storm"
  | "unknownCondition" {
  if (code == null) return "unknownCondition";
  if (code === 0) return "condition.clear";
  if (code === 1) return "condition.mainlyClear";
  if (code === 2) return "condition.partlyCloudy";
  if (code === 3) return "condition.overcast";
  if (code === 45 || code === 48) return "condition.fog";
  if (code >= 51 && code <= 57) return "condition.drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return "condition.rain";
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return "condition.snow";
  }
  if (code >= 95) return "condition.storm";
  return "unknownCondition";
}

export function airQualityTone(index: number | null): {
  dot: string;
  surface: string;
} {
  if (index == null) {
    return { dot: "bg-foreground/30", surface: "from-surface-muted/80" };
  }
  if (index <= 1) {
    return { dot: "bg-emerald-400", surface: "from-emerald-500/15" };
  }
  if (index <= 3) {
    return { dot: "bg-amber-400", surface: "from-amber-500/15" };
  }
  return { dot: "bg-rose-400", surface: "from-rose-500/15" };
}
