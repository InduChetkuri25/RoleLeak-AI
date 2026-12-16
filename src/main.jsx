import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownToLine, ArrowRight, ArrowUpRight,
  Bell, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, Code2,
  FileCheck2, FlaskConical, Fingerprint, GitBranch, Grid2X2, History,
  LayoutDashboard, ListChecks, Menu, Plus, RefreshCw, Search, Shield, ShieldAlert,
  ShieldCheck, SlidersHorizontal, TriangleAlert, X,
} from 'lucide-react';
import { evaluate } from '../server/model.js';
import './style.css';

const browserDemo = import.meta.env.MODE === 'pages';

const navGroups = [
  { name: 'WORKSPACE', links: [{ id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'activity', label: 'Activity log', icon: Activity }] },
  { name: 'AUTHORIZATION', links: [{ id: 'policies', label: 'Policy studio', icon: SlidersHorizontal }, { id: 'simulator', label: 'Policy simulator', icon: FlaskConical }, { id: 'matrix', label: 'Permission matrix', icon: Grid2X2 }] },
  { name: 'ASSURANCE', links: [{ id: 'checks', label: 'Policy checks', icon: ListChecks }, { id: 'findings', label: 'Findings', icon: ShieldAlert }] },
];
const destinations = navGroups.flatMap(({ links }) => links);
const severity = ['Critical', 'High', 'Medium', 'Low'];
const colors = { Critical: '#fb6a84', High: '#fb9470', Medium: '#efbf69', Low: '#58beef' };
const getPage = () => destinations.find(({ id }) => id === location.hash.slice(1))?.id || 'overview';
const formatTime = (time) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time));
const percentage = (numerator, denominator) => denominator ? Math.round(numerator / denominator * 100) : 0;
const titleCase = (value) => value[0].toUpperCase() + value.slice(1);

async function api(path, body) {
  if (browserDemo) {
    const { browserRequest } = await import('./browser-workspace.js');
    return browserRequest(path, body);
  }
  const res = await fetch('/api' + path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

function download(name, payload) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function IconButton({ icon: Icon, label, onClick }) {
  return <button className="icon-button" type="button" title={label} aria-label={label} onClick={onClick}><Icon size={18} /></button>;
}

function Pill({ tone = 'neutral', children }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={`panel ${className}`}>
    <header className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>
    {children}
  </section>;
}

function PageTitle({ title, description, children }) {
  return <div className="page-title"><div><h1>{title}</h1><p>{description}</p></div><div className="page-actions">{children}</div></div>;
}

function Select({ label, value, onChange, options, disabled = false }) {
  return <label className="field"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
    {options.map((item) => typeof item === 'string'
      ? <option key={item} value={item}>{item === '*' ? 'Any' : titleCase(item)}</option>
      : <option key={item.value} value={item.value}>{item.label}</option>)}
  </select></label>;
}

function SideNav({ page, findings, open, close }) {
  return <>
    {open && <button className="drawer-overlay" aria-label="Close navigation" onClick={close} />}
    <aside className={`sidebar ${open ? 'drawer-open' : ''}`}>
      <a className="brand" href="#overview" onClick={close}><span className="brand-icon"><Fingerprint size={22} strokeWidth={2.2} /></span><span>RoleLeak<span className="brand-accent"> AI</span><small>Authorization Intelligence</small></span></a>
      <div className="workspace"><span className="workspace-icon"><Shield size={17} /></span><span><strong>Acme Workspace</strong><small>Synthetic demo project</small></span></div>
      <nav aria-label="Workspace navigation">{navGroups.map((group) => <div className="nav-group" key={group.name}>
        <p>{group.name}</p>
        {group.links.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`} className={page === id ? 'selected' : ''} aria-current={page === id ? 'page' : undefined} onClick={close}>
          <Icon size={17} /><span>{label}</span>{id === 'findings' && findings > 0 && <b className="nav-count">{findings}</b>}
        </a>)}
      </div>)}</nav>
      <div className="sidebar-footer"><div className="status-line"><span className="dot teal" /> Local policy engine</div><div className="profile"><span className="avatar">AC</span><div><strong>Acme Workspace</strong><small>Model reviewer</small></div></div></div>
    </aside>
  </>;
}

function Topbar({ page, openNav, openSearch, openActivity }) {
  return <header className="topbar">
    <div className="breadcrumbs"><div className="mobile-only"><IconButton icon={Menu} label="Open navigation" onClick={openNav} /></div><span>Workspace</span><ChevronRight size={14} /><strong>{destinations.find(({ id }) => id === page).label}</strong></div>
    <div className="top-actions"><button className="top-search" onClick={openSearch}><Search size={16} /><span>Search workspace</span><kbd>Ctrl K</kbd></button>
      <span className="top-divider" /><IconButton icon={Bell} label="View workspace activity" onClick={openActivity} /><span className="avatar top-avatar">AC</span>
    </div>
  </header>;
}

function SearchDialog({ close, navigate }) {
  const [query, setQuery] = useState('');
  const results = destinations.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));
  return <div className="modal-background" onClick={close}><div className="search-dialog panel" role="dialog" aria-modal="true" aria-label="Search workspace" onClick={(event) => event.stopPropagation()}>
    <div className="search-field"><Search size={20} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a workspace page…" aria-label="Search pages" onKeyDown={(event) => {
      if (event.key === 'Enter' && results[0]) navigate(results[0].id);
    }} /><IconButton icon={X} label="Close search" onClick={close} /></div>
    <div className="search-results">{results.length ? results.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)}><Icon size={17} />{label}<ArrowRight size={15} /></button>) : <p>No matching pages.</p>}</div>
  </div></div>;
}

function StatCard({ label, value, note, icon: Icon, tone, href }) {
  return <a className="stat-card panel" href={href}><span className={`stat-icon ${tone}`}><Icon size={19} /></span><ArrowUpRight className="stat-arrow" size={17} />
    <span className="stat-label">{label}</span><strong>{value}</strong><span className="stat-note">{note}</span>
  </a>;
}

function CheckChart({ results }) {
  const [focus, setFocus] = useState(null);
  const categories = [...new Set(results.map((item) => item.category))];
  const groups = categories.map((name) => {
    const items = results.filter((item) => item.category === name);
    const passed = items.filter((item) => item.passed).length;
    return { name, passed, failed: items.length - passed };
  });
  const max = Math.max(4, Math.ceil(Math.max(...groups.map(({ passed, failed }) => Math.max(passed, failed))) / 4) * 4);
  if (!results.length) return <p className="empty">Run policy checks to see results by category.</p>;
  return <div className="check-chart">
    <div className="chart-legend"><span><i className="dot teal" /> Passed</span><span><i className="dot coral" /> Failed</span></div>
    <div className="chart">
      <div className="chart-ticks">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{max * tick / 4}</span>)}</div>
      <div className="chart-body"><div className="chart-grid" aria-hidden="true">{[4, 3, 2, 1, 0].map((tick) => <i key={tick} />)}</div>
      <div className="chart-columns">{groups.map(({ name, passed, failed }) => <button key={name} type="button" className={`chart-column ${focus === name ? 'chart-focused' : ''}`} aria-pressed={focus === name} aria-label={`${name}: ${passed} passed, ${failed} failed`} onClick={() => setFocus(focus === name ? null : name)}>
        {focus === name && <span className="chart-detail">{passed} passed · {failed} failed</span>}
        <span className="bars"><i className="bar passed" style={{ height: `${passed / max * 100}%` }} /><i className="bar failed" style={{ height: `${failed / max * 100}%` }} /></span>
        <span className="chart-label">{name}</span>
      </button>)}</div></div>
    </div>
  </div>;
}

function Distribution({ findings }) {
  const counts = severity.map((label) => ({ label, count: findings.filter((item) => item.severity === label.toLowerCase()).length }));
  let previous = 0;
  const stops = counts.flatMap(({ label, count }) => {
    if (!count) return [];
    const start = previous;
    previous += count / findings.length * 100;
    return `${colors[label]} ${start}% ${previous}%`;
  });
  const fill = stops.length ? `conic-gradient(${stops.join(',')})` : '#262f3e';
  return <div className="distribution"><div className="ring" style={{ background: fill }}><div><strong>{findings.length}</strong><span>Findings</span></div></div>
    <div className="severity-list">{counts.map(({ label, count }) => <div key={label}><span><i className="dot" style={{ background: colors[label] }} />{label}</span><b>{count}</b></div>)}</div></div>;
}

function ResultTable({ results, details = true }) {
  const [selected, setSelected] = useState(null);
  if (!results.length) return <p className="empty">No results match this view.</p>;
  return <div className="table-scroll result-table"><table><thead><tr><th>Check</th><th>Category</th><th>Severity</th><th>Result</th>{details && <th><span className="sr-only">Details</span></th>}</tr></thead>
    <tbody>{results.map((row) => <React.Fragment key={row.id}><tr>
      <td><strong>{row.name}</strong><small>{row.id}</small></td><td>{row.category}</td>
      <td><Pill tone={row.severity}>{titleCase(row.severity)}</Pill></td>
      <td><Pill tone={row.passed ? 'success' : 'failure'}>{row.passed ? <CircleCheck size={13} /> : <CircleAlert size={13} />}{row.passed ? 'Passed' : 'Failed'}</Pill></td>
      {details && <td><button className="icon-button row-button" aria-label={`Details for ${row.name}`} aria-expanded={selected === row.id} onClick={() => setSelected(selected === row.id ? null : row.id)}>{selected === row.id ? <ChevronDown size={17} /> : <ChevronRight size={17} />}</button></td>}
    </tr>{details && selected === row.id && <tr><td colSpan={5} className="result-details"><p><strong>Expected {titleCase(row.expected)}</strong> · Evaluated {titleCase(row.actual)}</p><p>{row.evaluation.reason}</p><p>Evidence comes from the synthetic policy model.</p></td></tr>}</React.Fragment>)}</tbody></table></div>;
}

function Overview({ data, run, running }) {
  const results = data.latest?.results || [];
  const findings = results.filter((item) => !item.passed);
  const passed = results.length - findings.length;
  return <>
    <PageTitle title="Authorization overview" description="Track policy health, decision checks, and access gaps across your workspace.">
      <button className="button secondary" disabled={!data.latest} onClick={() => download(`roleleak-v${data.version.id}-report.json`, data.latest)}><ArrowDownToLine size={16} /> Export report</button>
      <button className="button primary" disabled={running} onClick={run}><FlaskConical size={17} /> {running ? 'Running checks…' : 'Run policy checks'}</button>
    </PageTitle>
    <div className="model-banner"><span className="model-icon"><ShieldCheck size={23} /></span><div><strong>Synthetic model</strong><p>{browserDemo ? 'Fictional data and policy revisions stay in this browser.' : 'Decisions and checks run against fictional identities and resources.'}</p></div><Pill tone="success"><span className="dot teal" /> Local simulation</Pill></div>
    <div className="stats">
      <StatCard label="Policy rules" value={data.version.rules.length} note={`Active policy version v${data.version.id}`} icon={FileCheck2} tone="aqua" href="#policies" />
      <StatCard label="Checks executed" value={results.length} note={`${data.contractCount} contracts in the suite`} icon={ListChecks} tone="blue" href="#checks" />
      <StatCard label="Pass rate" value={results.length ? `${percentage(passed, results.length)}%` : '—'} note={`${passed} checks passed`} icon={ShieldCheck} tone="green" href="#checks" />
      <StatCard label="Open findings" value={findings.length} note={`${findings.filter((item) => item.severity === 'high' || item.severity === 'critical').length} high or critical priority`} icon={TriangleAlert} tone="orange" href="#findings" />
    </div>
    <div className="dashboard-grid">
      <Panel title="Policy check results" subtitle="Latest run by authorization category" action={<Pill><GitBranch size={13} /> Version {data.version.id}</Pill>}>
        <CheckChart results={results} />
      </Panel>
      <Panel title="Findings by severity" subtitle="Open simulated policy mismatches" action={<a className="icon-button inline-link" href="#findings" aria-label="View findings"><ArrowUpRight size={17} /></a>}>
        <Distribution findings={findings} />
      </Panel>
    </div>
    <Panel title="Recent findings" subtitle="Policy decisions that differed from the expected result" action={<a className="inline-link" href="#findings">View all findings <ArrowRight size={15} /></a>}>
      <ResultTable results={findings.slice(0, 4)} />
    </Panel>
    {data.latest && <p className="content-footnote"><span className="dot teal" /> Last evaluated {formatTime(data.latest.createdAt)}</p>}
  </>;
}

function PolicyStudio({ data, refresh, notify }) {
  const [rules, setRules] = useState(data.version.rules);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('form');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(rules) !== JSON.stringify(data.version.rules) || view === 'json';
  const rule = rules.find((item) => item.id === selected);
  const change = (patch) => setRules((items) => items.map((item) => item.id === selected ? { ...item, ...patch } : item));
  const create = () => {
    const id = crypto.randomUUID();
    setRules((items) => [...items, { id, name: 'New policy rule', role: '*', resource: '*', action: 'read', effect: 'deny', sameTenant: true, ownerOnly: false, department: '*' }]);
    setSelected(id);
  };
  const readCode = () => {
    const result = JSON.parse(code);
    if (!Array.isArray(result)) throw new Error('Enter a JSON array of policy rules.');
    return result;
  };
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = await api('/policies', { baseVersion: data.version.id, rules: view === 'json' ? readCode() : rules });
      await refresh();
      notify(`Saved policy version v${saved.id}.`);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  };
  const switchView = () => {
    setError('');
    if (view === 'form') {
      setCode(JSON.stringify(rules, null, 2));
      setView('json');
    } else {
      try {
        const incoming = readCode();
        if (incoming.some((item) => !item || typeof item.id !== 'string' || typeof item.name !== 'string')) throw new Error('Each rule needs a string ID and name.');
        setRules(incoming);
        setSelected(null);
        setView('form');
      } catch (error) {
        setError(error.message);
      }
    }
  };
  return <>
    <PageTitle title="Policy studio" description="Edit scoped access rules and store each revision as a policy version.">
      <button className="button secondary" onClick={switchView}><Code2 size={16} />{view === 'form' ? 'Edit JSON' : 'Visual editor'}</button>
      <button className="button primary" onClick={save} disabled={!dirty || busy}><Check size={17} />{busy ? 'Saving…' : 'Save new version'}</button>
    </PageTitle>
    {error && <div className="feedback error" role="alert">{error}</div>}
    {view === 'json' ? <Panel title="Policy JSON" subtitle={`Editing from version v${data.version.id}`}><div className="panel-pad"><textarea className="code-editor" spellCheck={false} aria-label="Policy JSON" value={code} onChange={(event) => setCode(event.target.value)} /></div></Panel> :
      <div className="split-layout">
        <Panel title="Policy rules" subtitle={`Version v${data.version.id} · ${rules.length} rules`} action={<button className="button secondary compact" onClick={create}><Plus size={16} /> Add rule</button>}>
          <div className="rule-list">{rules.map((item) => <button key={item.id} className={selected === item.id ? 'active' : ''} onClick={() => setSelected(item.id)}>
            <span><strong>{item.name}</strong><small>{item.role === '*' ? 'Any role' : item.role} · {item.resource === '*' ? 'Any resource' : item.resource}</small></span>
            <Pill tone={item.effect === 'allow' ? 'success' : 'failure'}>{titleCase(item.effect)}</Pill>
          </button>)}</div>{!rules.length && <p className="empty">No rules in this revision.</p>}
        </Panel>
        <Panel title={rule ? 'Edit rule' : 'Rule details'} subtitle="Conditions must all match for a rule to apply.">
          {rule ? <div className="panel-pad editor">
            <label className="field"><span>Rule name</span><input value={rule.name} maxLength={100} onChange={(event) => change({ name: event.target.value })} /></label>
            <div className="field-grid">
              <Select label="Effect" value={rule.effect} options={['allow', 'deny']} onChange={(effect) => change({ effect })} />
              <Select label="Role" value={rule.role} options={['*', ...data.roles]} onChange={(role) => change({ role })} />
              <Select label="Resource type" value={rule.resource} options={['*', ...data.resourceTypes]} onChange={(resource) => change({ resource })} />
              <Select label="Action" value={rule.action} options={['*', ...data.actions]} onChange={(action) => change({ action })} />
              <Select label="Department" value={rule.department} options={['*', 'Finance', 'Operations']} onChange={(department) => change({ department })} />
            </div>
            <label className="checkbox"><input type="checkbox" checked={Boolean(rule.sameTenant)} onChange={(event) => change({ sameTenant: event.target.checked })} /> Require the same tenant</label>
            <label className="checkbox"><input type="checkbox" checked={Boolean(rule.ownerOnly)} onChange={(event) => change({ ownerOnly: event.target.checked })} /> Require resource ownership</label>
            <button className="button danger compact" onClick={() => { setRules((items) => items.filter((item) => item.id !== selected)); setSelected(null); }}>Remove rule from draft</button>
          </div> : <p className="empty">Select a rule to view or edit its conditions.</p>}
        </Panel>
      </div>}
  </>;
}

function Simulator({ data, notify }) {
  const [form, setForm] = useState({ identity: 'miles', resource: 'report', action: 'read', version: data.version.id });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const update = (key) => (value) => setForm((current) => ({ ...current, [key]: key === 'version' ? Number(value) : value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try { setResult(await api('/simulate', form)); }
    catch (error) { notify(error.message, true); }
    finally { setBusy(false); }
  };
  return <>
    <PageTitle title="Policy simulator" description="Evaluate a proposed decision and inspect which rules matched." />
    <div className="split-layout">
      <Panel title="Evaluation inputs" subtitle="Choose an identity, resource, action, and policy version.">
        <form className="panel-pad editor" onSubmit={submit}>
          <Select label="Identity" value={form.identity} options={data.identities.map(({ id, name, role }) => ({ value: id, label: `${name} · ${role}` }))} onChange={update('identity')} />
          <Select label="Resource" value={form.resource} options={data.resources.map(({ id, name }) => ({ value: id, label: name }))} onChange={update('resource')} />
          <div className="field-grid"><Select label="Action" value={form.action} options={data.actions} onChange={update('action')} />
            <Select label="Version" value={form.version} options={data.versions.map(({ id }) => ({ value: id, label: `Version v${id}` }))} onChange={update('version')} /></div>
          <button className="button primary" disabled={busy}><FlaskConical size={17} />{busy ? 'Evaluating…' : 'Evaluate decision'}</button>
        </form>
      </Panel>
      <Panel title="Decision trace" subtitle={result ? `Evaluated on v${result.version}` : 'Rule and condition outcomes appear after evaluation.'}>
        {result ? <div className="panel-pad trace"><div className="trace-summary">
          <Pill tone={result.decision === 'allow' ? 'success' : 'failure'}>{titleCase(result.decision)}</Pill><span>{result.reason}</span>
        </div>{result.conflict && <p className="feedback error">Allow and deny both matched. Explicit deny took precedence.</p>}
        {result.trace.map((rule) => <details key={rule.id}><summary><span>{rule.name}</span><span className={rule.matched ? 'accent-text' : 'muted'}>{rule.matched ? 'Matched' : 'Excluded'}</span></summary>
          <div className="trace-conditions">{rule.conditions.map(({ label, passed }) => <div key={label}>{passed ? <Check size={14} /> : <X size={14} />}{label}</div>)}</div></details>)}
        </div> : <p className="empty">Run an evaluation to inspect the decision.</p>}
      </Panel>
    </div>
  </>;
}

function Matrix({ data }) {
  const [action, setAction] = useState('read');
  return <><PageTitle title="Permission matrix" description="Compare access decisions across fictional identities and resources." />
    <Panel title="Evaluated access" subtitle={`Policy version v${data.version.id}`} action={<Select label="Action" value={action} options={data.actions} onChange={setAction} />}>
      <div className="table-scroll"><table><thead><tr><th>Identity</th>{data.resources.map(({ id, name }) => <th key={id}>{name}</th>)}</tr></thead>
      <tbody>{data.identities.map((identity) => <tr key={identity.id}><td><strong>{identity.name}</strong><small>{identity.role} · {identity.tenant}</small></td>
        {data.resources.map((resource) => {
          const { decision, reason } = evaluate(data.version.rules, { identity: identity.id, resource: resource.id, action });
          return <td key={resource.id} title={reason}><Pill tone={decision === 'allow' ? 'success' : 'neutral'}>{titleCase(decision)}</Pill></td>;
        })}</tr>)}</tbody></table></div>
    </Panel>
  </>;
}

function Checks({ data, run, running, findingsOnly = false }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const all = (data.latest?.results || []).filter((item) => !findingsOnly || !item.passed);
  const results = all.filter((item) => {
    const matchesFilter = filter === 'all' || (findingsOnly ? item.severity === filter : item.passed === (filter === 'passed'));
    return matchesFilter && `${item.name} ${item.category} ${item.id}`.toLowerCase().includes(query.toLowerCase());
  });
  return <><PageTitle title={findingsOnly ? 'Findings' : 'Policy checks'} description={findingsOnly ? 'Review authorization mismatches recorded by the local model.' : 'Compare evaluated decisions against the workspace’s expected access contracts.'}>
    <button className="button secondary" disabled={!data.latest} onClick={() => download(findingsOnly ? 'roleleak-findings.json' : 'roleleak-checks.json', { version: data.version.id, results })}><ArrowDownToLine size={16} /> Export results</button>
    <button className="button primary" disabled={running} onClick={run}><FlaskConical size={17} />{running ? 'Running checks…' : 'Run policy checks'}</button>
  </PageTitle>
  <Panel title={findingsOnly ? 'Open simulated findings' : 'Latest check run'} subtitle={data.latest ? formatTime(data.latest.createdAt) : 'No checks have run for this version.'} action={<Pill><GitBranch size={13} /> Version {data.version.id}</Pill>}>
    <div className="table-filters"><label className="filter-search"><Search size={16} /><input placeholder="Search results…" aria-label="Search results" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <Select label={findingsOnly ? 'Severity' : 'Result'} value={filter} onChange={setFilter} options={findingsOnly ? ['all', ...severity.map((item) => item.toLowerCase())] : ['all', 'passed', 'failed']} /></div>
    <ResultTable results={results} />
  </Panel></>;
}

function ActivityPage({ data }) {
  const items = [
    ...data.versions.map(({ id, createdAt }) => ({ id: `v-${id}`, time: createdAt, title: `Policy version v${id} saved`, detail: 'Authorization rules stored as a versioned snapshot.', icon: GitBranch })),
    ...data.history.map(({ id, version, createdAt, total, passed }) => ({ id: `r-${id}`, time: createdAt, title: `Policy checks completed on v${version}`, detail: `${passed} of ${total} checks passed.`, icon: CircleCheck })),
  ].sort((first, second) => second.time.localeCompare(first.time));
  return <><PageTitle title="Activity log" description="Review recent policy revisions and completed check runs." />
    <Panel title="Workspace activity" subtitle="Most recent stored events" action={<History size={19} className="muted" />}>
      <div className="activity-list">{items.map(({ id, time, title, detail, icon: Icon }) => <div key={id}><span className="stat-icon aqua"><Icon size={18} /></span><span><strong>{title}</strong><small>{detail}</small></span><time dateTime={time}>{formatTime(time)}</time></div>)}</div>
    </Panel>
  </>;
}

function App() {
  const [page, setPage] = useState(getPage);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const refresh = useCallback(async () => {
    const workspace = await api('/workspace');
    setData(workspace);
    setLoadError('');
  }, []);
  const load = useCallback(() => refresh().catch((error) => setLoadError(error.message)), [refresh]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const update = () => { setPage(getPage()); setDrawerOpen(false); window.scrollTo(0, 0); };
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (event.key === 'Escape') { setSearchOpen(false); setDrawerOpen(false); }
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('hashchange', update); window.removeEventListener('keydown', onKey); };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  const notify = (message, error = false) => setToast({ message, error });
  const navigate = (id) => { location.hash = id; setSearchOpen(false); };
  const run = async () => {
    setRunning(true);
    try {
      const result = await api('/checks', {});
      await refresh();
      const passed = result.results.filter((item) => item.passed).length;
      notify(`${passed} of ${result.results.length} policy checks passed.`);
    } catch (error) { notify(error.message, true); }
    finally { setRunning(false); }
  };
  const findingCount = data?.latest?.results.filter((item) => !item.passed).length || 0;
  return <div className="shell">
    <SideNav page={page} findings={findingCount} open={drawerOpen} close={() => setDrawerOpen(false)} />
    <div className="main-shell"><Topbar page={page} openNav={() => setDrawerOpen(true)} openSearch={() => setSearchOpen(true)} openActivity={() => navigate('activity')} />
      <main className="content" id="main-content">
        {loadError && <div className="feedback error" role="alert">{loadError}<button className="button secondary compact" onClick={load}><RefreshCw size={14} /> Retry</button></div>}
        {!data && !loadError && <p className="empty" role="status">Loading the workspace…</p>}
        {data && <>
          {page === 'overview' && <Overview data={data} run={run} running={running} />}
          {page === 'policies' && <PolicyStudio key={data.version.id} data={data} refresh={refresh} notify={notify} />}
          {page === 'simulator' && <Simulator data={data} notify={notify} />}
          {page === 'matrix' && <Matrix data={data} />}
          {page === 'checks' && <Checks key="checks" data={data} run={run} running={running} />}
          {page === 'findings' && <Checks key="findings" data={data} run={run} running={running} findingsOnly />}
          {page === 'activity' && <ActivityPage data={data} />}
        </>}
      </main>
    </div>
    {searchOpen && <SearchDialog close={() => setSearchOpen(false)} navigate={navigate} />}
    {toast && <div className={`toast ${toast.error ? 'error' : ''}`} role={toast.error ? 'alert' : 'status'}>{toast.error ? <CircleAlert size={19} /> : <CircleCheck size={19} />}<span>{toast.message}</span><IconButton icon={X} label="Dismiss message" onClick={() => setToast(null)} /></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
