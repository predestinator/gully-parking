import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { data } from '../amplify/data/resource';
import { auth } from '../amplify/auth/resource';
import { notifyBlockedGate } from '../amplify/functions/notify-blocked-gate/resource';

const transformed = (data as any).props.schema.transform();
const sdl: string = transformed.schema;

function modelBlock(name: string): string {
  const start = sdl.indexOf('type ' + name + ' ');
  return sdl.slice(start, sdl.indexOf('\n}', start));
}

describe('Amplify schema', () => {
  it('defines every lane model', () => {
    for (const m of ['Neighbour', 'Place', 'Vehicle', 'Agreement', 'Notice', 'Incident']) {
      expect(sdl).toContain('type ' + m + ' @model');
    }
  });

  it('agreement keeps the window, status and both parties', () => {
    const block = modelBlock('Agreement');
    for (const f of ['placeId: ID!', 'proposerId: String!', 'neighbourId: String!', 'days: [Int]!', 'start: Int!', 'end: Int!', 'expiresAt: AWSDateTime!', 'parties: [String]!']) {
      expect(block).toContain(f);
    }
    for (const s of ['proposed', 'countered', 'confirmed', 'declined', 'withdrawn', 'expired']) {
      expect(sdl).toMatch(new RegExp('enum AgreementStatus \\{[^}]*\\b' + s + '\\b'));
    }
  });

  it('requires sign-in for every model and has no public rule', () => {
    expect(sdl).not.toContain('allow: public');
    expect(sdl).not.toContain('apiKey');
    expect((data as any).props.authorizationModes.defaultAuthorizationMode).toBe('userPool');
  });

  it('only the notice function writes notices, so clients cannot skip the rate limit', () => {
    expect(modelBlock('Notice')).toContain('operations: [read]');
    expect(modelBlock('Incident')).toContain('operations: [read, update]');
  });

  it('routes sendBlockedGateNotice to the notify-blocked-gate function', () => {
    expect(sdl).toContain('sendBlockedGateNotice(gateId: ID!, vehicleTag: String!, fromId: String!, channel: String!)');
    expect(sdl).toMatch(/sendBlockedGateNotice[^\n]*@function\(name: "FnSendBlockedGateNotice"\)/);
    expect(transformed.functionSchemaAccess).toHaveLength(1);
    expect(transformed.functionSchemaAccess[0].actions).toEqual(expect.arrayContaining(['query', 'mutate']));
  });

  it('backend wires auth, data and the function', () => {
    const backend = readFileSync('amplify/backend.ts', 'utf8');
    expect(backend).toMatch(/defineBackend\(\{[^}]*auth[^}]*data[^}]*notifyBlockedGate[^}]*\}\)/);
    expect(auth).toBeDefined();
    expect((notifyBlockedGate as any).resources ?? notifyBlockedGate).toBeDefined();
    const fn = readFileSync('amplify/functions/notify-blocked-gate/resource.ts', 'utf8');
    expect(fn).toContain("name: 'notify-blocked-gate'");
    expect(fn).toContain("resourceGroupName: 'data'");
  });
});
