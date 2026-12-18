import type { LaneStore } from './types';

const outputs = import.meta.glob<{ default: Record<string, unknown> }>('../../amplify_outputs.json', { eager: true });

export const hasBackend = Object.keys(outputs).length > 0;
export const backendOutputs = Object.values(outputs)[0]?.default;

export async function createStore(): Promise<LaneStore> {
  const config = Object.values(outputs)[0];
  if (config) {
    const { Amplify } = await import('aws-amplify');
    Amplify.configure(config.default as never);
    const { AmplifyStore } = await import('./amplify');
    return new AmplifyStore();
  }
  const { LocalStore } = await import('./local');
  return new LocalStore();
}
