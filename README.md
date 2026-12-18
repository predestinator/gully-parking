# Gully Parking

Neighbours on one lane or small housing society use Gully Parking to write down who parks where. Both sides confirm each rule, the lane sees every rule on a map, and a blocked gate gets a polite notice that quotes the rule both people agreed to.

Built for AWS Amplify Your Ideas, category #daily-life-enhancement.

## The problem

In lanes and small societies around Panaji, Santa Cruz, Pune and Kopargaon, parking is often settled by shouting. Someone leaves a car across a neighbour's gate. A visitor parks in the shared driveway on a festival night. Two houses both think the spot by the mango tree is theirs on weekday mornings. Nothing is written down, so every argument starts from zero.

## What it does

1. **Lane map.** Spots, gates and the visitor corner are pinned on OpenStreetMap with Leaflet. Pin colours show whether a place has an agreed rule, a proposal waiting, or an open blocked-gate notice.
2. **Parking agreements.** A neighbour proposes a rule such as "Spot 3 is Rohan's from 9 AM to 7 PM on weekdays". The other neighbour accepts, declines, or counters with different hours. Counters can go back and forth until one side accepts. A proposal with no answer expires after 7 days. The app refuses a proposal whose hours overlap an existing rule on the same place, including windows that run past midnight.
3. **Blocked-gate notices.** The gate owner picks the gate and types the number plate. The app writes a short notice that names the sender, the plate, the gate and the exact agreed rule, then offers WhatsApp, SMS or copy. Each notice is logged with an incident that can be marked resolved.
4. **Rate limits.** One notice per vehicle per gate every 2 hours, at most 3 notices per vehicle per day, and at most 8 per sender per day. This keeps notices polite.
5. **Running cost.** A panel estimates the monthly AWS bill for a 30-home lane.

The sample lane is Bhatwadi lane in Santa Cruz, Goa, with five sample neighbours. The "You are" menu switches between neighbours so one person can play both sides of an agreement.

## Stack

- Vite, React 19, TypeScript
- Leaflet with OpenStreetMap tiles
- AWS Amplify Gen 2: Amazon Cognito (auth), AWS AppSync and Amazon DynamoDB (data), AWS Lambda (function)
- Vitest

## Project layout

```
amplify/
  auth/resource.ts                      Cognito email sign-in
  data/resource.ts                      models, auth rules, sendBlockedGateNotice mutation
  functions/notify-blocked-gate/
    resource.ts                         defineFunction for the notice Lambda
    handler.ts                          AppSync resolver: loads the lane, decides, saves
    decide.ts                           validation, rule lookup and rate limit
    records.ts                          DynamoDB rows to app types
  backend.ts                            defineBackend({ auth, data, notifyBlockedGate })
shared/
  agreements.ts                         agreement state machine
  conflicts.ts                          time-window conflict detection
  windows.ts                            weekly windows, overnight windows, IST clock
  notices.ts                            notice text, rate limits, share links
  cost.ts                               free tier estimate
  seed.ts                               sample lane
src/
  data/local.ts                         browser store for local demo mode
  data/amplify.ts                       aws-amplify/data client
  data/index.ts                         picks the store
  components/LaneMap.tsx                Leaflet map
tests/                                  Vitest suites
demo/                                   demo video, GIF and screenshots
.agents/skills/aws-amplify/             Amplify skill from the AWS Agent Toolkit
```

The agreement rules, conflict checks and notice logic live in `shared/`. The React app, the local demo store and the Lambda all import the same files, so the deployed backend and the demo behave the same way.

## Local demo mode

When `amplify_outputs.json` is missing, the app runs in local demo mode. Data lives in the browser's localStorage and every feature works without an AWS account. The header shows a "Local demo" badge.

```
npm install
npm run dev
```

Open the URL Vite prints. "Reset demo data" in the footer restores the sample lane.

## Amplify backend mode

With AWS credentials configured:

```
npx ampx sandbox
```

The sandbox writes `amplify_outputs.json` to the project root. When that file exists, the app configures Amplify, asks neighbours to sign in with email through the Amplify Authenticator, and reads and writes through AppSync. The first sign-in on an empty backend fills it with the sample lane. Blocked-gate notices go through the `sendBlockedGateNotice` mutation, which runs the Lambda.

For hosting, connect the repository in the Amplify console. `amplify.yml` builds the backend with `ampx pipeline-deploy` and the frontend with `npm run build`.

### Data model

| Model | Holds | Who can write |
| --- | --- | --- |
| Neighbour | name, home, phone | signed-in neighbours |
| Place | spot, gate or overflow pin with coordinates | signed-in neighbours |
| Vehicle | plate, owner, label | signed-in neighbours |
| Agreement | place, both neighbours, rule, days, start, end, status, history | signed-in neighbours |
| Notice | gate, plate, sender, message, channel | only the notice Lambda |
| Incident | notice, status, resolution | Lambda creates, neighbours resolve |

Neighbours can only read notices. A browser cannot insert a notice directly, so the rate limit in the Lambda always applies.

## Tests

```
npm test
```

47 tests across five files:

- `tests/agreements.test.ts`: propose, accept, counter, decline, withdraw, expiry, and who is allowed to answer
- `tests/conflicts.test.ts`: overlapping, back-to-back, overnight and week-wrapping windows, and which agreements still hold a slot
- `tests/notices.test.ts`: notice text with the agreed rule, share links, and the three rate limits
- `tests/schema.test.ts`: transforms the Amplify schema and checks models, enums, auth rules and the Lambda resolver
- `tests/store.test.ts`: local demo store flows for agreements, notices and reset

## AWS Agent Toolkit skill

The Amplify skill from the AWS Agent Toolkit for AWS was installed into this project with:

```
npx skills add https://github.com/aws/agent-toolkit-for-aws --skill aws-amplify
```

Verification:

```
npx skills list
# aws-amplify  ./.agents/skills/aws-amplify
#   Source: aws/agent-toolkit-for-aws
```

`skills-lock.json` records the source repository `aws/agent-toolkit-for-aws`, the path `skills/core-skills/aws-amplify/SKILL.md` and commit `73b435eaa3c9baafa3c7378a8d2e4eabfa2d2cbd`.

The skill was used while building the backend. Its Gen 2 references shaped these choices:

- The notice Lambda sits behind a custom mutation with `.handler(a.handler.function(...))`.
- The Lambda gets data access through schema-level `allow.resource(notifyBlockedGate)` with `resourceGroupName: 'data'`, with no manual table grants.
- The default authorization mode is `userPool`, matching the signed-in rules.
- Function settings use `timeoutSeconds` and the default Node runtime.

## Running cost

For a 30-home lane the estimate is $0 a month:

| Service | Lane per month | Free tier |
| --- | --- | --- |
| Amazon Cognito | 60 monthly active users | 10,000, always free |
| AWS AppSync | 90,000 requests | 250,000 per month, first 12 months |
| Amazon DynamoDB | 0.05 GB stored | 25 GB, always free |
| AWS Lambda | 1,500 requests | 1,000,000 per month, always free |
| Amplify Hosting | 1.5 GB served | 15 GB per month, first 12 months |
| Amplify Hosting builds | 20 build minutes | 1,000 minutes per month, first 12 months |

Map tiles come from OpenStreetMap and need attribution only. New AWS accounts created after July 2025 get free tier credits, and those credits also cover this usage.

## Demo

- `demo/gully-parking-demo.mp4`: 1 minute 39 seconds
- `demo/gully-parking-demo.gif`
- `demo/screens/`: key screens, including a mobile view

To record it again: build, run `npx vite preview --port 4317`, then `node demo/record.mjs`.

## Status

The repository is public under the MIT license. A preview of the local demo mode is at https://predestinator.github.io/gully-parking/. The app has not been deployed to AWS Amplify Hosting yet.
