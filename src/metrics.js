function calculateMetrics(db) {
  const openTickets = db.jiraTickets.filter(t => t.status !== 'Done');
  const breachedTickets = openTickets.filter(t => t.slaBreached);
  const totalTickets = db.jiraTickets.length;
  const slaCompliancePct = totalTickets === 0
    ? 100
    : Math.round(((totalTickets - breachedTickets.length) / totalTickets) * 100);

  const pendingCpqReviews = db.opportunities.filter(o => o.cpqReviewRequired && !o.cpqApproved).length;
  const pendingAccessRequests = db.accessRequests.filter(r => r.status === 'Pending').length;

  const teamUtilization = db.engineers.map(e => ({
    id: e.id,
    name: e.name,
    region: e.region,
    bookedHrs: e.bookedHrs,
    weeklyCapacityHrs: e.weeklyCapacityHrs,
    utilizationPct: Math.round((e.bookedHrs / e.weeklyCapacityHrs) * 100)
  }));

  const byStatus = {};
  for (const t of db.jiraTickets) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
  }

  return {
    openTicketsCount: openTickets.length,
    breachedTicketsCount: breachedTickets.length,
    slaCompliancePct,
    pendingCpqReviews,
    pendingAccessRequests,
    totalPipelineArr: db.opportunities.reduce((sum, o) => sum + o.arr, 0),
    byStatus,
    teamUtilization
  };
}

module.exports = { calculateMetrics };
