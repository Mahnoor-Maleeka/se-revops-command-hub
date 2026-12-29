const STATUSES = ['Intake', 'Triaged', 'In Progress', 'UAT', 'Done'];
let state = null;

const USE_LOCAL_ENGINE =
  location.hostname.endsWith('github.io') || location.protocol === 'file:';

async function api(path, options = {}) {
  if (USE_LOCAL_ENGINE && window.RevOpsLocalEngine) {
    return window.RevOpsLocalEngine.handle(path, options);
  }
  try {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && window.RevOpsLocalEngine) {
      return window.RevOpsLocalEngine.handle(path, options);
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  } catch (err) {
    if (window.RevOpsLocalEngine) {
      return window.RevOpsLocalEngine.handle(path, options);
    }
    throw err;
  }
}

async function refresh() {
  state = await api('/api/state');
  render();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function render() {
  renderKpis();
  renderCapacity();
  renderJiraTable();
  renderAccessRequests();
  renderSlackFeed();
}

function renderKpis() {
  const m = state.metrics;
  const items = [
    { label: 'Open SE Tickets', value: m.openTicketsCount },
    { label: 'SLA Compliance', value: `${m.slaCompliancePct}%`, warn: m.slaCompliancePct < 90 },
    { label: 'Pending CPQ Reviews', value: m.pendingCpqReviews },
    { label: 'Pending Access Requests', value: m.pendingAccessRequests },
    { label: 'Active Pipeline ARR', value: `$${Math.round(m.totalPipelineArr / 1000)}k` }
  ];

  document.getElementById('kpiRow').innerHTML = items.map(item => `
    <div class="kpi-card">
      <div class="kpi-label">${item.label}</div>
      <div class="kpi-value ${item.warn ? 'kpi-warn' : ''}">${item.value}</div>
    </div>
  `).join('');
}

function renderCapacity() {
  const rows = state.metrics.teamUtilization;
  document.getElementById('capacityList').innerHTML = rows.map(eng => `
    <div class="capacity-row">
      <div class="capacity-meta">
        <strong>${escapeHtml(eng.name)} <span class="access-meta">(${escapeHtml(eng.region)})</span></strong>
        <span>${eng.bookedHrs}h / ${eng.weeklyCapacityHrs}h (${eng.utilizationPct}%)</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill ${eng.utilizationPct >= 85 ? 'high' : ''}" style="width: ${Math.min(eng.utilizationPct, 100)}%"></div>
      </div>
    </div>
  `).join('');
}

function renderJiraTable() {
  const filter = document.getElementById('statusFilter').value;
  const tickets = state.jiraTickets.filter(t => filter === 'ALL' || t.status === filter);

  document.getElementById('jiraBody').innerHTML = tickets.map(t => {
    const prioClass = t.priority === 'P1' ? 'badge-p1' : t.priority === 'P2' ? 'badge-p2' : 'badge-p3';
    const slaBadge = t.status === 'Done'
      ? '<span class="badge badge-ok">Closed</span>'
      : t.slaBreached
        ? `<span class="badge badge-breach">Breached (${t.slaHours}h)</span>`
        : `<span class="badge badge-ok">Within ${t.slaHours}h</span>`;

    const options = STATUSES.map(s =>
      `<option value="${s}" ${s === t.status ? 'selected' : ''}>${s}</option>`
    ).join('');

    return `
      <tr>
        <td><strong>${escapeHtml(t.key)}</strong></td>
        <td>
          <div>${escapeHtml(t.account)}</div>
          <div class="access-meta">${escapeHtml(t.summary)}</div>
        </td>
        <td>${escapeHtml(t.type)}</td>
        <td><span class="badge ${prioClass}">${escapeHtml(t.priority)}</span></td>
        <td>${escapeHtml(t.assigneeName)}</td>
        <td>${slaBadge}</td>
        <td>
          <select class="status-select" data-key="${escapeHtml(t.key)}">${options}</select>
        </td>
      </tr>
    `;
  }).join('');

  document.querySelectorAll('.status-select').forEach(select => {
    select.addEventListener('change', async (e) => {
      await api(`/api/jira/${encodeURIComponent(e.target.dataset.key)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: e.target.value })
      });
      await refresh();
    });
  });
}

function renderAccessRequests() {
  document.getElementById('accessList').innerHTML = state.accessRequests.map(req => `
    <div class="access-item">
      <div>
        <strong>${escapeHtml(req.requester)}</strong> &middot; ${escapeHtml(req.tool)} (${escapeHtml(req.requestType)})
        <div class="access-meta">${escapeHtml(req.id)} &middot; Status: ${escapeHtml(req.status)}</div>
      </div>
      <div>
        ${req.status === 'Pending' ? `
          <button class="btn btn-sm btn-primary" data-access-id="${escapeHtml(req.id)}" data-decision="Approved">Approve</button>
          <button class="btn btn-sm" data-access-id="${escapeHtml(req.id)}" data-decision="Rejected">Reject</button>
        ` : `<span class="badge ${req.status === 'Approved' ? 'badge-ok' : 'badge-breach'}">${escapeHtml(req.status)}</span>`}
      </div>
    </div>
  `).join('');

  document.querySelectorAll('[data-access-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await api(`/api/access-requests/${encodeURIComponent(btn.dataset.accessId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: btn.dataset.decision })
      });
      await refresh();
    });
  });
}

function renderSlackFeed() {
  document.getElementById('slackList').innerHTML = state.slackFeed.slice(0, 15).map(item => `
    <div class="feed-item">
      <span class="feed-channel">${escapeHtml(item.channel)}</span>
      <span>${escapeHtml(item.message)}</span>
      <span class="feed-time">${new Date(item.timestamp).toLocaleString()}</span>
    </div>
  `).join('');
}

document.getElementById('sfForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  await api('/api/webhooks/salesforce', {
    method: 'POST',
    body: JSON.stringify({
      account: fd.get('account'),
      stage: fd.get('stage'),
      arr: Number(fd.get('arr')),
      fleetSize: Number(fd.get('fleetSize')),
      discountPct: Number(fd.get('discountPct')),
      customIntegration: fd.get('customIntegration') === 'on'
    })
  });
  e.target.reset();
  await refresh();
});

document.getElementById('accessForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  await api('/api/access-requests', {
    method: 'POST',
    body: JSON.stringify({
      requester: fd.get('requester'),
      tool: fd.get('tool'),
      requestType: fd.get('requestType')
    })
  });
  e.target.reset();
  await refresh();
});

document.getElementById('statusFilter').addEventListener('change', renderJiraTable);

document.getElementById('auditBtn').addEventListener('click', async () => {
  await api('/api/sla/audit', { method: 'POST' });
  await refresh();
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  await api('/api/reset', { method: 'POST' });
  await refresh();
});

refresh();
