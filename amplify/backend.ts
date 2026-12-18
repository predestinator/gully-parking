import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { notifyBlockedGate } from './functions/notify-blocked-gate/resource';

defineBackend({
  auth,
  data,
  notifyBlockedGate,
});
