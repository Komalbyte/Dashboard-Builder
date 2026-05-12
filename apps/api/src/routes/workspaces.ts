import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/authenticate';
import crypto from 'crypto';

const router = Router();

// GET /api/v1/workspaces
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: req.userId },
      include: { workspace: { include: { _count: { select: { dashboards: true, members: true } } } } }
    });
    const workspaces = memberships.map(m => ({ ...m.workspace, role: m.role }));
    res.json({ success: true, data: workspaces });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// POST /api/v1/workspaces
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Name is required', status: 400 } });
      return;
    }
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + crypto.randomBytes(3).toString('hex');
    const workspace = await prisma.workspace.create({
      data: {
        name,
        slug,
        members: { create: { userId: req.userId!, role: 'OWNER' } }
      },
      include: { _count: { select: { dashboards: true, members: true } } }
    });
    res.status(201).json({ success: true, data: { ...workspace, role: 'OWNER' } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// GET /api/v1/workspaces/:id/dashboards
router.get('/:id/dashboards', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const dashboards = await prisma.dashboard.findMany({
      where: { workspaceId: req.params.id },
      include: { _count: { select: { widgets: true } } },
      orderBy: { updatedAt: 'desc' }
    });
    res.json({ success: true, data: dashboards });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// POST /api/v1/workspaces/:id/dashboards
router.post('/:id/dashboards', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { title } = req.body;
    if (!title) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Title is required', status: 400 } });
      return;
    }
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + crypto.randomBytes(3).toString('hex');
    const dashboard = await prisma.dashboard.create({
      data: { title, slug, layout: [], workspaceId: req.params.id },
      include: { _count: { select: { widgets: true } } }
    });
    res.status(201).json({ success: true, data: dashboard });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

export default router;
