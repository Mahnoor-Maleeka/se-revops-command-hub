# SE & RevOps Command Hub

A lightweight internal operations console and workflow engine that coordinates **Salesforce**, **Jira**, **Slack**, and **Scoro** for a Solutions Engineering (SE) organization.

Built with plain Node.js and vanilla JavaScript (no external dependencies) so the routing rules, SLA checks, and state transitions are easy to inspect, test, and adapt.

## What It Does

- **Salesforce Opportunity Sync:** Ingests Opportunity webhook payloads and automatically creates a linked Jira SE ticket, reserves hours in Scoro for the least-loaded engineer, and posts alerts to Slack.
- **CPQ Deal-Desk Checks:** Flags quotes that exceed a 20% discount, cover 100+ fleet units, or require custom API/ERP integrations for SE technical review before closing.
- **Jira Workflow & SLA Audit:** Tracks tickets through `Intake -> Triaged -> In Progress -> UAT -> Done`, calculates SLA compliance (`P1: 4h`, `P2: 24h`, `P3: 72h`), and posts breach alerts to `#se-escalations`.
- **Scoro Capacity Tracking:** Tracks weekly booked vs. available SE hours and automatically releases capacity when linked Jira tickets close.
- **Tool Access Governance:** Provides a single queue for Salesforce, Jira, Slack, and Scoro access/config requests with approve/reject audit logging.

## Project Structure

```text
.
├── server.js                  # HTTP server, REST API, and static UI hosting
├── src/
│   ├── store.js               # Seed dataset and JSON file persistence
│   ├── workflows.js           # Intake routing, CPQ rules, SLA audit, access approvals
│   └── metrics.js             # KPI and SE utilization calculations
├── public/
│   ├── index.html             # Internal operations console
│   ├── styles.css             # Clean dashboard styles
│   └── app.js                 # Frontend API integration
├── docs/
│   ├── workflow-sop.md        # Intake rules, SLA matrix, and CPQ sign-off policy
│   └── jira-jql-filters.md    # Ready-to-use JQL queries for SE boards and dashboards
└── test/
    └── workflows.test.js      # Unit tests using Node's built-in test runner
```

## Quick Start

Requires Node.js 18+.

```bash
# Run unit tests
npm test

# Start the server
npm start
```

Open `http://localhost:3000` in your browser.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/state` | Returns all records plus computed KPI metrics |
| `POST` | `/api/webhooks/salesforce` | Ingests an Opportunity and triggers Jira/Scoro/Slack sync |
| `PATCH` | `/api/jira/:key` | Moves a Jira ticket to a new workflow status |
| `POST` | `/api/sla/audit` | Scans open tickets for SLA breaches and logs escalations |
| `POST` | `/api/access-requests` | Submits a new tool access or configuration request |
| `PATCH` | `/api/access-requests/:id` | Approves or rejects a pending access request |
| `POST` | `/api/reset` | Resets local data back to seed state |

## Documentation

- [Workflow SOP & SLA Matrix](docs/workflow-sop.md)
- [Jira JQL Filters & Reporting Queries](docs/jira-jql-filters.md)
