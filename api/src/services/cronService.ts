import cron from 'node-cron';
import { sendReminderEmail } from './emailService';
import prisma from '../lib/prisma';


// Run every hour
export const startCronJobs = () => {
  cron.schedule('0 * * * *', async () => {
    console.log('Running cron job to check for upcoming deadlines...');

    try {
      const now = new Date();
      const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const next25Hours = new Date(now.getTime() + 25 * 60 * 60 * 1000);

      // Find tasks that are due between 24 and 25 hours from now
      // This prevents sending multiple emails for the same task
      const upcomingTasks = await prisma.task.findMany({
        where: {
          completed: false,
          deadline: {
            gte: next24Hours,
            lt: next25Hours
          }
        },
        include: {
          user: true
        }
      });

      for (const task of upcomingTasks) {
        await sendReminderEmail(
          task.user.email,
          task.title,
          task.description || '',
          task.deadline
        );
      }
    } catch (error) {
      console.error('Error in cron job:', error);
    }
  });

  console.log('Cron jobs started.');
};
