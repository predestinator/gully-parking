import { defineFunction } from '@aws-amplify/backend';

export const notifyBlockedGate = defineFunction({
  name: 'notify-blocked-gate',
  entry: './handler.ts',
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
