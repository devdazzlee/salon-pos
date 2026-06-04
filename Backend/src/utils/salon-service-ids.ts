/** Normalize service_id + service_ids from API body or query into ordered unique ids. */
export function normalizeServiceIds(input: {
  service_id?: string;
  service_ids?: string[] | string;
}): string[] {
  let ids: string[] = [];
  const raw = input.service_ids;
  if (Array.isArray(raw)) {
    ids = raw.map((id) => String(id).trim()).filter(Boolean);
  } else if (typeof raw === 'string' && raw.trim()) {
    ids = raw.split(',').map((id) => id.trim()).filter(Boolean);
  } else if (input.service_id?.trim()) {
    ids = [input.service_id.trim()];
  }
  const seen = new Set<string>();
  return ids.filter((id) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
