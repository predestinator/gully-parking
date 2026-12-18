# Gully Parking: writing down who parks where on one lane

I once posted "Parking is a hard problem." I meant it literally. In the lanes I know in Goa and Maharashtra, parking gets settled by shouting. A car sits across someone's gate. A cousin visiting for a wedding leaves a scooter in the shared driveway. Two houses both believe the spot under the mango tree is theirs on weekday mornings. Everyone remembers the arrangement differently, because nobody wrote it down.

Gully Parking is a small web app for one lane or one small housing society. Neighbours pin their spots and gates on a map, agree on rules with each other, and send a polite notice when a gate is blocked. I built it for AWS Amplify Your Ideas in the daily life enhancement category.

## What the app does

The lane map uses Leaflet with OpenStreetMap tiles and opens on a sample lane in Santa Cruz, Goa. Each pin is a parking spot, a gate, or the corner visitors use on festival nights. The pin colour tells you if the place has an agreed rule, a proposal waiting for an answer, or an open notice about a blocked gate.

An agreement starts when one neighbour proposes a rule: "Spot 3 is Rohan's from 9 AM to 7 PM on weekdays", "Keep Gate B clear at all times", or "Festival visitor overflow uses the corner after 9 PM". The other neighbour can accept, decline, or counter with different hours. A counter goes back to the first neighbour, who can accept it or counter again. Once both sides accept, the rule shows on the map. A proposal nobody answers expires after a week.

When a gate is blocked, the owner picks the gate and types the number plate. The app writes a short notice in the lane's own voice: "Namaskar from Rohan Dessai (House 6). Your vehicle GA 03 AB 1234 is parked across Gate B, House 6. Our lane agreed: 'Keep Gate B clear at all times'. Could you move it when you get a moment?" It is ready to send on WhatsApp, by SMS, or copied. Every notice goes into a log, and the owner marks it resolved when the vehicle moves. A plate that keeps showing up gets a count next to it, which gives the society something calm to talk about.

Notices are rate limited. The same vehicle gets one notice per gate every two hours, three a day across the lane, and one person can send eight a day. A notice should read like a reminder from a neighbour, and a flood of them would feel like harassment.

## Why it matters

Most parking apps are about finding or paying for a space. In a lane, the spaces are already known. The trouble is who has which space at which time, and what happens when someone forgets. Writing the rule down, with both people confirming it, changes the conversation later. The notice quotes the rule both neighbours agreed to, so the discussion goes back to a decision both of them already made.

The people I had in mind are the residents of a lane with ten to thirty homes, often including older neighbours who would like a written record for the next society meeting.

## How it uses Amplify Gen 2

The backend is TypeScript in the `amplify/` folder.

- `amplify/auth/resource.ts` sets up Cognito email sign-in for neighbours.
- `amplify/data/resource.ts` defines the AppSync API and DynamoDB models: neighbours, places, vehicles, agreements, notices and incidents. It also defines a `sendBlockedGateNotice` mutation.
- `amplify/functions/notify-blocked-gate/` is a Lambda that handles that mutation. It loads the lane, checks the plate, applies the rate limits, finds the agreed rule for the gate, writes the notice text, and saves the notice and an incident.
- `amplify/backend.ts` wires the three together.

Neighbours can read notices, but only the Lambda can create them. If the browser could write notices directly, it could skip the rate limit.

For local work I added a demo mode. When `amplify_outputs.json` is missing, the app stores everything in the browser and every screen still works. The agreement state machine, conflict checks and notice logic sit in a `shared/` folder that the React app, the demo store and the Lambda all import, so the demo and the deployed backend follow the same rules.

## The aha moment

My first version of conflict detection compared start and end times as plain numbers. It worked until I added the festival overflow rule, which runs from 9 PM to 7 AM. Its end time is smaller than its start time, so the simple comparison said it never overlapped anything, and someone could book the corner at 6 AM while visitors were still parked there.

I changed the model so each window becomes a set of minute ranges on a line that covers the whole week, from 0 to 10,080 minutes. A window that crosses midnight becomes one range that spills into the next day. A Sunday night window that spills past the end of the week is split in two, with the rest placed at the start of Monday. After that, checking two windows means checking whether any of their ranges overlap, and overnight rules, weekday rules and "at all times" rules all go through the same check. The same code decides whether a gate rule applies right now, using Indian Standard Time whatever timezone the phone is set to.

## A tip that helped

The Amplify skill from the AWS Agent Toolkit saved me from a circular dependency. I first planned to give the notice Lambda access to the tables with `grantReadWriteData` in `backend.ts`. The skill's Gen 2 functions reference says a function attached with `.handler()` should get access through `allow.resource()` on the schema, with `resourceGroupName: 'data'`, and that manual grants can create a circular dependency between stacks. I followed that and let Amplify set up the permissions.

The same skill lists the authorization modes and points out that rules combine and the most permissive one wins. That helped me decide to keep every model behind sign-in, with no guest or API key access.

## What I learned and would do differently

I learned that a shared rule is mostly a question of who agreed and when. The agreement history records each proposal, counter and acceptance with a timestamp, and that record turned out to be as useful as the rule itself.

Next time I would model lanes from the start. This version assumes one lane per deployment, which suits a pilot with one society. For several lanes I would add a Lane model and tie every record to it, with membership stored per neighbour.

I would also tie each neighbour record to the Cognito user who signs in. Right now any signed-in neighbour can update an agreement, and the app checks whose turn it is. Storing the Cognito user id on each neighbour would let the data rules enforce that as well.

## What it costs to run

For a 30-home lane, I estimated usage as each home signing in twice, checking the map daily, and sending a few notices a month. That comes to about 60 monthly active users, 90,000 AppSync requests, 1,500 Lambda calls and 1.5 GB of hosting traffic.

Each of those sits inside the AWS free tier. Cognito is free up to 10,000 monthly active users. AppSync includes 250,000 operations a month for the first 12 months. DynamoDB includes 25 GB of storage, and Lambda includes one million requests a month. Amplify Hosting includes 15 GB served and 1,000 build minutes a month for the first 12 months. The estimate for the lane is $0 a month. New AWS accounts opened after July 2025 receive free tier credits, and this usage fits inside those credits too.

Map tiles come from OpenStreetMap, which asks for attribution and no payment at this scale.
