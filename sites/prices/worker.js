// gear-world-prices: the private Worker that logs the prices of the 13 Gear World sites once a day (lessons L100).
// No public address (no routes, workers.dev and preview addresses off): it only runs on its cron, every 15 minutes,
// one site per run. It reads the sites' databases with SELECT only and writes only to gear-world-prices.
// Since 10 Dec 2026 it also answers the sites' product pages through their service binding PRICES: GET /history, one
// product's recorded prices (history.js, read-only). Every other request: 404, as before.
import { runOnce } from './price-log.js';
import { historyAnswer } from './history.js';

export default {
  async fetch(request, env) {
    const answer = request ? await historyAnswer(request, env) : null;
    if (answer) return answer;
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  },
  async scheduled(controller, env) {
    const result = await runOnce(env, { now: controller.scheduledTime });
    console.log(JSON.stringify({ priceLog: result }));
  }
};
