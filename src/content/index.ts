import type { DnsEntry, DnsStatus, PageMeasurement } from "../shared/types";

function classifyDns(start: number, end: number): { dnsMs: number; status: DnsStatus } {
  if (start === 0 && end === 0) {
    return { dnsMs: 0, status: "unavailable" };
  }
  const duration = end - start;
  if (duration === 0) {
    return { dnsMs: 0, status: "cached" };
  }
  return { dnsMs: Math.round(duration * 100) / 100, status: "measured" };
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function collectMeasurement(): PageMeasurement | null {
  const navEntries = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (navEntries.length === 0) return null;

  const nav = navEntries[0];
  const navDns = classifyDns(nav.domainLookupStart, nav.domainLookupEnd);

  const mainDns: DnsEntry = {
    hostname: getHostname(nav.name),
    dnsMs: navDns.dnsMs,
    status: navDns.status,
  };

  const resourceEntries = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const seen = new Set<string>();
  const resources: DnsEntry[] = [];

  for (const entry of resourceEntries) {
    const hostname = getHostname(entry.name);
    if (seen.has(hostname)) continue;
    seen.add(hostname);

    const resDns = classifyDns(entry.domainLookupStart, entry.domainLookupEnd);
    resources.push({
      hostname,
      dnsMs: resDns.dnsMs,
      status: resDns.status,
    });
  }

  return {
    url: location.href,
    hostname: mainDns.hostname,
    mainDns,
    resources,
    timestamp: Date.now(),
  };
}

function sendToBackground(measurement: PageMeasurement): void {
  chrome.runtime.sendMessage({ type: "dns-measurement", data: measurement });
}

function init(): void {
  const measurement = collectMeasurement();
  if (measurement) {
    sendToBackground(measurement);
  }
}

if (document.readyState === "complete") {
  init();
} else {
  window.addEventListener("load", () => {
    setTimeout(init, 500);
  });
}
