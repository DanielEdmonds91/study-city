const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const browserSuites = new Set(['audit.cjs', 'reset.cjs', 'return-reminder-browser.cjs']);
const files = fs.readdirSync(__dirname).filter(file => file.endsWith('.cjs') && file !== 'run.cjs' && !browserSuites.has(file)).sort();
let failed = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, [path.join(__dirname, file)], {
    cwd: path.resolve(__dirname, '..'), encoding: 'utf8',
    env: {...process.env, STUDY_CITY_QA_OUTPUT: path.join(process.env.STUDY_CITY_QA_OUTPUT || '/tmp/study-city-qa', file.slice(0, -4))},
    timeout: 120000
  });
  if (result.status !== 0) {
    failed++;
    console.error(`FAIL ${file}\n${result.stdout}${result.stderr}${result.error || ''}`);
  } else console.log(`PASS ${file}`);
}
console.log(`${files.length - failed}/${files.length} native suites passed. Browser suites (audit, reset, return-reminder-browser) require a configured browser runtime.`);
process.exitCode = failed ? 1 : 0;
