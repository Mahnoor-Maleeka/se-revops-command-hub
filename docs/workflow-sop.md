# Solutions Engineering & RevOps Workflow SOP

## Purpose
Define how deal requests move from Salesforce into Jira, Slack, and Scoro, and how internal tool-access requests are reviewed and audited.

## 1. Opportunity-to-SE Intake Rules
When a Salesforce Opportunity enters **Technical Evaluation** or **Proposal / CPQ**:
1. A linked Jira ticket is created under project `SE`.
2. Assignment goes to the Solutions Engineer with the lowest active utilization in Scoro.
3. Estimated hours are reserved in Scoro (`6h` standard scoping, `12h` custom integration).
4. A notification is posted to `#se-ops-alerts`.

## 2. Priority & SLA Matrix

| Priority | Trigger Criteria | Response / Triage SLA | Escalation Channel |
| --- | --- | --- | --- |
| P1 | ARR >= $150k or custom API/ERP integration | 4 hours | `#se-escalations` |
| P2 | ARR $75k - $149k | 24 hours | `#se-escalations` |
| P3 | ARR < $75k (standard demo/config) | 72 hours | `#se-ops-alerts` |

## 3. CPQ Technical Review Criteria
A quote is flagged for SE technical sign-off before closure if any of the following apply:
- Discount exceeds **20%**
- Fleet / unit count is **100 or more**
- Deal requires a **custom API or ERP integration**

Moving the linked Jira ticket to `Done` logs the completed hours in Scoro, releases booked capacity, and marks the Opportunity's CPQ technical review as approved.

## 4. Tool Access & Configuration Governance
All access or permission changes for **Salesforce CPQ**, **Jira**, **Slack**, and **Scoro** follow a single intake log:
1. Requester submits tool, role/permission set, and business justification.
2. Business Ops reviews against least-privilege guidelines.
3. Approval or rejection is recorded with timestamp, approver name, and an audit alert in `#it-tool-access`.
