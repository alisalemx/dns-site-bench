export type DnsStatus = "measured" | "cached" | "unavailable";

export interface DnsEntry {
  hostname: string;
  dnsMs: number;
  status: DnsStatus;
}

export interface PageMeasurement {
  url: string;
  hostname: string;
  mainDns: DnsEntry;
  resources: DnsEntry[];
  timestamp: number;
}

export interface HostStats {
  hostname: string;
  visits: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
  latestMs: number;
  latestStatus: DnsStatus;
  lastUpdated: number;
}

export interface DomainGroup {
  domain: string;
  hosts: Record<string, HostStats>;
}

export interface ConnectedDomain {
  domain: string;
  hosts: Record<string, HostStats>;
}

export interface VisitedSite {
  domain: string;
  mainHosts: Record<string, HostStats>;
  connectedDomains: Record<string, ConnectedDomain>;
}

export interface StorageData {
  domains: Record<string, DomainGroup>;
  sites: Record<string, VisitedSite>;
}

export const STORAGE_KEY = "dnsBenchData";
