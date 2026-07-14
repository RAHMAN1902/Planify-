import { Response } from 'express';
import bcrypt from 'bcrypt';
import { AuthRequest } from '../middleware/authMiddleware';
import fs from 'fs/promises';
import path from 'path';
import prisma from '../lib/prisma';


/**
 * GET /api/user/profile
 * Returns the current authenticated user's profile data.
 */
export const getProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, avatar: true, createdAt: true },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
};

/**
 * PUT /api/user/profile
 * Updates the current user's name (and optionally photo as base64).
 */
export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const { name, avatar } = req.body;

    if (!name || name.trim().length === 0) {
      res.status(400).json({ error: 'Nama tidak boleh kosong' });
      return;
    }

    if (name.trim().length < 2) {
      res.status(400).json({ error: 'Nama minimal 2 karakter' });
      return;
    }

    let avatarUrl: string | null | undefined = undefined;

    if (avatar) {
      if (avatar.startsWith('data:image')) {
        const matches = avatar.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          const mimeType = matches[1];
          const extension = mimeType.split('/')[1] || 'jpg';
          const imageBuffer = Buffer.from(matches[2], 'base64');
          const filename = `avatar-${userId}-${Date.now()}.${extension}`;
          const uploadDir = path.join(__dirname, '../../uploads');
          
          await fs.writeFile(path.join(uploadDir, filename), imageBuffer);
          avatarUrl = `/uploads/${filename}`;

          // Delete old avatar if it exists
          const currentUser = await prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } });
          if (currentUser?.avatar && currentUser.avatar.startsWith('/uploads/')) {
            const oldFile = path.join(__dirname, '../..', currentUser.avatar);
            try {
              await fs.unlink(oldFile);
            } catch (e) {
              console.error('Failed to delete old avatar:', e);
            }
          }
        }
      } else if (avatar.startsWith('/uploads/')) {
        // Unchanged
        avatarUrl = undefined;
      }
    } else if (avatar === null) {
      // Remove avatar
      avatarUrl = null;
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { name: name.trim(), ...(avatarUrl !== undefined && { avatar: avatarUrl }) },
      select: { id: true, name: true, email: true, avatar: true },
    });

    res.json({ message: 'Profil berhasil diperbarui', user: updatedUser });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Gagal memperbarui profil' });
  }
};

/**
 * PUT /api/user/change-password
 * Changes the current user's password after verifying the old one.
 */
export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Password lama dan baru harus diisi' });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter' });
      return;
    }

    // Fetch user with password
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      res.status(400).json({ error: 'Password saat ini salah' });
      return;
    }

    // Check new password is different
    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) {
      res.status(400).json({ error: 'Password baru tidak boleh sama dengan yang lama' });
      return;
    }

    // Hash and save new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    res.json({ message: 'Password berhasil diubah' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Gagal mengubah password' });
  }
};
