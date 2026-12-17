// From Paala Alert (written the same day)
const dateIST = (plusDays = 0) =>
  new Date(Date.now() + 5.5 * 3600e3 + plusDays * 864e5).toISOString().slice(0, 10);

// Lowest temperature tonight: 6 PM today to 8 AM tomorrow (IST)
export async function getForecast(lat, lon) {
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&hourly=temperature_2m&timezone=Asia%2FKolkata&forecast_days=2', { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const h = (await res.json()).hourly;
  const from = `${dateIST()}T18:00`, to = `${dateIST(1)}T08:00`;
  const temps = h.temperature_2m.filter((t, i) => t != null && h.time[i] >= from && h.time[i] <= to);
  if (!temps.length) throw new Error('No forecast hours for tonight');
  return { minTemp: Math.min(...temps) };
}
