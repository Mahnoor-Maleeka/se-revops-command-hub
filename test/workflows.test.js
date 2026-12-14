const test = require('node:test');
const assert = require('node:assert/strict');
const { createSeedData } = require('../src/store');
const {
  needsCpqReview,
  ingestSalesforceOpportunity,
  updateTicketStatus,
  runSlaAudit,
  createAccessRequest,
  decideAccessRequest
} = require('../src/workflows');
const { calculateMetrics } = require('../src/metrics');

test('needsCpqReview flags high discounts, large fleets, and custom integrations', () => {
  assert.equal(needsCpqReview({ discountPct: 25, fleetSize: 20, customIntegration: false }), true);
  assert.equal(needsCpqReview({ discountPct: 10, fleetSize: 150, customIntegration: false }), true);
  assert.equal(needsCpqReview({ discountPct: 5, fleetSize: 10, customIntegration: true }), true);
  assert.equal(needsCpqReview({ discountPct: 10, fleetSize: 40, customIntegration: false }), false);
});

test('ingestSalesforceOpportunity syncs Jira, Scoro, and Slack and assigns least-loaded SE', () => {
  const db = createSeedData();
  const res = ingestSalesforceOpportunity(db, {
    account: 'Northstar Carriers',
    stage: 'Technical Evaluation',
    arr: 160000,
    fleetSize: 140,
    discountPct: 22,
    customIntegration: true
  });

  assert.equal(res.opportunity.cpqReviewRequired, true);
  assert.equal(res.opportunity.cpqApproved, false);
  assert.ok(res.jiraTicket);
  assert.equal(res.jiraTicket.priority, 'P1');
  // Sara Malik starts at 18/40h (lowest utilization)
  assert.equal(res.jiraTicket.assigneeName, 'Sara Malik');
  assert.equal(res.scoroAllocation.estimatedHrs, 12);
  assert.equal(db.slackFeed[0].channel, '#deal-desk-cpq');
});

test('closing a Jira ticket releases Scoro capacity and approves pending CPQ review', () => {
  const db = createSeedData();
  const beforeHrs = db.engineers.find(e => e.id === 'se-1').bookedHrs;

  updateTicketStatus(db, 'SE-101', 'Done');

  const afterHrs = db.engineers.find(e => e.id === 'se-1').bookedHrs;
  const opp = db.opportunities.find(o => o.id === 'OPP-4012');
  assert.equal(afterHrs, beforeHrs - 12);
  assert.equal(opp.cpqApproved, true);
});

test('runSlaAudit flags overdue tickets and posts escalation once', () => {
  const db = createSeedData();
  const futureMs = Date.now() + 30 * 60 * 60 * 1000;
  const breached = runSlaAudit(db, futureMs);

  assert.equal(breached.length, 2);
  const escalations = db.slackFeed.filter(m => m.channel === '#se-escalations');
  assert.equal(escalations.length, 1); // SE-101 was already marked breached; SE-102 newly escalated
});

test('tool access request creation and approval updates metrics', () => {
  const db = createSeedData();
  const req = createAccessRequest(db, {
    requester: 'Omar Siddiqui',
    tool: 'Scoro',
    requestType: 'Project Manager'
  });

  assert.equal(req.status, 'Pending');
  assert.equal(calculateMetrics(db).pendingAccessRequests, 2);

  decideAccessRequest(db, req.id, 'Approved', 'Business Ops Lead');
  assert.equal(calculateMetrics(db).pendingAccessRequests, 1);
});
