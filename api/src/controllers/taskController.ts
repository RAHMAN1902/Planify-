import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { calculateSmartPriority, recalculateAllPriorities } from '../services/smartPriority';
import prisma from '../lib/prisma';


export const getTasks = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Recalculate priorities on fetch so they stay up-to-date with time passing
    await recalculateAllPriorities(req.user!.id);

    const tasks = await prisma.task.findMany({
      where: { userId: req.user!.id },
      orderBy: { deadline: 'asc' }
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
};

export const createTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, description, category, deadline } = req.body;
    const deadlineDate = new Date(deadline);

    // Calculate smart priority automatically
    const { priority } = await calculateSmartPriority(deadlineDate, req.user!.id);

    const task = await prisma.task.create({
      data: {
        title,
        description,
        category,
        priority,
        deadline: deadlineDate,
        userId: req.user!.id
      }
    });

    // Recalculate all priorities since adding a task affects workload density
    await recalculateAllPriorities(req.user!.id);

    // Return the freshly calculated task
    const updatedTask = await prisma.task.findUnique({ where: { id: task.id } });
    res.status(201).json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create task' });
  }
};

export const updateTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { title, description, category, deadline, completed } = req.body;
    
    // Check ownership
    const existing = await prisma.task.findUnique({ where: { id: Number(id) } });
    if (!existing || existing.userId !== req.user!.id) {
      res.status(403).json({ error: 'Unauthorized' });
      return;
    }

    const deadlineDate = deadline ? new Date(deadline) : existing.deadline;

    // Calculate smart priority for the updated deadline
    const { priority } = await calculateSmartPriority(deadlineDate, req.user!.id, Number(id));

    const task = await prisma.task.update({
      where: { id: Number(id) },
      data: {
        title,
        description,
        category,
        priority,
        deadline: deadline ? deadlineDate : existing.deadline,
        // Only update completed if it was explicitly sent; otherwise keep existing value
        completed: completed !== undefined ? Boolean(completed) : existing.completed,
      }
    });

    // Recalculate all priorities since this change may affect other tasks
    await recalculateAllPriorities(req.user!.id);

    res.json(task);
  } catch (error: any) {
    console.error('updateTask error:', error?.message || error);
    res.status(500).json({ error: 'Failed to update task', detail: error?.message });
  }
};

export const deleteTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    // Check ownership
    const existing = await prisma.task.findUnique({ where: { id: Number(id) } });
    if (!existing || existing.userId !== req.user!.id) {
      res.status(403).json({ error: 'Unauthorized' });
      return;
    }

    await prisma.task.delete({ where: { id: Number(id) } });

    // Recalculate remaining tasks since removing a task lightens workload
    await recalculateAllPriorities(req.user!.id);

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete task' });
  }
};
