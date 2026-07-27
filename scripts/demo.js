require('dotenv').config();
const analyzer = require('../lib/analyzer');

const before = { userId: 1, username: 'john' };
const after = { user: { id: 1, name: 'john' } };

const consumerCode = `
async function greetUser(response) {
  const name = response.data.username;
  const id = response.data.userId;
  return \`Hello \${name} (#\${id})\`;
}

module.exports = { greetUser };
`;

async function main() {
  console.log('ApiWatchdog demo -- single repo, no GitHub required.\n');
  console.log('Before:', JSON.stringify(before));
  console.log('After: ', JSON.stringify(after));

  console.log('\nDetecting breaking change with Claude...');
  const change = await analyzer.detectBreakingChange({ endpoint: '/verify', before, after });
  console.log(JSON.stringify(change, null, 2));

  if (!change.breaking) {
    console.log('\nNo breaking change detected. Done.');
    return;
  }

  console.log('\nGenerating fix for mock consumer file...');
  const fix = await analyzer.generateFix({
    consumerFile: 'consumer.js',
    sourceCode: consumerCode,
    fieldChanges: change.fieldChanges,
  });

  console.log('\nChanged:', fix.changed);
  console.log('Explanation:', fix.explanation);
  console.log('\n--- Patched file ---\n');
  console.log(fix.patchedCode);
}

main().catch((err) => {
  console.error('Demo failed:', err.message);
  process.exit(1);
});
