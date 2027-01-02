const {spawnSync} = require('node:child_process');
const path = require('node:path');
const scenarios = ['payment', 'expiry', 'cancellation', 'responsive', 'hold-refresh'];
const choice = process.argv[2] || 'all';
if (choice !== 'all' && !scenarios.includes(choice)) {
    console.error('Usage: node run.cjs [all|payment|expiry|cancellation|responsive|hold-refresh]');
    process.exit(2);
}
// Cancellation includes the full payment and ticket flow.
const jobs = choice === 'all' ? ['expiry', 'cancellation', 'responsive', 'hold-refresh'] : [choice];
for (const job of jobs) {
    console.log('Running', job);
    const result = spawnSync(process.execPath, [path.join(__dirname, 'fixture.cjs'), job],
        {stdio:'inherit'});
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
}
console.log('PASS', choice);
