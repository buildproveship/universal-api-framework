import type { Settlement } from "./settlement.ts";
export interface PlatformRuntime {
  baseUrl: string;
  evidence: () => Promise<PlatformEvidence>;
  close: () => Promise<Settlement>;
}
export interface PlatformEvidence {
  project: string;
  baseUrl: string;
  image: string;
  wiremockImage: string;
  wiremockImageId: string;
  source: { revision: string; tree: string; lockSha256: string };
  mappings: { path: string; sha256: string }[];
  noDefaultRoute: boolean;
  matchedLoginRequests: number;
  unmatchedRequests: number;
}
