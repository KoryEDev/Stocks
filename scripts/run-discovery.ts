// Manual one-shot discovery run. Usage: npm run discover
import 'dotenv/config';
import { runDiscovery } from '../lib/discovery';

async function main() {
  console.log('[discover] starting…');
  const result = await runDiscovery({ topN: 5 });
  console.log('[discover] result', JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
