import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { body } from 'express-validator';

const router = Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, process.env.UPLOAD_PATH || './uploads');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req: any, file: any, cb: any) => {
    // Allow specific file types
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'text/plain'];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880'), // 5MB default
        files: 5
    }
});

// Mock file database
const uploadedFiles: any[] = [];

/**
 * @swagger
 * /files/upload:
 *   post:
 *     summary: Upload single file
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *                 enum: [document, image, video, other]
 *     responses:
 *       200:
 *         description: File uploaded successfully
 *       400:
 *         description: Invalid file or validation error
 *       401:
 *         description: Authentication required
 */
router.post('/upload',
    authenticateToken,
    upload.single('file'),
    [
        body('description').optional().trim().isLength({ max: 500 }),
        body('category').optional().isIn(['document', 'image', 'video', 'other']),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            const fileRecord = {
                id: `file-${Date.now()}`,
                originalName: req.file.originalname,
                filename: req.file.filename,
                mimetype: req.file.mimetype,
                size: req.file.size,
                path: req.file.path,
                description: req.body.description || '',
                category: req.body.category || 'other',
                uploadedBy: req.user?.id,
                uploadedAt: new Date().toISOString()
            };

            uploadedFiles.push(fileRecord);

            res.json({
                message: 'File uploaded successfully',
                file: {
                    id: fileRecord.id,
                    originalName: fileRecord.originalName,
                    size: fileRecord.size,
                    mimetype: fileRecord.mimetype,
                    description: fileRecord.description,
                    category: fileRecord.category,
                    uploadedAt: fileRecord.uploadedAt
                }
            });
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @swagger
 * /files/upload/multiple:
 *   post:
 *     summary: Upload multiple files
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Files uploaded successfully
 *       400:
 *         description: Invalid files or validation error
 *       401:
 *         description: Authentication required
 */
router.post('/upload/multiple',
    authenticateToken,
    upload.array('files', 5),
    [
        body('description').optional().trim().isLength({ max: 500 }),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const files = req.files as Express.Multer.File[];

            if (!files || files.length === 0) {
                return res.status(400).json({ error: 'No files uploaded' });
            }

            const fileRecords = files.map(file => {
                const record = {
                    id: `file-${Date.now()}-${Math.random().toString(36).substring(7)}`,
                    originalName: file.originalname,
                    filename: file.filename,
                    mimetype: file.mimetype,
                    size: file.size,
                    path: file.path,
                    description: req.body.description || '',
                    uploadedBy: req.user?.id,
                    uploadedAt: new Date().toISOString()
                };
                uploadedFiles.push(record);
                return record;
            });

            res.json({
                message: `${files.length} files uploaded successfully`,
                files: fileRecords.map(record => ({
                    id: record.id,
                    originalName: record.originalName,
                    size: record.size,
                    mimetype: record.mimetype,
                    uploadedAt: record.uploadedAt
                }))
            });
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @swagger
 * /files:
 *   get:
 *     summary: Get list of uploaded files
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [document, image, video, other]
 *       - in: query
 *         name: mimetype
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of files
 *       401:
 *         description: Authentication required
 */
router.get('/',
    authenticateToken,
    (req: AuthenticatedRequest, res: Response) => {
        let files = uploadedFiles.filter(file => file.uploadedBy === req.user?.id);

        if (req.query.category) {
            files = files.filter(file => file.category === req.query.category);
        }

        if (req.query.mimetype) {
            files = files.filter(file => file.mimetype.includes(req.query.mimetype as string));
        }

        res.json({
            files: files.map(file => ({
                id: file.id,
                originalName: file.originalName,
                size: file.size,
                mimetype: file.mimetype,
                description: file.description,
                category: file.category,
                uploadedAt: file.uploadedAt
            })),
            total: files.length
        });
    }
);

/**
 * @swagger
 * /files/{id}:
 *   get:
 *     summary: Get file details
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File details
 *       404:
 *         description: File not found
 *       401:
 *         description: Authentication required
 */
router.get('/:id',
    authenticateToken,
    (req: AuthenticatedRequest, res: Response) => {
        const file = uploadedFiles.find(f => f.id === req.params.id && f.uploadedBy === req.user?.id);

        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }

        res.json({
            id: file.id,
            originalName: file.originalName,
            filename: file.filename,
            size: file.size,
            mimetype: file.mimetype,
            description: file.description,
            category: file.category,
            uploadedAt: file.uploadedAt,
            path: file.path // Include full path for authenticated user
        });
    }
);

/**
 * @swagger
 * /files/{id}/download:
 *   get:
 *     summary: Download file
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File download
 *         content:
 *           application/octet-stream:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: File not found
 *       401:
 *         description: Authentication required
 */
router.get('/:id/download',
    authenticateToken,
    (req: AuthenticatedRequest, res: Response) => {
        const file = uploadedFiles.find(f => f.id === req.params.id && f.uploadedBy === req.user?.id);

        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }

        // In a real application, you'd stream the file from storage
        res.download(file.path, file.originalName, (err) => {
            if (err) {
                res.status(500).json({ error: 'Error downloading file' });
            }
        });
    }
);

/**
 * @swagger
 * /files/{id}:
 *   delete:
 *     summary: Delete file
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File deleted successfully
 *       404:
 *         description: File not found
 *       401:
 *         description: Authentication required
 */
router.delete('/:id',
    authenticateToken,
    (req: AuthenticatedRequest, res: Response) => {
        const fileIndex = uploadedFiles.findIndex(f => f.id === req.params.id && f.uploadedBy === req.user?.id);

        if (fileIndex === -1) {
            return res.status(404).json({ error: 'File not found' });
        }

        const deletedFile = uploadedFiles.splice(fileIndex, 1)[0];

        // In a real application, you'd also delete the physical file
        // fs.unlinkSync(deletedFile.path);

        res.json({
            message: 'File deleted successfully',
            file: {
                id: deletedFile.id,
                originalName: deletedFile.originalName
            }
        });
    }
);

// File upload with custom field names (different pattern for scanners to detect)
const customUpload = multer({
    dest: './uploads/custom/',
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

router.post('/custom-upload',
    customUpload.fields([
        { name: 'document', maxCount: 1 },
        { name: 'avatar', maxCount: 1 },
        { name: 'attachments', maxCount: 3 }
    ]),
    (req: Request, res: Response) => {
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };

        res.json({
            message: 'Custom upload successful',
            uploadedFields: Object.keys(files),
            fileCount: Object.values(files).reduce((sum, arr) => sum + arr.length, 0)
        });
    }
);

export default router;
