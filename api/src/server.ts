import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes';
import taskRoutes from './routes/taskRoutes';
import userRoutes from './routes/userRoutes';
import { startCronJobs } from './services/cronService';
import { sendReminderEmail } from './services/emailService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

import path from 'path';

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/user', userRoutes);
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Planify API is running' });
});

app.get('/api/test-email', async (req, res) => {
  try {
    const testEmail = process.env.EMAIL_USER as string;
    await sendReminderEmail(testEmail, "Test Task Reminder", "This is a test to verify Nodemailer is working", new Date());
    res.json({ status: 'success', message: `Test email sent to ${testEmail}` });
  } catch (error: any) {
    res.status(500).json({ status: 'error', message: 'Failed to send test email', details: error.message });
  }
});

startCronJobs();

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT} (accessible on all network interfaces)`);
});

