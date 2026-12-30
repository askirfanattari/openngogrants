// Data validation and pure search functions; independent of the browser.
export const ALL_INDIA = "India-wide";

export function safeHttpsUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function validateRecords(records) {
  if (!Array.isArray(records)) throw new Error("Dataset must be an array");
  const seen = new Set();
  for (const r of records) {
    if (!r || typeof r !== "object") throw new Error("Invalid record");
    for (const key of ["id","title","sector","fundingType","description","eligibilityNotes"]) {
      if (typeof r[key] !== "string" || !r[key].trim()) throw new Error("Missing field: " + key);
    }
    if (seen.has(r.id)) throw new Error("Duplicate record ID: " + r.id);
    seen.add(r.id);
    for (const key of ["regions","organisationTypes"]) {
      if (!Array.isArray(r[key]) || !r[key].length || r[key].some(x => typeof x !== "string" || !x.trim())) {
        throw new Error("Invalid tags: " + key);
      }
    }
    // This release intentionally accepts examples only.
    if (r.status !== "illustrative" || r.deadline !== null || r.amountInr !== null || r.applicationUrl !== null) {
      throw new Error("This release supports illustrative records only");
    }
    if (r.officialSourceUrl === null) {
      if (r.officialSourceName !== null) throw new Error("Source name without URL");
    } else if (!safeHttpsUrl(r.officialSourceUrl) || typeof r.officialSourceName !== "string" || !r.officialSourceName.trim()) {
      throw new Error("Invalid official source");
    }
  }
  return records;
}

export function filterRecords(records, filters = {}, saved = new Set()) {
  const words = (filters.search || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return records.filter(r => {
    const haystack = [r.title,r.description,r.sector,r.fundingType,r.eligibilityNotes,r.officialSourceName,
      ...r.regions,...r.organisationTypes].join(" ").toLowerCase();
    return words.every(w => haystack.includes(w))
      && (!filters.sector || r.sector === filters.sector)
      && (!filters.type || r.fundingType === filters.type)
      && (!filters.region || r.regions.includes(filters.region) || r.regions.includes(ALL_INDIA))
      && (!filters.org || r.organisationTypes.includes(filters.org))
      && (!filters.savedOnly || saved.has(r.id));
  }).sort((a,b) => {
    if (filters.sort === "sector") return a.sector.localeCompare(b.sector) || a.title.localeCompare(b.title);
    return a.title.localeCompare(b.title);
  });
}

export function options(records, field) {
  return [...new Set(records.flatMap(r => r[field]))].sort((a,b) => a.localeCompare(b));
}
