import assert from 'node:assert/strict';
import test from 'node:test';
import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';

test('focused scanner rejects unsafe constructs even with inline lint-disable comments', async () => {
  const lint = new ESLint({
    overrideConfigFile: fileURLToPath(new URL('../eslint.security.config.js', import.meta.url)),
    allowInlineConfig: false,
  });
  const [bad] = await lint.lintText(
    '/* eslint-disable */ eval("1"); new Function("return 1"); Math.random();',
    { filePath: 'server/synthetic-test.js' },
  );
  assert.deepEqual(new Set(bad.messages.map(message => message.ruleId)),
    new Set(['no-eval', 'no-new-func', 'no-restricted-syntax']));
  const [safe] = await lint.lintText(
    'const { randomInt } = require("node:crypto"); randomInt(1, 10);',
    { filePath: 'server/synthetic-test.js' },
  );
  assert.equal(safe.errorCount, 0);
});
