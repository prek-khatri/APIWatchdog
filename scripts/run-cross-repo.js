require('dotenv').config();
const fs = require('fs');
const repoManager = require('../lib/multi-repo-manager');
const crossRepoAnalyzer = require('../lib/cross-repo-analyzer');

const DEFAULT_SCENARIO = {
  providerName: 'auth-service',
  endpoint: '/verify',
  before: { userId: 1, username: 'john' },
  after: { user: { id: 1, name: 'john' } },
};

function loadScenario() {
  const flag = process.argv.find((a) => a.startsWith('--scenario='));
  if (flag) {
    return JSON.parse(fs.readFileSync(flag.split('=')[1], 'utf8'));
  }
  return DEFAULT_SCENARIO;
}

async function main() {
  const dryRun = !process.argv.includes('--apply');
  console.log(`ApiWatchdog cross-repo analysis (${dryRun ? 'dry run -- pass --apply to open PRs' : 'APPLY MODE'})\n`);

  const config = repoManager.loadConfig();
  const scenario = loadScenario();
  const result = await crossRepoAnalyzer.analyzeChange({ config, dryRun, ...scenario });

  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('Cross-repo analysis failed:', err.message);
  process.exit(1);
});
