import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, initialRules, runContracts } from '../server/model.js';
import { versionSchema } from '../server/schema.js';

test('uses default deny when rules do not apply', () => {
  const result = evaluate(initialRules, { identity: 'ava', resource: 'report', action: 'approve' });
  assert.equal(result.decision, 'deny');
  assert.equal(result.trace.some((item) => item.matched), false);
});

test('an explicit deny overrides a simultaneous allow', () => {
  const broadRule = { ...initialRules[0], id: 'test-allow', action: '*' };
  const input = { identity: 'ava', resource: 'invoice', action: 'update' };
  const result = evaluate([...initialRules, broadRule], input);
  assert.equal(result.decision, 'deny');
  assert.equal(result.conflict, true);
  assert.deepEqual(result, evaluate([...initialRules, broadRule], input));
});

test('adding tenant and ownership constraints resolves the seeded mismatches', () => {
  const original = runContracts(initialRules);
  assert.equal(original.length, 16);
  assert.deepEqual(original.filter((item) => !item.passed).map((item) => item.id), ['C-01', 'C-02']);
  const corrected = initialRules.map((rule) => {
    if (rule.id === 'R-02') return { ...rule, sameTenant: true };
    if (rule.id === 'R-03') return { ...rule, ownerOnly: true };
    return rule;
  });
  assert.equal(runContracts(corrected).every((item) => item.passed), true);
});

test('validates structured policies and rejects duplicate rule IDs', () => {
  assert.equal(versionSchema.safeParse({ baseVersion: 1, rules: initialRules }).success, true);
  assert.equal(versionSchema.safeParse({ baseVersion: 1, rules: [initialRules[0], initialRules[0]] }).success, false);
  assert.equal(versionSchema.safeParse({ baseVersion: 1, rules: [{ ...initialRules[0], action: 'unrecognized' }] }).success, false);
});
