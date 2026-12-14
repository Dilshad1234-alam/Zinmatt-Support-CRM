export function isSolvedStatus(status) {
  return status === 'Solved' || status === 'Resolved';
}

export function isSameDay(dateA, dateB = new Date()) {
  if (!dateA) return false;
  const a = new Date(dateA);
  const b = new Date(dateB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getResolutionMinutes(ticket) {
  const start = new Date(ticket.createdAt).getTime();
  const end = ticket.resolvedAt
    ? new Date(ticket.resolvedAt).getTime()
    : Date.now();
  return Math.max(5, Math.round((end - start) / 60000));
}

export function formatMinutes(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return '0m';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const mins = Math.round(totalMinutes % 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function computeUserMetrics(tickets, userId) {
  const uid = String(userId);
  const assigned = tickets.filter(
    (t) => t.assignedTo && String(t.assignedTo._id || t.assignedTo) === uid
  );
  const resolved = assigned.filter((t) => isSolvedStatus(t.status));
  const solvedToday = resolved.filter((t) =>
    isSameDay(t.resolvedAt || t.updatedAt)
  ).length;
  const pendingDoubts = assigned.filter(
    (t) =>
      t.status === 'Not solved' ||
      t.status === 'Other Department' ||
      t.status === 'Pending' ||
      t.status === 'Open'
  ).length;
  const inProgressCount = assigned.filter(
    (t) => t.status === 'In Progress'
  ).length;
  const overdueCount = assigned.filter((t) => t.status === 'Overdue').length;

  const avgMinutes =
    resolved.length > 0
      ? Math.round(
          resolved.reduce((sum, t) => sum + getResolutionMinutes(t), 0) /
            resolved.length
        )
      : assigned.length > 0
      ? Math.round(
          assigned.reduce((sum, t) => sum + getResolutionMinutes(t), 0) /
            assigned.length
        )
      : 0;

  const avgLabel = formatMinutes(avgMinutes);

  const slaScore =
    assigned.length === 0
      ? 100
      : Math.max(
          75,
          Math.min(
            99.4,
            Number(
              (
                100 -
                (overdueCount / assigned.length) * 28 -
                (pendingDoubts / assigned.length) * 4
              ).toFixed(1)
            )
          )
        );

  return {
    totalAssigned: assigned.length,
    assignedCount: assigned.length,
    resolvedTotal: resolved.length,
    solvedCount: resolved.length,
    solvedToday,
    solvedTodayCount: solvedToday,
    pendingDoubts,
    pendingCount: pendingDoubts,
    inProgressCount,
    overdueCount,
    avgResolutionMinutes: avgMinutes,
    avgResolutionLabel: avgLabel,
    avgResolutionTime: avgLabel,
    slaScore,
  };
}

export function buildRecentWork(tickets, user) {
  const uid = String(user._id || user.id);
  const userNameLower = (user.name || '').trim().toLowerCase();

  const relevant = tickets.filter((t) => {
    const isAssigned =
      t.assignedTo && String(t.assignedTo._id || t.assignedTo) === uid;
    const hasReplyByUser = (t.replies || []).some(
      (r) => (r.senderName || '').trim().toLowerCase() === userNameLower
    );
    return isAssigned || hasReplyByUser;
  });

  return relevant
    .map((t) => {
      const userReplies = (t.replies || []).filter(
        (r) => (r.senderName || '').trim().toLowerCase() === userNameLower
      );
      const nonSystemUserReplies = userReplies.filter(
        (r) => !r.isSystem && !r.isInternal
      );
      const latestUserReply =
        nonSystemUserReplies.length > 0
          ? nonSystemUserReplies[nonSystemUserReplies.length - 1]
          : userReplies.length > 0
          ? userReplies[userReplies.length - 1]
          : (t.replies || []).length > 0
          ? t.replies[t.replies.length - 1]
          : null;

      const timestamp =
        t.resolvedAt ||
        latestUserReply?.createdAt ||
        t.updatedAt ||
        t.createdAt;

      const solutionText =
        t.solutionGiven?.trim() ||
        (!latestUserReply?.isInternal && !latestUserReply?.isSystem
          ? latestUserReply?.message
          : '') ||
        '';

      return {
        ticketId: t._id,
        ticketCode: t.ticketCode,
        studentName: t.studentName,
        studentPhone: t.studentPhone || '',
        studentEmail: t.studentEmail || '',
        course: t.course || '',
        batch: t.batch || '',
        courseBatch: t.courseBatch || t.courseName || t.batch || '',
        courseName: t.courseName || t.courseBatch || t.batch || '',
        callResponse: t.callResponse || 'Yes',
        forwardedTo: t.forwardedTo || 'None',
        department: t.department || '',
        category: t.category,
        subject: t.subject,
        description: t.description || '',
        solutionGiven: solutionText,
        priority: t.priority,
        status: t.status,
        handledByName: t.assignedTo?.name || user.name,
        handledByDepartment: t.assignedTo?.department || user.department,
        latestNote:
          solutionText ||
          latestUserReply?.message ||
          (isSolvedStatus(t.status)
            ? 'Marked student doubt as Solved.'
            : 'Assigned to queue — follow-up pending.'),
        isInternalNote: !solutionText && Boolean(latestUserReply?.isInternal),
        resolvedAt: t.resolvedAt || null,
        timestamp,
      };
    })
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 20);
}

export async function notifyWebhook(event, payload) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        timestamp: new Date().toISOString(),
        payload,
      }),
    });
  } catch {
    // Non-blocking webhook notification
  }
}
