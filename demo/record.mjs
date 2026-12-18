import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'demo/raw';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({
  viewport: { width: 1366, height: 820 },
  recordVideo: { dir: OUT, size: { width: 1366, height: 820 } },
});
const p = await ctx.newPage();
const marks = [];
const t0 = Date.now();
const mark = label => marks.push({ t: (Date.now() - t0) / 1000, label });
const wait = ms => p.waitForTimeout(ms);

await p.addInitScript(() => {
  window.addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = 'caption';
    c.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:rgba(31,42,36,.92);color:#fff;padding:10px 18px;border-radius:10px;font:500 19px system-ui,sans-serif;z-index:99999;max-width:80%;text-align:center;display:none;box-shadow:0 4px 14px rgba(0,0,0,.3)';
    document.body.appendChild(c);
  });
});
const caption = async (text, ms) => {
  await p.evaluate(t => { const c = document.getElementById('caption'); c.textContent = t; c.style.display = t ? 'block' : 'none'; }, text);
  await wait(ms);
};

await p.goto('http://localhost:4317/');
await p.evaluate(() => localStorage.clear());
await p.reload();
await wait(3500);

mark('map');
await caption('Gully Parking: one lane in Santa Cruz, Goa, with its spots, gates and visitor corner on OpenStreetMap.', 5500);
await p.getByRole('button', { name: 'Gate B, House 6', exact: true }).click();
await wait(800);
await p.screenshot({ path: 'demo/screens/02-gate-b-detail.png' });
await caption('Tap a pin to see its rules. Gate B has one both neighbours agreed: keep it clear at all times.', 5500);

mark('propose');
await p.getByRole('button', { name: 'Propose a rule here' }).click();
await wait(600);
await p.getByLabel('The rule, in one line').fill('Spot 3 is for Suresh on weekday evenings');
await p.getByLabel('Place').selectOption('spot3');
await p.getByLabel('From').fill('18:00');
await p.getByLabel('To').fill('21:00');
await wait(500);
await p.screenshot({ path: 'demo/screens/03-conflict-warning.png' });
await caption('Try to claim Spot 3 on a weekday evening and the app spots the clash with the 9 AM to 7 PM rule.', 5500);

await p.getByLabel('Place').selectOption('spot1');
await p.getByLabel('Agree with').selectOption('meera');
await p.getByLabel('The rule, in one line').fill('Spot 1 is shared: Meera before noon, Rohan after 2 PM on weekdays');
await p.getByLabel('To').fill('20:00');
await wait(800);
await p.screenshot({ path: 'demo/screens/04-propose-rule.png' });
await caption('Rohan proposes a weekday afternoon rule for Spot 1 and sends it to Meera.', 4000);
await p.getByRole('button', { name: 'Send proposal' }).click();
await wait(2500);

mark('counter');
await p.getByLabel('Who you are').selectOption('meera');
await wait(800);
const card = p.locator('article', { hasText: 'Spot 1 is shared' });
await caption('Meera can accept, decline, or counter. She counters: Rohan gets it from 3 PM.', 4000);
await card.getByRole('button', { name: 'Counter' }).click();
await card.getByLabel('Counter rule').fill('Spot 1 is shared: Meera before noon, Rohan from 3 PM to 8 PM on weekdays');
await card.locator('input[type=time]').first().fill('15:00');
await wait(800);
await p.screenshot({ path: 'demo/screens/05-counter-offer.png' });
await card.getByRole('button', { name: 'Send counter' }).click();
await wait(2000);

await p.getByLabel('Who you are').selectOption('rohan');
await wait(800);
await caption('The counter goes back to Rohan, who accepts. Now both sides have agreed.', 4000);
await p.locator('article', { hasText: 'Spot 1 is shared' }).getByRole('button', { name: 'Accept' }).click();
await wait(1200);
await p.locator('article', { hasText: 'Spot 1 is shared' }).locator('summary').click();
await wait(500);
await p.screenshot({ path: 'demo/screens/06-agreement-confirmed.png' });
await caption('The history keeps every step: proposed, countered, accepted.', 4500);

mark('notice');
await p.getByRole('button', { name: 'Blocked gate' }).click();
await wait(600);
await p.getByLabel('Which gate').selectOption('gateB');
await p.getByLabel('Number plate').fill('GA 03 AB 1234');
await wait(800);
await caption('A white Swift is across Gate B. Rohan types the plate.', 4000);
await p.getByRole('button', { name: 'Prepare notice' }).click();
await wait(1200);
await p.screenshot({ path: 'demo/screens/07-blocked-gate-notice.png' });
await caption('The notice quotes the rule both neighbours agreed, and is ready for WhatsApp, SMS or copy.', 6000);
await p.getByRole('button', { name: 'Prepare notice' }).click();
await wait(800);
await p.screenshot({ path: 'demo/screens/08-rate-limited.png' });
await caption('Sending it again right away is refused. One notice per vehicle per gate every 2 hours.', 5000);

mark('log');
await p.getByRole('button', { name: 'Log', exact: true }).click();
await wait(800);
await p.screenshot({ path: 'demo/screens/09-incident-log.png' });
await caption('Every notice lands in the log. Mark it resolved when the vehicle moves.', 3500);
const resolve = p.getByRole('button', { name: 'Mark resolved' }).first();
await resolve.click();
await wait(1500);

mark('cost');
await p.getByRole('button', { name: 'Running cost' }).click();
await wait(800);
await p.screenshot({ path: 'demo/screens/10-running-cost.png' });
await caption('For a 30-home lane, every AWS service stays inside its free tier.', 5500);
await caption('', 500);
mark('end');

fs.writeFileSync(OUT + '/marks.json', JSON.stringify(marks, null, 2));
const video = p.video();
await ctx.close();
await video.saveAs(OUT + '/walkthrough.webm');
fs.rmSync((await video.path()), { force: true });
await b.close();
console.log(JSON.stringify(marks));
