/** Map a color token from the API ("series-3", "neutral") to a CSS value. */
export function colorVar(token: string | null | undefined): string {
  if (!token || token === "neutral") return "var(--muted-foreground)";
  return `var(--${token})`;
}
