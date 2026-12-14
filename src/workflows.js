const SLA_HOURS = {
  P1: 4,
  P2: 24,
  P3: 72
};

const VALID_TICKET_STATUSES = ['Intake', 'Triaged', 'In Progress', 'UAT', 'Done'];

function needsCpqReview(opp) {
  return opp.discountPct > 20 || opp.fleetSize >= 100 || Boolean(opp.customIntegration);
}

function pickAvailableEngineer(engineers) {
  return [...engineers].sort((a, b) => {
    const utilA = a.bookedHrs / a.weeklyCapacityHrs;
    const utilB = b.bookedHrs / b.weeklyCapacityHrs;
    return utilA - utilB;
  })[0];
}

function postSlack(db, channel, message) {
  db.counters.slack += 1;
  const entry = {
    id: `SLK-${db.counters.slack}`,
    channel,
    message,
    timestamp: new Date().toISOString()
  };
  db.slackFeed.unshift(entry);
  return entry;
}

function ingestSalesforceOpportunity(db, payload) {
  const account = String(payload.account || '').trim();
  if (!account) {
    throw new Error('Account name is required');
  }

  db.counters.opp += 1;
  const opp = {
    id: `OPP-${db.counters.opp}`,
    account,
    stage: payload.stage || 'Technical Evaluation',
    arr: Number(payload.arr) || 50000,
    fleetSize: Number(payload.fleetSize) || 25,
    discountPct: Number(payload.discountPct) || 0,
    customIntegration: Boolean(payload.customIntegration),
    owner: String(payload.owner || 'AE Team').trim(),
    cpqReviewRequired: false,
    cpqApproved: true
  };

  opp.cpqReviewRequired = needsCpqReview(opp);
  opp.cpqApproved = !opp.cpqReviewRequired;
  db.opportunities.unshift(opp);

  const result = { opportunity: opp, jiraTicket: null, scoroAllocation: null };

  // Auto-create Jira ticket + Scoro allocation once deal reaches technical stages
  if (opp.stage === 'Technical Evaluation' || opp.stage === 'Proposal / CPQ') {
    const engineer = pickAvailableEngineer(db.engineers);
    const priority = opp.arr >= 150000 || opp.customIntegration ? 'P1' : opp.arr >= 75000 ? 'P2' : 'P3';
    const estimatedHrs = opp.customIntegration ? 12 : 6;

    db.counters.jira += 1;
    const ticket = {
      key: `SE-${db.counters.jira}`,
      opportunityId: opp.id,
      account: opp.account,
      summary: opp.stage === 'Proposal / CPQ'
        ? `CPQ technical sign-off for ${opp.account} (${opp.fleetSize} units)`
        : `Technical scoping & demo prep for ${opp.account}`,
      type: opp.stage === 'Proposal / CPQ' ? 'CPQ Review' : 'POC / Scoping',
      priority,
      status: 'Intake',
      assigneeId: engineer.id,
      assigneeName: engineer.name,
      slaHours: SLA_HOURS[priority],
      createdAt: new Date().toISOString(),
      slaBreached: false
    };
    db.jiraTickets.unshift(ticket);
    result.jiraTicket = ticket;

    db.counters.scoro += 1;
    const allocation = {
      id: `SC-${db.counters.scoro}`,
      opportunityId: opp.id,
      jiraKey: ticket.key,
      account: opp.account,
      engineerId: engineer.id,
      engineerName: engineer.name,
      estimatedHrs,
      loggedHrs: 0,
      status: 'Active'
    };
    db.scoroAllocations.unshift(allocation);
    engineer.bookedHrs += estimatedHrs;
    result.scoroAllocation = allocation;

    postSlack(
      db,
      '#se-ops-alerts',
      `[${ticket.key}] New ${priority} SE ticket for ${opp.account} ($${opp.arr.toLocaleString()} ARR) assigned to ${engineer.name}`
    );

    if (opp.cpqReviewRequired) {
      postSlack(
        db,
        '#deal-desk-cpq',
        `[${opp.id}] ${opp.account} requires CPQ tech review (discount: ${opp.discountPct}%, fleet: ${opp.fleetSize})`
      );
    }
  }

  return result;
}

function updateTicketStatus(db, key, nextStatus) {
  if (!VALID_TICKET_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid status: ${nextStatus}`);
  }

  const ticket = db.jiraTickets.find(t => t.key === key);
  if (!ticket) {
    throw new Error(`Ticket ${key} not found`);
  }

  const prev = ticket.status;
  ticket.status = nextStatus;

  if (nextStatus === 'Done') {
    ticket.slaBreached = false;
    const alloc = db.scoroAllocations.find(a => a.jiraKey === key);
    if (alloc && alloc.status !== 'Completed') {
      alloc.status = 'Completed';
      alloc.loggedHrs = alloc.estimatedHrs;
      const eng = db.engineers.find(e => e.id === alloc.engineerId);
      if (eng) {
        eng.bookedHrs = Math.max(0, eng.bookedHrs - alloc.estimatedHrs);
      }
    }
    const opp = db.opportunities.find(o => o.id === ticket.opportunityId);
    if (opp && opp.cpqReviewRequired) {
      opp.cpqApproved = true;
    }
  }

  postSlack(db, '#se-ops-alerts', `[${ticket.key}] Moved from ${prev} -> ${nextStatus}`);
  return ticket;
}

function runSlaAudit(db, nowMs = Date.now()) {
  const breached = [];

  for (const ticket of db.jiraTickets) {
    if (ticket.status === 'Done') {
      ticket.slaBreached = false;
      continue;
    }
    const ageHours = (nowMs - new Date(ticket.createdAt).getTime()) / (60 * 60 * 1000);
    if (ageHours > ticket.slaHours) {
      if (!ticket.slaBreached) {
        postSlack(
          db,
          '#se-escalations',
          `SLA BREACH: [${ticket.key}] ${ticket.account} open ${ageHours.toFixed(1)}h (limit ${ticket.slaHours}h) - owner: ${ticket.assigneeName}`
        );
      }
      ticket.slaBreached = true;
      breached.push(ticket);
    }
  }

  return breached;
}

function createAccessRequest(db, payload) {
  const requester = String(payload.requester || '').trim();
  const tool = String(payload.tool || '').trim();
  if (!requester || !tool) {
    throw new Error('Requester and tool are required');
  }

  db.counters.access += 1;
  const req = {
    id: `ACC-${db.counters.access}`,
    requester,
    team: String(payload.team || 'Solutions Engineering').trim(),
    tool,
    requestType: String(payload.requestType || 'Standard Access').trim(),
    justification: String(payload.justification || '').trim(),
    status: 'Pending',
    createdAt: new Date().toISOString()
  };

  db.accessRequests.unshift(req);
  postSlack(db, '#it-tool-access', `[${req.id}] ${req.requester} requested ${req.requestType} for ${req.tool}`);
  return req;
}

function decideAccessRequest(db, id, decision, approver = 'Ops Manager') {
  if (decision !== 'Approved' && decision !== 'Rejected') {
    throw new Error('Decision must be Approved or Rejected');
  }

  const req = db.accessRequests.find(r => r.id === id);
  if (!req) {
    throw new Error(`Access request ${id} not found`);
  }

  req.status = decision;
  req.approvedBy = approver;
  req.decidedAt = new Date().toISOString();

  postSlack(db, '#it-tool-access', `[${req.id}] ${decision} by ${approver} (${req.requester} - ${req.tool})`);
  return req;
}

module.exports = {
  SLA_HOURS,
  VALID_TICKET_STATUSES,
  needsCpqReview,
  pickAvailableEngineer,
  ingestSalesforceOpportunity,
  updateTicketStatus,
  runSlaAudit,
  createAccessRequest,
  decideAccessRequest
};
