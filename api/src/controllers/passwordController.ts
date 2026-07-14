import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import prisma from '../lib/prisma';


const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });

    // Always return success to prevent email enumeration attacks
    if (!user) {
      res.json({ message: 'If that email is registered, a reset link has been sent.' });
      return;
    }

    // Generate a reset token (valid for 15 minutes)
    const resetToken = jwt.sign(
      { id: user.id, email: user.email, purpose: 'password-reset' },
      process.env.JWT_SECRET as string,
      { expiresIn: '15m' }
    );

    // Build the reset link (points to the frontend)
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

    // Send the email
    await transporter.sendMail({
      from: `"Planify" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: 'Reset Your Planify Password',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 0;">
          <div style="background: linear-gradient(135deg, #6750A4 0%, #7F67BE 100%); padding: 40px 32px; border-radius: 16px 16px 0 0; text-align: center;">
            <div style="display: inline-flex; align-items: center; gap: 8px; margin-bottom: 16px;">
              <div style="width: 36px; height: 36px; background: white; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center;">
                <span style="color: #6750A4; font-weight: bold; font-size: 18px;">✓</span>
              </div>
              <span style="color: white; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">Planify</span>
            </div>
            <h1 style="color: white; font-size: 22px; font-weight: 600; margin: 0;">Password Reset Request</h1>
          </div>
          
          <div style="background: #ffffff; padding: 32px; border: 1px solid #E7E0EC; border-top: none; border-radius: 0 0 16px 16px;">
            <p style="color: #1D1B20; font-size: 15px; line-height: 1.6; margin: 0 0 8px;">Hello <strong>${user.name}</strong>,</p>
            <p style="color: #49454F; font-size: 14px; line-height: 1.6; margin: 0 0 24px;">We received a request to reset your password. Click the button below to create a new password. This link will expire in <strong>15 minutes</strong>.</p>
            
            <div style="text-align: center; margin: 28px 0;">
              <a href="${resetLink}" 
                 style="display: inline-block; background: #6750A4; color: white; text-decoration: none; padding: 14px 40px; border-radius: 12px; font-size: 15px; font-weight: 600; letter-spacing: 0.3px;">
                Reset Password
              </a>
            </div>
            
            <p style="color: #79747E; font-size: 12px; line-height: 1.5; margin: 24px 0 0; padding-top: 20px; border-top: 1px solid #E7E0EC;">
              If you didn't request this, you can safely ignore this email. Your password will remain unchanged.
            </p>
          </div>
        </div>
      `
    });

    console.log(`Password reset email sent to ${user.email}`);
    res.json({ message: 'If that email is registered, a reset link has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process request. Please try again.' });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      res.status(400).json({ error: 'Token and new password are required' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    // Verify the token
    let decoded: any;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET as string);
    } catch (err) {
      res.status(400).json({ error: 'Invalid or expired reset link. Please request a new one.' });
      return;
    }

    if (decoded.purpose !== 'password-reset') {
      res.status(400).json({ error: 'Invalid reset token.' });
      return;
    }

    // Find user
    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Hash new password and update
    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword }
    });

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password. Please try again.' });
  }
};
