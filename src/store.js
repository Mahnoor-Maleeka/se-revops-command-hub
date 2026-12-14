const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function createSeedData() {
  const now = Date.now();
  const hour = 60 * 60 * 1000;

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
    counters: {
      opp: 4025,
      jira: 102,
      scoro: 202,
      access: 302,
      slack: 2
    }
  };
}

function loadDb(filePath = DB_PATH) {
  if (!fs.existsSync(filePath)) {
    const seed = createSeedData();
    saveDb(seed, filePath);
    return seed;
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function saveDb(data, filePath = DB_PATH) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function resetDb(filePath = DB_PATH) {
  const seed = createSeedData();
  saveDb(seed, filePath);
  return seed;
}

module.exports = {
  DB_PATH,
  createSeedData,
  loadDb,
  saveDb,
  resetDb
};
