import { loadStorage, clearHost, clearDomain, clearAll } from "../shared/storage";
import type { DomainGroup, HostStats, StorageData } from "../shared/types";

function formatMs(ms: number): string {
  return `${ms}ms`;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString();
}

function renderHostRow(host: HostStats): string {
  const statusClass = host.latestStatus === "measured"
    ? "measured"
    : host.latestStatus === "cached"
      ? "cached"
      : "unavailable";

  return `
    <tr class="host-row">
      <td class="hostname">${host.hostname}</td>
      <td class="visits">${host.visits}</td>
      <td class="avg">${formatMs(host.avgMs)}</td>
      <td class="min">${formatMs(host.minMs)}</td>
      <td class="max">${formatMs(host.maxMs)}</td>
      <td class="latest"><span class="status ${statusClass}">${formatMs(host.latestMs)}</span></td>
      <td class="updated">${formatDate(host.lastUpdated)}</td>
      <td class="actions">
        <button class="btn btn-small btn-clear-host" data-hostname="${host.hostname}">Clear</button>
      </td>
    </tr>
  `;
}

function renderDomainGroup(group: DomainGroup): string {
  const hosts = Object.values(group.hosts).sort((a, b) => b.lastUpdated - a.lastUpdated);
  if (hosts.length === 0) return "";

  return `
    <div class="domain-group" data-domain="${group.domain}">
      <div class="domain-header">
        <h2>${group.domain}</h2>
        <button class="btn btn-small btn-clear-domain" data-domain="${group.domain}">Clear Domain</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Hostname</th>
            <th>Visits</th>
            <th>Avg</th>
            <th>Min</th>
            <th>Max</th>
            <th>Latest</th>
            <th>Last Updated</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${hosts.map(renderHostRow).join("")}
        </tbody>
      </table>
    </div>
  `;
}

async function render(filter: string = ""): Promise<void> {
  const data = await loadStorage();
  const historyEl = document.getElementById("history")!;
  const emptyEl = document.getElementById("empty-state")!;

  const domains = Object.values(data.domains).filter((group) => {
    if (!filter) return true;
    const lowerFilter = filter.toLowerCase();
    if (group.domain.toLowerCase().includes(lowerFilter)) return true;
    return Object.keys(group.hosts).some((h) => h.toLowerCase().includes(lowerFilter));
  });

  if (domains.length === 0) {
    historyEl.innerHTML = "";
    emptyEl.style.display = "block";
    return;
  }

  emptyEl.style.display = "none";
  domains.sort((a, b) => {
    const aLatest = Math.max(...Object.values(a.hosts).map((h) => h.lastUpdated));
    const bLatest = Math.max(...Object.values(b.hosts).map((h) => h.lastUpdated));
    return bLatest - aLatest;
  });

  historyEl.innerHTML = domains.map(renderDomainGroup).join("");
}

function attachEventListeners(): void {
  document.getElementById("search")?.addEventListener("input", (e) => {
    const value = (e.target as HTMLInputElement).value;
    render(value);
  });

  document.getElementById("clear-all")?.addEventListener("click", async () => {
    if (confirm("Clear all DNS history?")) {
      await clearAll();
      render();
    }
  });

  document.getElementById("history")?.addEventListener("click", async (e) => {
    const target = e.target as HTMLElement;

    if (target.classList.contains("btn-clear-host")) {
      const hostname = target.dataset.hostname!;
      if (confirm(`Clear history for ${hostname}?`)) {
        await clearHost(hostname);
        render((document.getElementById("search") as HTMLInputElement).value);
      }
    }

    if (target.classList.contains("btn-clear-domain")) {
      const domain = target.dataset.domain!;
      if (confirm(`Clear all history for ${domain}?`)) {
        await clearDomain(domain);
        render((document.getElementById("search") as HTMLInputElement).value);
      }
    }
  });
}

attachEventListeners();
render();
