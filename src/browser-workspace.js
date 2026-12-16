import { actions, contracts, evaluate, identities, initialRules, resourceTypes, resources, roles, runContracts } from '../server/model.js';
import { scenarioSchema, versionSchema } from '../server/schema.js';

const storageKey = 'roleleak-ai.browser-workspace.v1';

function createRun(version, id) {
  return {
    id,
    version: version.id,
    createdAt: new Date().toISOString(),
    results: runContracts(version.rules),
  };
}

function loadWorkspace() {
  const saved = localStorage.getItem(storageKey);
  if (saved) return JSON.parse(saved);

  const version = { id: 1, createdAt: new Date().toISOString(), rules: initialRules };
  const workspace = { versions: [version], runs: [createRun(version, 1)] };
  saveWorkspace(workspace);
  return workspace;
}

function saveWorkspace(workspace) {
  localStorage.setItem(storageKey, JSON.stringify(workspace));
}

export async function browserRequest(path, body) {
  const workspace = loadWorkspace();
  const { versions, runs } = workspace;
  const version = versions[0];

  if (path === '/workspace') {
    const history = runs.map(({ results, ...run }) => ({
      ...run,
      total: results.length,
      passed: results.filter(({ passed }) => passed).length,
    }));
    return {
      version,
      versions: versions.slice(0, 50).map(({ id, createdAt }) => ({ id, createdAt })),
      latest: runs.find((run) => run.version === version.id),
      history,
      identities,
      resources,
      roles,
      actions,
      resourceTypes,
      contractCount: contracts.length,
    };
  }

  if (path === '/policies') {
    const parsed = versionSchema.safeParse(body);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    if (parsed.data.baseVersion !== version.id) {
      throw new Error('A newer version exists. Reload before saving.');
    }
    const saved = { id: version.id + 1, createdAt: new Date().toISOString(), rules: parsed.data.rules };
    workspace.versions = [saved, ...versions];
    saveWorkspace(workspace);
    return saved;
  }

  if (path === '/simulate') {
    const parsed = scenarioSchema.safeParse(body);
    if (!parsed.success) throw new Error('Choose a known identity, resource and action.');
    const selected = parsed.data.version ? versions.find(({ id }) => id === parsed.data.version) : version;
    if (!selected) throw new Error('Policy version not found.');
    return { ...evaluate(selected.rules, parsed.data), version: selected.id };
  }

  if (path === '/checks') {
    const run = createRun(version, runs[0].id + 1);
    workspace.runs = [run, ...runs].slice(0, 100);
    saveWorkspace(workspace);
    return run;
  }

  throw new Error('Unknown workspace request.');
}
