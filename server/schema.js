import { z } from 'zod';
import { actions, identities, resourceTypes, resources, roles } from './model.js';

const match = (items) => z.enum([...items, '*']);
export const ruleSchema = z.strictObject({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(100),
  effect: z.enum(['allow', 'deny']),
  role: match(roles),
  resource: match(resourceTypes),
  action: match(actions),
  sameTenant: z.boolean(),
  ownerOnly: z.boolean(),
  department: z.enum(['*', 'Finance', 'Operations']),
});
export const versionSchema = z.strictObject({
  baseVersion: z.number().int().positive(),
  rules: z.array(ruleSchema).max(150).refine(
    (rules) => new Set(rules.map((rule) => rule.id)).size === rules.length,
    'Each rule must have a unique ID.',
  ),
});
export const scenarioSchema = z.strictObject({
  identity: z.enum(identities.map(({ id }) => id)),
  resource: z.enum(resources.map(({ id }) => id)),
  action: z.enum(actions),
  version: z.number().int().positive().optional(),
});
