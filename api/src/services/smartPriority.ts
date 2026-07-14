import prisma from '../lib/prisma';

/**
 * Smart Priority System 🔥
 *
 * Calculates task priority automatically based on:
 * 1. Time remaining until deadline
 * 2. Number of active tasks with nearby deadlines (workload density)
 * 3. How many tasks are still pending (backlog pressure)
 *
 * Priority Rules:
 * - HIGH:   deadline ≤ 2 days OR ≥ 3 active tasks within 3 days
 * - MEDIUM: deadline 3–5 days with moderate workload
 * - NORMAL: deadline > 5 days with light workload
 */

interface SmartPriorityResult {
  priority: string;
  reason: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function calculateSmartPriority(
  deadline: Date,
  userId: number,
  excludeTaskId?: number
): Promise<SmartPriorityResult> {
  const now = new Date();
  const daysUntilDeadline = (deadline.getTime() - now.getTime()) / MS_PER_DAY;

  // Fetch all active (incomplete) tasks for this user
  const activeTasks = await prisma.task.findMany({
    where: {
      userId,
      completed: false,
      ...(excludeTaskId ? { id: { not: excludeTaskId } } : {}),
    },
    select: { deadline: true },
  });

  // Count tasks with deadlines within the next 3 days
  const threeDaysFromNow = new Date(now.getTime() + 3 * MS_PER_DAY);
  const tasksWithin3Days = activeTasks.filter(
    (t) =>
      t.deadline.getTime() <= threeDaysFromNow.getTime() &&
      t.deadline.getTime() >= now.getTime()
  ).length;

  // Count total pending tasks
  const totalPending = activeTasks.length;

  // --- Priority Decision Logic ---

  // Rule 1: Deadline already passed → HIGH
  if (daysUntilDeadline <= 0) {
    return { priority: 'High', reason: 'Deadline sudah terlewat' };
  }

  // Rule 2: Deadline within 24 hours → HIGH
  if (daysUntilDeadline <= 1) {
    return { priority: 'High', reason: 'Deadline kurang dari 24 jam' };
  }

  // Rule 3: Deadline within 2 days → HIGH
  if (daysUntilDeadline <= 2) {
    return { priority: 'High', reason: 'Deadline dalam 2 hari' };
  }

  // Rule 4: Workload density — ≥3 tasks within 3 days AND this task is also within 3 days
  if (daysUntilDeadline <= 3 && tasksWithin3Days >= 2) {
    return {
      priority: 'High',
      reason: `${tasksWithin3Days + 1} tugas dalam 3 hari — workload tinggi`,
    };
  }

  // Rule 5: Deadline 3–5 days
  if (daysUntilDeadline <= 5) {
    if (totalPending >= 5) {
      return {
        priority: 'High',
        reason: `Deadline ${Math.ceil(daysUntilDeadline)} hari lagi & ${totalPending} tugas aktif`,
      };
    }
    return {
      priority: 'Medium',
      reason: `Deadline dalam ${Math.ceil(daysUntilDeadline)} hari`,
    };
  }

  // Rule 6: Deadline > 5 days
  if (totalPending >= 8) {
    return {
      priority: 'Medium',
      reason: `Deadline ${Math.ceil(daysUntilDeadline)} hari lagi tapi workload berat (${totalPending} tugas)`,
    };
  }

  return {
    priority: 'Normal',
    reason: `Deadline masih ${Math.ceil(daysUntilDeadline)} hari lagi`,
  };
}

/**
 * Recalculates priorities for ALL active tasks of a user.
 * Called after create/update/delete to keep priorities accurate.
 * Uses sequential updates to avoid MySQL row-level lock contention.
 */
export async function recalculateAllPriorities(userId: number): Promise<void> {
  const activeTasks = await prisma.task.findMany({
    where: { userId, completed: false },
    select: { id: true, deadline: true, priority: true },
  });

  // Calculate all new priorities first (read phase), then update only changed ones (write phase)
  const updates: Array<{ id: number; priority: string }> = [];
  for (const task of activeTasks) {
    const { priority } = await calculateSmartPriority(task.deadline, userId, task.id);
    if (task.priority !== priority) {
      updates.push({ id: task.id, priority });
    }
  }

  // Apply all updates sequentially to avoid lock contention
  for (const { id, priority } of updates) {
    await prisma.task.update({
      where: { id },
      data: { priority },
    });
  }
}
