import { Router, Response } from 'express';
import multer from 'multer';
import Papa from 'papaparse';
import fs from 'fs';
import path from 'path';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/authenticate';

const router = Router();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB

// POST /api/v1/datasources/upload
router.post('/upload', authenticate, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No file uploaded', status: 400 } });
      return;
    }
    const { workspaceId, name } = req.body;
    if (!workspaceId) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'workspaceId required', status: 400 } });
      return;
    }

    const csvContent = fs.readFileSync(req.file.path, 'utf-8');
    const parsed = Papa.parse(csvContent, { header: true, dynamicTyping: true, skipEmptyLines: true });

    // Infer schema from data
    const columns = parsed.meta.fields || [];
    const schema = columns.map(col => {
      const sampleValues = (parsed.data as any[]).slice(0, 10).map(row => row[col]);
      const isNumeric = sampleValues.every(v => v === null || v === undefined || typeof v === 'number');
      return { name: col, type: isNumeric ? 'number' : 'string' };
    });

    const dataSource = await prisma.dataSource.create({
      data: {
        name: name || req.file.originalname,
        type: 'CSV',
        config: { filePath: req.file.path, originalName: req.file.originalname },
        schema: schema,
        workspaceId
      }
    });

    const preview = (parsed.data as any[]).slice(0, 50);
    res.status(201).json({ success: true, data: { dataSource, columns: schema, preview, totalRows: parsed.data.length } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// GET /api/v1/datasources/:id/data
router.get('/:id/data', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const ds = await prisma.dataSource.findUnique({ where: { id: req.params.id } });
    if (!ds) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Data source not found', status: 404 } });
      return;
    }
    const config = ds.config as any;
    if (ds.type === 'CSV' && config.filePath) {
      const csvContent = fs.readFileSync(config.filePath, 'utf-8');
      const parsed = Papa.parse(csvContent, { header: true, dynamicTyping: true, skipEmptyLines: true });
      res.json({ success: true, data: parsed.data, meta: { total: parsed.data.length } });
    } else {
      res.json({ success: true, data: [], meta: { total: 0 } });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// GET /api/v1/datasources/:id/preview
router.get('/:id/preview', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const ds = await prisma.dataSource.findUnique({ where: { id: req.params.id } });
    if (!ds) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Data source not found', status: 404 } });
      return;
    }
    const config = ds.config as any;
    if (ds.type === 'CSV' && config.filePath) {
      const csvContent = fs.readFileSync(config.filePath, 'utf-8');
      const parsed = Papa.parse(csvContent, { header: true, dynamicTyping: true, skipEmptyLines: true });
      res.json({ success: true, data: (parsed.data as any[]).slice(0, 50), schema: ds.schema });
    } else {
      res.json({ success: true, data: [], schema: ds.schema });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

// GET /api/v1/datasources (list for workspace)
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { workspaceId } = req.query;
    if (!workspaceId) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'workspaceId required', status: 400 } });
      return;
    }
    const dataSources = await prisma.dataSource.findMany({
      where: { workspaceId: workspaceId as string },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: dataSources });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message, status: 500 } });
  }
});

export default router;
