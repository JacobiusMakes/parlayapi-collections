// Published history limits in hours on 15 December 2026, https://parlay-api.com/pricing.
// This estimate applies only to /v1/historical/sports/{sport_key}/odds with
// date=YYYY-MM-DD, one market (h2h) and one region (us). No props or CSV.
const tiers = [
  ['Free', 48], ['Starter', 168], ['Pro', 720],
  ['Business', 2160], ['Enterprise', 8760], ['Scale', 87600],
];
const hour = 3600000;
const day = 24 * hour;

function midnight(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const ms = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === date ? ms : NaN;
}

export function budget(result, now) {
  if (result?.status !== 'within_range_unverified' || !Number.isSafeInteger(result.rows) ||
      result.rows <= 0 || !Number.isSafeInteger(now)) return null;
  const start = midnight(result.date);
  const last = midnight(result.last);
  if (!(midnight(result.first) <= start && start <= last && start <= now)) return null;
  const end = Math.min(last, Math.floor(now / day) * day);
  const requests = (end - start) / day + 1;
  const tier = tiers.find(([, hours]) => now - start <= hours * hour);
  const estimate = {
    through: new Date(end).toISOString().slice(0,10), requests, credits: requests * 10,
    name: tier?.[0] ?? null, hours: tier?.[1] ?? null, link: null,
  };
  // An exact limit can pass at check time and expire before a request is made.
  if (!tier || start + tier[1] * hour - now < 60 * 60 * 1000) {
    return {...estimate, nearLimit: Boolean(tier)};
  }
  if (tier[0] !== 'Free') {
    const [lower, limit] = tiers[tiers.indexOf(tier) - 1];
    const oldest = Math.ceil((now - limit * hour) / day) * day;
    if (oldest <= end && oldest + limit * hour - now >= hour) {
      estimate.shorter = {name: lower, from: new Date(oldest).toISOString().slice(0,10)};
    }
    const plan = tier[0].toLowerCase();
    const tags = new URLSearchParams({
      tier: plan, billing_interval: 'month', utm_source: 'github_pages',
      utm_medium: 'api_reference', utm_campaign: 'archive_plan_fit',
      utm_content: 'monthly_' + plan,
    });
    estimate.link = 'https://parlay-api.com/signup?' + tags;
  }
  return estimate;
}
