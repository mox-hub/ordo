const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function currencyFormatter(currency: string, maximumFractionDigits: number) {
  const key = `${currency}:${maximumFractionDigits}`;
  let formatter = currencyFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits,
    });
    currencyFormatters.set(key, formatter);
  }
  return formatter;
}

/** 紧凑数字：12800 → "12.8K"；非有限数返回占位符 */
export function formatCompact(value: number, fallback = "—"): string {
  if (!Number.isFinite(value)) return fallback;
  return compactFormatter.format(value);
}

/**
 * 货币金额：小额保留 4 位小数（AI 单次调用常见 $0.0042），其余 2 位。
 * currency 传入非法 ISO 码时回退为数字格式化，不抛异常。
 */
export function formatCurrency(
  value: number,
  currency = "USD",
  fallback = "—",
): string {
  if (!Number.isFinite(value)) return fallback;
  try {
    return currencyFormatter(
      currency,
      Math.abs(value) > 0 && Math.abs(value) < 1 ? 4 : 2,
    ).format(value);
  } catch {
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 4,
    }).format(value);
  }
}

/** 0..1 比例 → 百分比文本（默认整数百分比） */
export function formatPercent(
  ratio: number,
  options: Intl.NumberFormatOptions = {},
): string {
  const safe = Number.isFinite(ratio) ? ratio : 0;
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 0,
    ...options,
  }).format(safe);
}

/** 字节数 → "1.2 KB"（1024 进制） */
export function formatBytes(bytes: number, fallback = "—"): string {
  if (!Number.isFinite(bytes) || bytes < 0) return fallback;
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}
