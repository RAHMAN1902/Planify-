import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

export const sendReminderEmail = async (to: string, taskTitle: string, taskDescription: string, deadline: Date) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to,
    subject: `Reminder: Task "${taskTitle}" is due in 24 hours!`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
        <h2 style="color: #b026ff;">Planify Reminder</h2>
        <p>Hello,</p>
        <p>This is a reminder that your task is due in exactly 24 hours.</p>
        <div style="background-color: #f4f4f9; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #00f0ff;">${taskTitle}</h3>
          <p><strong>Description:</strong> ${taskDescription || 'No description provided'}</p>
          <p><strong>Deadline:</strong> ${deadline.toLocaleString()}</p>
        </div>
        <p>Stay productive!</p>
        <p><strong>Planify Team</strong></p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Reminder email sent to ${to} for task: ${taskTitle}`);
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
};
