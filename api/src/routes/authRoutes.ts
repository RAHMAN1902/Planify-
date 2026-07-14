import { Router } from 'express';
import { register, login, googleLogin } from '../controllers/authController';
import { forgotPassword, resetPassword } from '../controllers/passwordController';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleLogin);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

export default router;
