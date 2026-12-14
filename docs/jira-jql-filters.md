# Jira JQL Filters & Dashboard Reference

Common JQL filters used by Solutions Engineering and Business Operations teams to manage intake, SLA compliance, and cross-functional handoffs.

## 1. Daily Triage Queue (Unassigned or Intake)
```jql
project = SE AND status = "Intake" ORDER BY priority ASC, created ASC
```

## 2. P1 Requests Approaching or Past 4-Hour SLA
```jql
project = SE AND priority = P1 AND status NOT IN ("Done") AND created <= -4h ORDER BY created ASC
```

## 3. Pending CPQ Technical Sign-Offs
```jql
project = SE AND issuetype = "CPQ Review" AND status != "Done" ORDER BY duedate ASC
```

## 4. Active POCs & Custom Integrations by Assignee
```jql
project = SE AND issuetype = "POC / Scoping" AND status IN ("Triaged", "In Progress", "UAT") ORDER BY assignee ASC, priority ASC
```

## 5. Weekly Throughput (Completed in Last 7 Days)
```jql
project = SE AND status = "Done" AND resolved >= -7d ORDER BY resolved DESC
```

## 6. Stale / Blocked Tickets (No Update in 48 Hours)
```jql
project = SE AND status IN ("Triaged", "In Progress") AND updated <= -48h ORDER BY updated ASC
```
