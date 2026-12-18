# Build Brief: Gully Parking (AWS Amplify Your Ideas)

## Target hackathon
- Event: AWS Amplify Your Ideas (https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas)
- Prize pool: $100,000 cash + $50,000 AWS Promotional Credits (10 winners: 5 Category Champions at $15K cash + $5K credits, 5 Runner-ups at $5K cash + $5K credits)
- Deadline: Jan 16, 2027, 13:29 IST (Jan 15, 2027 23:59 PST)
- Category tag: #daily-life-enhancement
- Rules checklist:
  1. Proof that the Amplify skill in AWS Agent Toolkit was installed and used (document exact setup & verification in README + SUBMISSION.md)
  2. Built with AWS Amplify Gen 2 (Auth, Data/AppSync, Functions) ready for Amplify free-tier deploy
  3. Working live app at a public URL during judging (build full local/offline demo mode too so tests and video run cleanly before Sahil deploys to his AWS free-tier account)
  4. GitHub repo (keep PRIVATE under predestinator/gully-parking until Sahil OKs making it public!) + README
  5. Demo video under 3 minutes (render MP4 + GIF in /workspace/ships/aws-amplify-gully-parking/demo/)
  6. Builder Center article (500+ words) covering: overview, why it matters, an "aha" moment during the build, a tip/resource that helped, what was learned / would do differently, and what the app costs to run on Amplify free tier.

## Concept (grounded in Sahil's profile)
Sahil posted "Parking is a hard problem." In Indian lanes and small housing societies (like Panaji/Santa Cruz in Goa or Kopargaon/Pune in Maharashtra), parking is settled by shouting: shared driveways, the spot in front of someone's gate, a visitor's car on a festival night.

**Gully Parking** lets neighbours on one lane or small society:
1. Pin spots and gates on a real OpenStreetMap lane map (Leaflet + OSM tiles, default centred on a Goa/Maharashtra lane with realistic sample data).
2. Record mutual parking agreements ("Spot 3 is mine 9 AM to 7 PM weekdays", "Keep Gate B clear at all times", "Festival visitor overflow uses the corner after 9 PM") with two-sided confirmation (proposer + neighbour accept/counter).
3. Trigger a polite, pre-agreed blocked-gate notice (shows the exact agreed rule, vehicle tag, and a one-tap WhatsApp/SMS/copyable message or logged ping) instead of a shouting match, plus an incident/resolution log so repeat friction is visible without drama.
4. Keep an honest cost breakdown panel showing why this stays $0/month on AWS Amplify free tier for a 30-home lane.

## Technical plan
- Repo dir: /workspace/ships/aws-amplify-gully-parking
- Stack: Vite + React + TypeScript + Leaflet (OpenStreetMap tiles) + AWS Amplify Gen 2 (`amplify/auth/resource.ts`, `amplify/data/resource.ts`, `amplify/functions/notify-blocked-gate/resource.ts`, `amplify/backend.ts`).
- Dual data adapter: real `aws-amplify/data` client when `amplify_outputs.json` is present, automatic clean local/browser demo store fallback when running locally without AWS credentials so every feature works out of the box.
- Automated tests: Vitest covering agreement state machine (propose -> confirm / counter / expire), time-window conflict detection, blocked-gate notice generation & rate-limiting, and Amplify schema validation.
- Demo video: < 2:30 MP4 recorded/rendered from real app screenshots/frames showing: (1) lane map with spots & gates, (2) creating and mutually confirming a weekday/gate agreement, (3) triggering a polite pre-agreed blocked-gate notice with rule citation, (4) Amplify Gen 2 backend structure + free-tier cost estimate.

## Style & quality rules (mandatory)
- Load and apply `deai-code` and `humanizer` skills before finishing.
- No em dashes anywhere in prose, README, article, UI copy, or comments.
- No antithesis ("not X, but Y", "rather than"). Keep sentences short, direct, warm, and grounded.
- Nothing connected to MAYA.
- Contact email in SUBMISSION.md: sahil.netwin@gmail.com.
- Do NOT make any GitHub repo public or post anything online. Create private repo `predestinator/gully-parking` only (or keep local git ready if gh auth needs check) and report back what needs Sahil (AWS Builder Center profile + AWS free tier account for Amplify deploy, OK to make repo public, posting the Builder Center article).
