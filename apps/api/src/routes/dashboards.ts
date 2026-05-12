import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/authenticate';
import crypto from 'crypto';

const router = Router();

// GET /api/v1/dashboards/:id
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { token } = req.query;
    const dashboard = await prisma.dashboard.findUnique({
      where: { id: req.params.id },
      include: { widgets: { include: { dataSource: true } }, workspace: true }
    });
    if (!dashboard) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Dashboard not found', status: 404 } });
      return;
    }
    // Allow access if public share token matches or user is authenticated
    if (!dashboard.isPublic || dashboard.shareToken !== token) {
      // Need auth
      const authHeader = req.headers.authorization?.split(' ')[1];
      if (!authHeader) {
        // Check if public
        if (dashboard.isPublic && token === dashboard.shareToken) {
          // allowed
        } else if (!dashboard.isPublic && !authHeader) {
          res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required', status: 401 } });
          return;
        }
      }
    }
    res.json({ success: true, data: dashboard });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// PATCH /api/v1/dashboards/:id
router.patch('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { title, layout } = req.body;
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (layout !== undefined) data.layout = layout;
    const dashboard = await prisma.dashboard.update({
      where: { id: req.params.id },
      data,
      include: { widgets: true }
    });
    res.json({ success: true, data: dashboard });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// DELETE /api/v1/dashboards/:id
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.dashboard.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { deleted: true } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// POST /api/v1/dashboards/:id/share
router.post('/:id/share', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const dashboard = await prisma.dashboard.findUnique({ where: { id: req.params.id } });
    if (!dashboard) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Dashboard not found', status: 404 } });
      return;
    }
    const shareToken = dashboard.shareToken || crypto.randomBytes(16).toString('hex');
    const updated = await prisma.dashboard.update({
      where: { id: req.params.id },
      data: { isPublic: !dashboard.isPublic, shareToken: dashboard.isPublic ? null : shareToken }
    });
    res.json({ success: true, data: { isPublic: updated.isPublic, shareToken: updated.shareToken } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// POST /api/v1/dashboards/:id/widgets
router.post('/:id/widgets', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { type, title, config, position, dataSourceId } = req.body;
    const widget = await prisma.widget.create({
      data: {
        dashboardId: req.params.id,
        type: type || 'BAR',
        title: title || 'New Widget',
        config: config || {},
        position: position || { x: 0, y: 0, w: 6, h: 4 },
        dataSourceId: dataSourceId || null
      },
      include: { dataSource: true }
    });
    res.status(201).json({ success: true, data: widget });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

export default router;
