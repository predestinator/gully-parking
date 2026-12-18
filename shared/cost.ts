// Usage for a 30-home lane, and the AWS Free Tier allowance for each service.
// Prices are the published free tier amounts as of the AWS pricing pages checked in Dec 2026.
export type CostLine = {
  service: string;
  usedFor: string;
  monthlyUsage: number;
  unit: string;
  freeAllowance: number;
  freeTerm: string;
  usdPerUnitAfter: number;
};

export const LANE_HOMES = 30;

export const COST_LINES: CostLine[] = [
  { service: 'Amazon Cognito', usedFor: 'Neighbour sign-in', monthlyUsage: 60, unit: 'monthly active users', freeAllowance: 10000, freeTerm: 'always free', usdPerUnitAfter: 0.015 },
  { service: 'AWS AppSync', usedFor: 'Data reads, writes and live updates', monthlyUsage: 90000, unit: 'requests', freeAllowance: 250000, freeTerm: 'per month, first 12 months', usdPerUnitAfter: 0.000004 },
  { service: 'Amazon DynamoDB', usedFor: 'Agreements, notices, incident log', monthlyUsage: 0.05, unit: 'GB stored', freeAllowance: 25, freeTerm: 'GB, always free', usdPerUnitAfter: 0.25 },
  { service: 'AWS Lambda', usedFor: 'Blocked-gate notice checks', monthlyUsage: 1500, unit: 'requests', freeAllowance: 1000000, freeTerm: 'per month, always free', usdPerUnitAfter: 0.0000002 },
  { service: 'Amplify Hosting', usedFor: 'Serving the web app', monthlyUsage: 1.5, unit: 'GB served', freeAllowance: 15, freeTerm: 'GB per month, first 12 months', usdPerUnitAfter: 0.15 },
  { service: 'Amplify Hosting builds', usedFor: 'Deploys from git', monthlyUsage: 20, unit: 'build minutes', freeAllowance: 1000, freeTerm: 'minutes per month, first 12 months', usdPerUnitAfter: 0.01 },
];

export function estimateMonthlyUsd(lines: CostLine[] = COST_LINES, afterFreeTier = false): number {
  if (!afterFreeTier) {
    return lines.reduce((sum, l) => sum + Math.max(0, l.monthlyUsage - l.freeAllowance) * l.usdPerUnitAfter, 0);
  }
  return lines.reduce((sum, l) => sum + l.monthlyUsage * l.usdPerUnitAfter, 0);
}
