(function () {
  var STORAGE_KEY = 'revops_demo_db_v1';
  var SLA_HOURS = { P1: 4, P2: 24, P3: 72 };
  var VALID_TICKET_STATUSES = ['Intake', 'Triaged', 'In Progress', 'UAT', 'Done'];

  function createSeedData() {
    var now = Date.now();
    var hour = 60 * 60 * 1000;
    return {
      engineers: [
        { id: 'se-1', name: 'Ayesha Khan', region: 'NA-East', weeklyCapacityHrs: 40, bookedHrs: 24 },
        { id: 'se-2', name: 'Bilal Ahmed', region: 'NA-West', weeklyCapacityHrs: 40, bookedHrs: 32 },
        { id: 'se-3', name: 'Sara Malik', region: 'EMEA', weeklyCapacityHrs: 40, bookedHrs: 18 }
      ],
      opportunities: [
        {
          id: 'OPP-4012',
          account: 'Apex Freight Logistics',
          stage: 'Technical Evaluation',
          arr: 185000,
          fleetSize: 240,
          discountPct: 15,
          customIntegration: true,
          owner: 'Jordan Ellis',
          cpqReviewRequired: true,
          cpqApproved: false
        },
        {
          id: 'OPP-4019',
          account: 'Summit Construction Group',
          stage: 'Proposal / CPQ',
          arr: 92000,
          fleetSize: 85,
          discountPct: 24,
          customIntegration: false,
          owner: 'Priya Nair',
          cpqReviewRequired: true,
          cpqApproved: false
        },
        {
          id: 'OPP-4025',
          account: 'Midwest Cold Chain',
          stage: 'Discovery',
          arr: 64000,
          fleetSize: 55,
          discountPct: 10,
          customIntegration: false,
          owner: 'Jordan Ellis',
          cpqReviewRequired: false,
          cpqApproved: true
        }
      ],
      jiraTickets: [
        {
          key: 'SE-101',
          opportunityId: 'OPP-4012',
          account: 'Apex Freight Logistics',
          summary: 'API & ELD integration scoping for 240-vehicle fleet',
          type: 'POC / Scoping',
          priority: 'P1',
          status: 'In Progress',
          assigneeId: 'se-1',
          assigneeName: 'Ayesha Khan',
          slaHours: 4,
          createdAt: new Date(now - 6 * hour).toISOString(),
          slaBreached: true
        },
        {
          key: 'SE-102',
          opportunityId: 'OPP-4019',
          account: 'Summit Construction Group',
          summary: 'CPQ discount & hardware bundle validation',
          type: 'CPQ Review',
          priority: 'P2',
          status: 'Triaged',
          assigneeId: 'se-3',
          assigneeName: 'Sara Malik',
          slaHours: 24,
          createdAt: new Date(now - 5 * hour).toISOString(),
          slaBreached: false
        }
      ],
      scoroAllocations: [
        {
          id: 'SC-201',
          opportunityId: 'OPP-4012',
          jiraKey: 'SE-101',
          account: 'Apex Freight Logistics',
          engineerId: 'se-1',
          engineerName: 'Ayesha Khan',
          estimatedHrs: 12,
          loggedHrs: 6,
          status: 'Active'
        },
        {
          id: 'SC-202',
          opportunityId: 'OPP-4019',
          jiraKey: 'SE-102',
          account: 'Summit Construction Group',
          engineerId: 'se-3',
          engineerName: 'Sara Malik',
          estimatedHrs: 6,
          loggedHrs: 2,
          status: 'Active'
        }
      ],
      accessRequests: [
        {
          id: 'ACC-301',
          requester: 'Hamza Tariq',
          team: 'Solutions Engineering',
          tool: 'Salesforce CPQ',
          requestType: 'Permission Set',
          justification: 'Needs quote approval visibility for enterprise renewals',
          status: 'Pending',
          createdAt: new Date(now - 3 * hour).toISOString()
        },
        {
          id: 'ACC-302',
          requester: 'Nadia Farooq',
          team: 'Sales Ops',
          tool: 'Jira',
          requestType: 'Project Admin',
          justification: 'Configure SE intake board filters and SLA dashboard',
          status: 'Approved',
          approvedBy: 'Ops Manager',
          createdAt: new Date(now - 18 * hour).toISOString()
        }
      ],
      slackFeed: [
        {
          id: 'SLK-1',
          channel: '#se-ops-alerts',
          message: '[SE-101] Apex Freight Logistics assigned to Ayesha Khan (P1 - 4h SLA)',
          timestamp: new Date(now - 6 * hour).toISOString()
        },
        {
          id: 'SLK-2',
          channel: '#deal-desk-cpq',
          message: '[OPP-4019] Summit Construction Group flagged for CPQ review (24% discount)',
          timestamp: new Date(now - 5 * hour).toISOString()
        }
      ],
      counters: { opp: 4025, jira: 102, scoro: 202, access: 302, slack: 2 }
    };
  }

  function loadDb() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore storage errors */ }
    var seed = createSeedData();
    saveDb(seed);
    return seed;
  }

  function saveDb(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) { /* ignore storage errors */ }
  }

  function needsCpqReview(opp) {
    return opp.discountPct > 20 || opp.fleetSize >= 100 || Boolean(opp.customIntegration);
  }

  function pickAvailableEngineer(engineers) {
    return engineers.slice().sort(function (a, b) {
      return (a.bookedHrs / a.weeklyCapacityHrs) - (b.bookedHrs / b.weeklyCapacityHrs);
    })[0];
  }

  function postSlack(db, channel, message) {
    db.counters.slack += 1;
    var entry = {
      id: 'SLK-' + db.counters.slack,
      channel: channel,
      message: message,
      timestamp: new Date().toISOString()
    };
    db.slackFeed.unshift(entry);
    return entry;
  }

  function calculateMetrics(db) {
    var openTickets = db.jiraTickets.filter(function (t) { return t.status !== 'Done'; });
    var breachedTickets = openTickets.filter(function (t) { return t.slaBreached; });
    var totalTickets = db.jiraTickets.length;
    var slaCompliancePct = totalTickets === 0
      ? 100
      : Math.round(((totalTickets - breachedTickets.length) / totalTickets) * 100);
    var pendingCpqReviews = db.opportunities.filter(function (o) {
      return o.cpqReviewRequired && !o.cpqApproved;
    }).length;
    var pendingAccessRequests = db.accessRequests.filter(function (r) {
      return r.status === 'Pending';
    }).length;
    var teamUtilization = db.engineers.map(function (e) {
      return {
        id: e.id,
        name: e.name,
        region: e.region,
        bookedHrs: e.bookedHrs,
        weeklyCapacityHrs: e.weeklyCapacityHrs,
        utilizationPct: Math.round((e.bookedHrs / e.weeklyCapacityHrs) * 100)
      };
    });
    var byStatus = {};
    db.jiraTickets.forEach(function (t) {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    });
    return {
      openTicketsCount: openTickets.length,
      breachedTicketsCount: breachedTickets.length,
      slaCompliancePct: slaCompliancePct,
      pendingCpqReviews: pendingCpqReviews,
      pendingAccessRequests: pendingAccessRequests,
      totalPipelineArr: db.opportunities.reduce(function (sum, o) { return sum + o.arr; }, 0),
      byStatus: byStatus,
      teamUtilization: teamUtilization
    };
  }

  function ingestOpportunity(db, payload) {
    var account = String(payload.account || '').trim();
    if (!account) throw new Error('Account name is required');
    db.counters.opp += 1;
    var opp = {
      id: 'OPP-' + db.counters.opp,
      account: account,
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

    var result = { opportunity: opp, jiraTicket: null, scoroAllocation: null };
    if (opp.stage === 'Technical Evaluation' || opp.stage === 'Proposal / CPQ') {
      var engineer = pickAvailableEngineer(db.engineers);
      var priority = opp.arr >= 150000 || opp.customIntegration ? 'P1' : opp.arr >= 75000 ? 'P2' : 'P3';
      var estimatedHrs = opp.customIntegration ? 12 : 6;
      db.counters.jira += 1;
      var ticket = {
        key: 'SE-' + db.counters.jira,
        opportunityId: opp.id,
        account: opp.account,
        summary: opp.stage === 'Proposal / CPQ'
          ? 'CPQ technical sign-off for ' + opp.account + ' (' + opp.fleetSize + ' units)'
          : 'Technical scoping & demo prep for ' + opp.account,
        type: opp.stage === 'Proposal / CPQ' ? 'CPQ Review' : 'POC / Scoping',
        priority: priority,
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
      var allocation = {
        id: 'SC-' + db.counters.scoro,
        opportunityId: opp.id,
        jiraKey: ticket.key,
        account: opp.account,
        engineerId: engineer.id,
        engineerName: engineer.name,
        estimatedHrs: estimatedHrs,
        loggedHrs: 0,
        status: 'Active'
      };
      db.scoroAllocations.unshift(allocation);
      engineer.bookedHrs += estimatedHrs;
      result.scoroAllocation = allocation;

      postSlack(db, '#se-ops-alerts', '[' + ticket.key + '] New ' + priority + ' SE ticket for ' + opp.account + ' ($' + opp.arr.toLocaleString() + ' ARR) assigned to ' + engineer.name);
      if (opp.cpqReviewRequired) {
        postSlack(db, '#deal-desk-cpq', '[' + opp.id + '] ' + opp.account + ' requires CPQ tech review (discount: ' + opp.discountPct + '%, fleet: ' + opp.fleetSize + ')');
      }
    }
    return result;
  }

  function updateTicketStatus(db, key, nextStatus) {
    if (VALID_TICKET_STATUSES.indexOf(nextStatus) === -1) {
      throw new Error('Invalid status: ' + nextStatus);
    }
    var ticket = db.jiraTickets.find(function (t) { return t.key === key; });
    if (!ticket) throw new Error('Ticket ' + key + ' not found');
    var prev = ticket.status;
    ticket.status = nextStatus;
    if (nextStatus === 'Done') {
      ticket.slaBreached = false;
      var alloc = db.scoroAllocations.find(function (a) { return a.jiraKey === key; });
      if (alloc && alloc.status !== 'Completed') {
        alloc.status = 'Completed';
        alloc.loggedHrs = alloc.estimatedHrs;
        var eng = db.engineers.find(function (e) { return e.id === alloc.engineerId; });
        if (eng) eng.bookedHrs = Math.max(0, eng.bookedHrs - alloc.estimatedHrs);
      }
      var opp = db.opportunities.find(function (o) { return o.id === ticket.opportunityId; });
      if (opp && opp.cpqReviewRequired) opp.cpqApproved = true;
    }
    postSlack(db, '#se-ops-alerts', '[' + ticket.key + '] Moved from ' + prev + ' -> ' + nextStatus);
    return ticket;
  }

  function runSlaAudit(db) {
    var nowMs = Date.now();
    var breached = [];
    db.jiraTickets.forEach(function (ticket) {
      if (ticket.status === 'Done') {
        ticket.slaBreached = false;
        return;
      }
      var ageHours = (nowMs - new Date(ticket.createdAt).getTime()) / (60 * 60 * 1000);
      if (ageHours > ticket.slaHours) {
        if (!ticket.slaBreached) {
          postSlack(db, '#se-escalations', 'SLA BREACH: [' + ticket.key + '] ' + ticket.account + ' open ' + ageHours.toFixed(1) + 'h (limit ' + ticket.slaHours + 'h) - owner: ' + ticket.assigneeName);
        }
        ticket.slaBreached = true;
        breached.push(ticket);
      }
    });
    return breached;
  }

  function createAccessRequest(db, payload) {
    var requester = String(payload.requester || '').trim();
    var tool = String(payload.tool || '').trim();
    if (!requester || !tool) throw new Error('Requester and tool are required');
    db.counters.access += 1;
    var req = {
      id: 'ACC-' + db.counters.access,
      requester: requester,
      team: String(payload.team || 'Solutions Engineering').trim(),
      tool: tool,
      requestType: String(payload.requestType || 'Standard Access').trim(),
      justification: String(payload.justification || '').trim(),
      status: 'Pending',
      createdAt: new Date().toISOString()
    };
    db.accessRequests.unshift(req);
    postSlack(db, '#it-tool-access', '[' + req.id + '] ' + req.requester + ' requested ' + req.requestType + ' for ' + req.tool);
    return req;
  }

  function decideAccessRequest(db, id, decision) {
    if (decision !== 'Approved' && decision !== 'Rejected') {
      throw new Error('Decision must be Approved or Rejected');
    }
    var req = db.accessRequests.find(function (r) { return r.id === id; });
    if (!req) throw new Error('Access request ' + id + ' not found');
    req.status = decision;
    req.approvedBy = 'Ops Manager';
    req.decidedAt = new Date().toISOString();
    postSlack(db, '#it-tool-access', '[' + req.id + '] ' + decision + ' by Ops Manager (' + req.requester + ' - ' + req.tool + ')');
    return req;
  }

  window.RevOpsLocalEngine = {
    handle: async function (path, options) {
      var method = (options && options.method) || 'GET';
      var body = (options && options.body) ? JSON.parse(options.body) : {};
      var db = loadDb();

      if (path === '/api/state' && method === 'GET') {
        return Object.assign({}, db, { metrics: calculateMetrics(db) });
      }
      if (path === '/api/webhooks/salesforce' && method === 'POST') {
        var r1 = ingestOpportunity(db, body);
        saveDb(db);
        return r1;
      }
      if (path.indexOf('/api/jira/') === 0 && method === 'PATCH') {
        var key = decodeURIComponent(path.slice('/api/jira/'.length));
        var r2 = updateTicketStatus(db, key, body.status);
        saveDb(db);
        return r2;
      }
      if (path === '/api/access-requests' && method === 'POST') {
        var r3 = createAccessRequest(db, body);
        saveDb(db);
        return r3;
      }
      if (path.indexOf('/api/access-requests/') === 0 && method === 'PATCH') {
        var id = decodeURIComponent(path.slice('/api/access-requests/'.length));
        var r4 = decideAccessRequest(db, id, body.decision);
        saveDb(db);
        return r4;
      }
      if (path === '/api/sla/audit' && method === 'POST') {
        var r5 = runSlaAudit(db);
        saveDb(db);
        return { breachedCount: r5.length, breached: r5 };
      }
      if (path === '/api/reset' && method === 'POST') {
        var seed = createSeedData();
        saveDb(seed);
        return Object.assign({}, seed, { metrics: calculateMetrics(seed) });
      }
      throw new Error('Unknown endpoint: ' + method + ' ' + path);
    }
  };
})();
