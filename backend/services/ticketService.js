export function isSolvedStatus(status) {
  return status === 'Solved' || status === 'Resolved';
}

function getISTDateKey(dateInput = new Date()) {
  if (!dateInput) return '';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(dateInput));
  } catch {
    return '';
  }
}

export function isSameDay(dateA, dateB = new Date()) {
  if (!dateA) return false;
  return getISTDateKey(dateA) === getISTDateKey(dateB);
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

export function ticketBelongsToUser(ticket, userId) {
  if (!ticket || !userId) return false;
  const uid = String(userId);
  const assignedId = ticket.assignedTo
    ? String(ticket.assignedTo._id || ticket.assignedTo)
    : '';
  if (assignedId) {
    return assignedId === uid;
  }
  const createdId = ticket.createdBy
    ? String(ticket.createdBy._id || ticket.createdBy)
    : '';
  return createdId === uid;
}

export function computeUserMetrics(tickets, userId) {
  const uid = String(userId);
  const assigned = tickets.filter(
    (t) => t.assignedTo && String(t.assignedTo._id || t.assignedTo) === uid
  );
  const loggedTickets = tickets.filter((t) => ticketBelongsToUser(t, uid));

  const resolved = loggedTickets.filter((t) => isSolvedStatus(t.status));
  const loggedTodayTickets = loggedTickets.filter((t) =>
    isSameDay(t.createdAt)
  );
  const solvedToday = resolved.filter((t) =>
    isSameDay(t.resolvedAt || t.updatedAt || t.createdAt)
  ).length;
  const pendingDoubts = loggedTickets.filter(
    (t) => !isSolvedStatus(t.status)
  ).length;
  const pendingToday = loggedTodayTickets.filter(
    (t) => !isSolvedStatus(t.status)
  ).length;
  const inProgressCount = loggedTickets.filter(
    (t) => t.status === 'In Progress'
  ).length;
  const overdueCount = loggedTickets.filter(
    (t) => t.status === 'Overdue'
  ).length;

  const isYesResponse = (t) =>
    String(t.callResponse || 'Yes').trim().toLowerCase() === 'yes';

  const yesTotal = loggedTickets.filter(isYesResponse).length;
  const responseRate =
    loggedTickets.length > 0
      ? Math.round((yesTotal / loggedTickets.length) * 100)
      : 0;

  const yesToday = loggedTodayTickets.filter(isYesResponse).length;
  const responseRateToday =
    loggedTodayTickets.length > 0
      ? Math.round((yesToday / loggedTodayTickets.length) * 100)
      : 0;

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
    loggedCount: loggedTickets.length,
    loggedTodayCount: loggedTodayTickets.length,
    resolvedTotal: resolved.length,
    solvedCount: resolved.length,
    solvedToday,
    solvedTodayCount: solvedToday,
    pendingDoubts,
    pendingCount: pendingDoubts,
    pendingTodayCount: pendingToday,
    inProgressCount,
    overdueCount,
    responseRate,
    responseRateToday,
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
