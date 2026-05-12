import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/authenticate';

const router = Router();

// PATCH /api/v1/widgets/:id
router.patch('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { title, config, position, type } = req.body;
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (config !== undefined) data.config = config;
    if (position !== undefined) data.position = position;
    if (type !== undefined) data.type = type;
    const widget = await prisma.widget.update({
      where: { id: req.params.id },
      data,
      include: { dataSource: true }
    });
    res.json({ success: true, data: widget });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// DELETE /api/v1/widgets/:id
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.widget.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { deleted: true } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

export default router;
