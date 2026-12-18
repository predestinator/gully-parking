# Submission: AWS Amplify Your Ideas

Status: draft. Nothing has been submitted, deployed or published.

## Event

- Hackathon: AWS Amplify Your Ideas (AWS Builder Center)
- URL: https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas
- Deadline: 15 Jan 2027, 11:59 PM PST (16 Jan 2027, 1:29 PM IST)
- Category tag: #daily-life-enhancement

## Participant

- Full name: Sahil Bhalerao
- Contact email: sahil.netwin@gmail.com
- Phone: +91 9028289006
- Age: 32
- Gender: Male
- Country: India
- State and base: Maharashtra (official documents), based in Goa and Maharashtra
- Organisation: Memesys Culture Lab
- Role: Working professional (founder, developer)
- GitHub: https://github.com/predestinator
- X: @hoiltepahu
- Telegram: predestinator1
- Team: solo (team of 1)

## Project

- Project name: Gully Parking
- Tagline: Neighbours on one lane agree who parks where, and a blocked gate gets a polite notice that quotes the rule.

Short description:

In lanes and small housing societies in Goa and Maharashtra, parking is often settled by shouting: a car across someone's gate, a visitor in the shared driveway on a festival night. Gully Parking lets neighbours on one lane pin spots and gates on an OpenStreetMap map, propose parking rules that the other neighbour accepts or counters, and send a polite blocked-gate notice that quotes the rule both sides agreed to. Notices are rate limited and logged, so repeat problems show up without a fight.

- Built with: AWS Amplify Gen 2 (Cognito auth, AppSync and DynamoDB data, Lambda function), Vite, React, TypeScript, Leaflet, OpenStreetMap
- Repository: https://github.com/predestinator/gully-parking (private until Sahil approves making it public)
- Live app URL: not deployed yet. Needs Sahil's AWS account and Amplify hosting.
- Demo video: demo/gully-parking-demo.mp4 (1 min 39 s). Needs an upload to YouTube or Builder Center when submitting.
- Article: ARTICLE_DRAFT.md (about 1,300 words). Needs posting on Builder Center under Sahil's profile.

## Requirements checklist

1. Agent Toolkit proof. Installed the Amplify skill from aws/agent-toolkit-for-aws:
   `npx skills add https://github.com/aws/agent-toolkit-for-aws --skill aws-amplify`
   Verified with `npx skills list`, which shows `aws-amplify ./.agents/skills/aws-amplify`. `skills-lock.json` records commit `73b435eaa3c9baafa3c7378a8d2e4eabfa2d2cbd`. The skill's Gen 2 guidance was used for the custom mutation handler, the Lambda's schema-level data access and the userPool authorization mode. Suggested proof for the submission: a screenshot of `npx skills list` and of `.agents/skills/aws-amplify/`.
2. Amplify deployment on the free tier: ready. `amplify/` holds the Gen 2 backend and `amplify.yml` builds it. Deploying needs Sahil's AWS account.
3. Live public URL during judging: pending deploy.
4. GitHub repo with README: done, private for now.
5. Demo video under 3 minutes: done, 1 min 39 s.
6. Article of 500+ words: draft done, covers overview, why it matters, an aha moment, a tip, lessons and cost.
7. Category tag: #daily-life-enhancement.
8. Original work, not published before: yes.

## Needs Sahil

- AWS Builder Center profile signed in with sahil.netwin@gmail.com
- AWS account (free tier, card verification) to deploy with Amplify Hosting and get the public URL
- OK to make github.com/predestinator/gully-parking public
- OK to post the Builder Center article
- OK to submit the project
