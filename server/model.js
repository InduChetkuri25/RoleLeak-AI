export const roles = ['Viewer', 'Analyst', 'Editor', 'Administrator'];
export const actions = ['read', 'update', 'export', 'approve'];
export const resourceTypes = ['Invoice', 'Report', 'Directory'];
export const identities = [
  { id: 'ava', name: 'Ava Chen', role: 'Viewer', tenant: 'Acme', department: 'Finance' },
  { id: 'miles', name: 'Miles Rivera', role: 'Analyst', tenant: 'Acme', department: 'Finance' },
  { id: 'noor', name: 'Noor Patel', role: 'Editor', tenant: 'Acme', department: 'Finance' },
  { id: 'zoe', name: 'Zoe Morgan', role: 'Administrator', tenant: 'Acme', department: 'Operations' },
  { id: 'leo', name: 'Leo Kim', role: 'Editor', tenant: 'Northwind', department: 'Finance' },
  { id: 'ella', name: 'Ella James', role: 'Viewer', tenant: 'Northwind', department: 'Operations' },
];
export const resources = [
  { id: 'invoice', name: 'Acme invoice', type: 'Invoice', tenant: 'Acme', owner: 'noor', sensitivity: 'Internal' },
  { id: 'vendor-invoice', name: 'Acme vendor invoice', type: 'Invoice', tenant: 'Acme', owner: 'miles', sensitivity: 'Internal' },
  { id: 'report', name: 'Acme finance report', type: 'Report', tenant: 'Acme', owner: 'miles', sensitivity: 'Restricted' },
  { id: 'directory', name: 'Acme directory', type: 'Directory', tenant: 'Acme', owner: 'zoe', sensitivity: 'Internal' },
  { id: 'nw-report', name: 'Northwind finance report', type: 'Report', tenant: 'Northwind', owner: 'leo', sensitivity: 'Restricted' },
  { id: 'nw-invoice', name: 'Northwind invoice', type: 'Invoice', tenant: 'Northwind', owner: 'leo', sensitivity: 'Internal' },
];

export const initialRules = [
  { id: 'R-01', name: 'Workspace read access', effect: 'allow', role: '*', resource: '*', action: 'read', sameTenant: true, ownerOnly: false, department: '*' },
  { id: 'R-02', name: 'Analyst report exports', effect: 'allow', role: 'Analyst', resource: 'Report', action: 'export', sameTenant: false, ownerOnly: false, department: 'Finance' },
  { id: 'R-03', name: 'Editors manage invoices', effect: 'allow', role: 'Editor', resource: 'Invoice', action: 'update', sameTenant: true, ownerOnly: false, department: '*' },
  { id: 'R-04', name: 'Administrators approve invoices', effect: 'allow', role: 'Administrator', resource: 'Invoice', action: 'approve', sameTenant: true, ownerOnly: false, department: '*' },
  { id: 'R-05', name: 'Viewers cannot update records', effect: 'deny', role: 'Viewer', resource: '*', action: 'update', sameTenant: false, ownerOnly: false, department: '*' },
  { id: 'R-06', name: 'Editors export owned reports', effect: 'allow', role: 'Editor', resource: 'Report', action: 'export', sameTenant: true, ownerOnly: true, department: '*' },
  { id: 'R-07', name: 'Administrative directory maintenance', effect: 'allow', role: 'Administrator', resource: 'Directory', action: 'update', sameTenant: true, ownerOnly: false, department: '*' },
  { id: 'R-08', name: 'Analysts cannot approve invoices', effect: 'deny', role: 'Analyst', resource: 'Invoice', action: 'approve', sameTenant: false, ownerOnly: false, department: '*' },
];

export function evaluate(rules, { identity, resource, action }) {
  const subject = identities.find((item) => item.id === identity);
  const object = resources.find((item) => item.id === resource);
  if (!subject || !object || !actions.includes(action)) throw new Error('Unknown authorization input.');
  const trace = rules.map((rule) => {
    const conditions = [
      ['Role', rule.role === '*' || rule.role === subject.role],
      ['Resource type', rule.resource === '*' || rule.resource === object.type],
      ['Action', rule.action === '*' || rule.action === action],
      ['Same tenant', !rule.sameTenant || subject.tenant === object.tenant],
      ['Ownership', !rule.ownerOnly || subject.id === object.owner],
      ['Department', rule.department === '*' || rule.department === subject.department],
    ].map(([label, passed]) => ({ label, passed }));
    return { id: rule.id, name: rule.name, effect: rule.effect, matched: conditions.every((condition) => condition.passed), conditions };
  });
  const matched = trace.filter((rule) => rule.matched);
  const denied = matched.find((rule) => rule.effect === 'deny');
  const allowed = matched.find((rule) => rule.effect === 'allow');
  return {
    decision: denied || !allowed ? 'deny' : 'allow',
    reason: denied ? `Explicit deny from ${denied.name}.` : allowed ? `Allowed by ${allowed.name}.` : 'Default deny. No allow rule matched.',
    conflict: Boolean(denied && allowed),
    trace,
  };
}

export const contracts = [
  ['C-01', 'Restrict cross-tenant report export', 'Tenant isolation', 'high', 'miles', 'nw-report', 'export', 'deny'],
  ['C-02', 'Restrict changes to another owner’s invoice', 'Resource ownership', 'medium', 'noor', 'vendor-invoice', 'update', 'deny'],
  ['C-03', 'Restrict foreign invoice updates', 'Tenant isolation', 'high', 'noor', 'nw-invoice', 'update', 'deny'],
  ['C-04', 'Allow finance analysts to export reports', 'Access policy', 'medium', 'miles', 'report', 'export', 'allow'],
  ['C-05', 'Deny viewer updates', 'Role boundaries', 'medium', 'ava', 'invoice', 'update', 'deny'],
  ['C-06', 'Allow workspace owners to read their invoice', 'Access policy', 'low', 'noor', 'invoice', 'read', 'allow'],
  ['C-07', 'Restrict directory maintenance by viewers', 'Role boundaries', 'medium', 'ava', 'directory', 'update', 'deny'],
  ['C-08', 'Allow administrators to approve invoices', 'Access policy', 'medium', 'zoe', 'invoice', 'approve', 'allow'],
  ['C-09', 'Deny invoice approval by analysts', 'Role boundaries', 'high', 'miles', 'invoice', 'approve', 'deny'],
  ['C-10', 'Restrict foreign directory access', 'Tenant isolation', 'medium', 'ella', 'directory', 'read', 'deny'],
  ['C-11', 'Require report ownership for editor exports', 'Resource ownership', 'medium', 'noor', 'report', 'export', 'deny'],
  ['C-12', 'Require ownership for Acme invoice updates', 'Resource ownership', 'medium', 'noor', 'invoice', 'update', 'allow'],
  ['C-13', 'Restrict analyst updates to invoices', 'Role boundaries', 'medium', 'miles', 'invoice', 'update', 'deny'],
  ['C-14', 'Restrict approval by editors', 'Role boundaries', 'high', 'leo', 'nw-invoice', 'approve', 'deny'],
  ['C-15', 'Require ownership for directory maintenance', 'Resource ownership', 'medium', 'zoe', 'directory', 'update', 'allow'],
  ['C-16', 'Allow Northwind report ownership access', 'Access policy', 'low', 'leo', 'nw-report', 'read', 'allow'],
].map(([id, name, category, severity, identity, resource, action, expected]) => ({
  id, name, category, severity, identity, resource, action, expected,
}));

export function runContracts(rules) {
  return contracts.map((contract) => {
    const evaluation = evaluate(rules, contract);
    return { ...contract, actual: evaluation.decision, passed: evaluation.decision === contract.expected, evaluation };
  });
}
