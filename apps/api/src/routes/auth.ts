import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/authenticate';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';

// POST /api/v1/auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Email and password required', status: 400 } });
      return;
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ success: false, error: { code: 'USER_EXISTS', message: 'Email already registered', status: 409 } });
      return;
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    // Store password in name field temporarily (simplified for demo - in production use a separate field)
    const user = await prisma.user.create({
      data: { email, name: name || email.split('@')[0], avatarUrl: hashedPassword }
    });
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ success: true, data: { token, user: { id: user.id, email: user.email, name: user.name } } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// POST /api/v1/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Email and password required', status: 400 } });
      return;
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.avatarUrl) {
      res.status(401).json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password', status: 401 } });
      return;
    }
    const valid = await bcrypt.compare(password, user.avatarUrl);
    if (!valid) {
      res.status(401).json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password', status: 401 } });
      return;
    }
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, data: { token, user: { id: user.id, email: user.email, name: user.name } } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// GET /api/v1/auth/me
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found', status: 404 } });
      return;
    }
    res.json({ success: true, data: { id: user.id, email: user.email, name: user.name } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

export default router;
