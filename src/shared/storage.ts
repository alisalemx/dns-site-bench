import {
  type DnsEntry,
  type DomainGroup,
  type HostStats,
  type PageMeasurement,
  type StorageData,
  STORAGE_KEY,
} from "./types";

function extractDomain(hostname: string): string {
  const parts = hostname.split(".");
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join(".");
}

export async function loadStorage(): Promise<StorageData> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const data = result[STORAGE_KEY];
  if (!data) return { domains: {}, sites: {} };
  return {
    domains: data.domains ?? {},
    sites: data.sites ?? {},
  };
}

export async function saveStorage(data: StorageData): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: data });
}

export async function recordMeasurement(measurement: PageMeasurement): Promise<void> {
  const data = await loadStorage();
  const domain = extractDomain(measurement.hostname);
  const visitedDomain = domain;

  if (!data.domains[domain]) {
    data.domains[domain] = { domain, hosts: {} };
  }

  const group = data.domains[domain];
  updateHostStats(group, measurement.hostname, measurement.mainDns);

  if (!data.sites[visitedDomain]) {
    data.sites[visitedDomain] = { domain: visitedDomain, mainHosts: {}, connectedDomains: {} };
  }
  const site = data.sites[visitedDomain];
  updateHostStats({ domain: visitedDomain, hosts: site.mainHosts }, measurement.hostname, measurement.mainDns);

  for (const resource of measurement.resources) {
    const resDomain = extractDomain(resource.hostname);
    if (!data.domains[resDomain]) {
      data.domains[resDomain] = { domain: resDomain, hosts: {} };
    }
    updateHostStats(data.domains[resDomain], resource.hostname, resource);

    if (!site.connectedDomains[resDomain]) {
      site.connectedDomains[resDomain] = { domain: resDomain, hosts: {} };
    }
    updateHostStats({ domain: resDomain, hosts: site.connectedDomains[resDomain].hosts }, resource.hostname, resource);
  }

  await saveStorage(data);
}

function updateHostStats(
  group: DomainGroup,
  hostname: string,
  entry: DnsEntry
): void {
  const existing = group.hosts[hostname];

  if (!existing) {
    group.hosts[hostname] = {
      hostname,
      visits: 1,
      avgMs: entry.dnsMs,
      minMs: entry.dnsMs,
      maxMs: entry.dnsMs,
      latestMs: entry.dnsMs,
      latestStatus: entry.status,
      lastUpdated: Date.now(),
    };
    return;
  }

  if (entry.status === "unavailable") {
    existing.visits += 1;
    existing.latestStatus = entry.status;
    existing.lastUpdated = Date.now();
    return;
  }

  existing.visits += 1;
  existing.avgMs = Math.round(
    (existing.avgMs * (existing.visits - 1) + entry.dnsMs) / existing.visits
  );
  existing.minMs = Math.min(existing.minMs, entry.dnsMs);
  existing.maxMs = Math.max(existing.maxMs, entry.dnsMs);
  existing.latestMs = entry.dnsMs;
  existing.latestStatus = entry.status;
  existing.lastUpdated = Date.now();
}

export async function clearHost(hostname: string): Promise<void> {
  const data = await loadStorage();
  const domain = extractDomain(hostname);
  const group = data.domains[domain];
  if (group) {
    delete group.hosts[hostname];
    if (Object.keys(group.hosts).length === 0) {
      delete data.domains[domain];
    }
  }
  for (const site of Object.values(data.sites)) {
    delete site.mainHosts[hostname];
    for (const conn of Object.values(site.connectedDomains)) {
      delete conn.hosts[hostname];
      if (Object.keys(conn.hosts).length === 0) {
        delete site.connectedDomains[conn.domain];
      }
    }
    if (Object.keys(site.mainHosts).length === 0 && Object.keys(site.connectedDomains).length === 0) {
      delete data.sites[site.domain];
    }
  }
  await saveStorage(data);
}

export async function clearDomain(domain: string): Promise<void> {
  const data = await loadStorage();
  delete data.domains[domain];
  for (const site of Object.values(data.sites)) {
    delete site.connectedDomains[domain];
  }
  await saveStorage(data);
}

export async function clearAll(): Promise<void> {
  await saveStorage({ domains: {}, sites: {} });
}

export async function clearSite(domain: string): Promise<void> {
  const data = await loadStorage();
  delete data.sites[domain];
  await saveStorage(data);
}
