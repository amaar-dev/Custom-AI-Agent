export function runDateTime(): string {
  const now = new Date();
  const iso = now.toISOString();
  const utc = now.toLocaleString("en-US", {
    timeZone: "UTC",
    dateStyle: "full",
    timeStyle: "long",
  });

  return (
    `[Date & Time]\n` +
    `ISO (UTC): ${iso}\n` +
    `Readable (UTC): ${utc}\n` +
    `Unix ms: ${now.getTime()}`
  );
}
