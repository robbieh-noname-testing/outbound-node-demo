import { Router, Request, Response, NextFunction } from 'express';
import { body, query } from 'express-validator';
import { authenticateToken, requireRole, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { NotFoundError } from '../middleware/errorHandler';

const router = Router();

// Mock admin data
const systemLogs: any[] = [];
const apiKeys: any[] = [
    { id: 'key-1', name: 'External Service', permissions: ['read'], createdAt: '2024-01-01T00:00:00Z', lastUsed: '2024-01-15T10:30:00Z' },
    { id: 'key-2', name: 'Admin Tool', permissions: ['read', 'write', 'delete'], createdAt: '2024-01-05T00:00:00Z', lastUsed: '2024-01-16T14:20:00Z' }
];

// All admin routes require admin role
router.use(authenticateToken);
router.use(requireRole('admin'));

/**
 * @swagger
 * /admin/dashboard:
 *   get:
 *     summary: Get admin dashboard data
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.get('/dashboard', (req: AuthenticatedRequest, res: Response) => {
    res.json({
        dashboard: {
            totalUsers: 150,
            activeUsers: 120,
            totalOrders: 1250,
            revenue: 45720.50,
            systemHealth: {
                status: 'healthy',
                uptime: process.uptime(),
                memoryUsage: process.memoryUsage(),
                cpuUsage: process.cpuUsage()
            },
            recentActivity: [
                { type: 'user_registration', count: 5, timestamp: new Date().toISOString() },
                { type: 'order_created', count: 12, timestamp: new Date().toISOString() },
                { type: 'api_calls', count: 1540, timestamp: new Date().toISOString() }
            ]
        },
        timestamp: new Date().toISOString()
    });
});

/**
 * @swagger
 * /admin/users:
 *   get:
 *     summary: Get all users (admin view)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, banned]
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [user, admin, moderator]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *     responses:
 *       200:
 *         description: List of all users with admin details
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.get('/users',
    [
        query('status').optional().isIn(['active', 'inactive', 'banned']),
        query('role').optional().isIn(['user', 'admin', 'moderator']),
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100 }),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        // Mock admin user data with sensitive information
        const adminUsers = [
            {
                id: '1',
                email: 'john@example.com',
                name: 'John Doe',
                role: 'user',
                status: 'active',
                lastLogin: '2024-01-15T10:30:00Z',
                ipAddress: '192.168.1.100',
                registrationDate: '2023-06-15T09:20:00Z',
                totalOrders: 5,
                totalSpent: 299.95
            },
            {
                id: '2',
                email: 'admin@example.com',
                name: 'Admin User',
                role: 'admin',
                status: 'active',
                lastLogin: '2024-01-16T14:45:00Z',
                ipAddress: '10.0.1.50',
                registrationDate: '2023-01-01T00:00:00Z',
                totalOrders: 0,
                totalSpent: 0
            }
        ];

        let filteredUsers = [...adminUsers];

        if (req.query.status) {
            filteredUsers = filteredUsers.filter(user => user.status === req.query.status);
        }

        if (req.query.role) {
            filteredUsers = filteredUsers.filter(user => user.role === req.query.role);
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

        res.json({
            users: paginatedUsers,
            pagination: {
                page,
                limit,
                total: filteredUsers.length,
                totalPages: Math.ceil(filteredUsers.length / limit)
            },
            adminMetadata: {
                requestedBy: req.user?.email,
                requestedAt: new Date().toISOString()
            }
        });
    }
);

/**
 * @swagger
 * /admin/users/{id}/ban:
 *   post:
 *     summary: Ban a user
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - reason
 *             properties:
 *               reason:
 *                 type: string
 *                 minLength: 10
 *               duration:
 *                 type: string
 *                 description: Duration in days, or 'permanent'
 *     responses:
 *       200:
 *         description: User banned successfully
 *       400:
 *         description: Invalid request data
 *       404:
 *         description: User not found
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.post('/users/:id/ban',
    [
        body('reason').isLength({ min: 10, max: 500 }),
        body('duration').notEmpty(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { id } = req.params;
        const { reason, duration } = req.body;

        // In a real application, you'd update the user in the database
        const banRecord = {
            userId: id,
            bannedBy: req.user?.id,
            reason,
            duration,
            bannedAt: new Date().toISOString(),
            active: true
        };

        res.json({
            message: `User ${id} has been banned`,
            banRecord,
            adminAction: {
                performedBy: req.user?.email,
                timestamp: new Date().toISOString()
            }
        });
    }
);

/**
 * @swagger
 * /admin/logs:
 *   get:
 *     summary: Get system logs
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: level
 *         schema:
 *           type: string
 *           enum: [error, warn, info, debug]
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           default: 100
 *     responses:
 *       200:
 *         description: System logs
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.get('/logs',
    requirePermission('admin'),
    [
        query('level').optional().isIn(['error', 'warn', 'info', 'debug']),
        query('startDate').optional().isISO8601(),
        query('endDate').optional().isISO8601(),
        query('limit').optional().isInt({ min: 1, max: 1000 }),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        // Generate mock logs if empty
        if (systemLogs.length === 0) {
            const levels = ['error', 'warn', 'info', 'debug'];
            for (let i = 0; i < 50; i++) {
                systemLogs.push({
                    id: `log-${i}`,
                    level: levels[Math.floor(Math.random() * levels.length)],
                    message: `System log message ${i}`,
                    timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
                    source: 'api-server',
                    metadata: {
                        userId: Math.random() > 0.5 ? `user-${Math.floor(Math.random() * 100)}` : null,
                        endpoint: `/api/v${Math.floor(Math.random() * 2) + 1}/test`,
                        responseTime: Math.floor(Math.random() * 1000)
                    }
                });
            }
        }

        let filteredLogs = [...systemLogs];

        if (req.query.level) {
            filteredLogs = filteredLogs.filter(log => log.level === req.query.level);
        }

        if (req.query.startDate && typeof req.query.startDate === 'string') {
            const startDate = req.query.startDate;
            filteredLogs = filteredLogs.filter(log => log.timestamp >= startDate);
        }

        if (req.query.endDate && typeof req.query.endDate === 'string') {
            const endDate = req.query.endDate;
            filteredLogs = filteredLogs.filter(log => log.timestamp <= endDate);
        }

        const limit = parseInt(req.query.limit as string) || 100;
        const limitedLogs = filteredLogs.slice(0, limit);

        res.json({
            logs: limitedLogs,
            meta: {
                total: filteredLogs.length,
                returned: limitedLogs.length,
                filters: {
                    level: req.query.level,
                    startDate: req.query.startDate,
                    endDate: req.query.endDate
                },
                accessedBy: req.user?.email,
                accessedAt: new Date().toISOString()
            }
        });
    }
);

/**
 * @swagger
 * /admin/api-keys:
 *   get:
 *     summary: Get all API keys
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of API keys
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.get('/api-keys', (req: AuthenticatedRequest, res: Response) => {
    res.json({
        apiKeys: apiKeys.map(key => ({
            ...key,
            // Don't expose the actual key value
            key: `${key.id.substring(0, 8)}...`
        })),
        total: apiKeys.length
    });
});

/**
 * @swagger
 * /admin/api-keys:
 *   post:
 *     summary: Create new API key
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - permissions
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 50
 *               permissions:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [read, write, delete, admin]
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: API key created successfully
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.post('/api-keys',
    [
        body('name').trim().isLength({ min: 3, max: 50 }),
        body('permissions').isArray().notEmpty(),
        body('expiresAt').optional().isISO8601(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { name, permissions, expiresAt } = req.body;

        const newApiKey = {
            id: `key-${Date.now()}`,
            key: `ak_${Math.random().toString(36).substring(2)}${Math.random().toString(36).substring(2)}`,
            name,
            permissions,
            createdAt: new Date().toISOString(),
            createdBy: req.user?.id,
            expiresAt,
            lastUsed: null,
            active: true
        };

        apiKeys.push(newApiKey);

        res.status(201).json({
            message: 'API key created successfully',
            apiKey: {
                id: newApiKey.id,
                key: newApiKey.key, // Only show full key on creation
                name: newApiKey.name,
                permissions: newApiKey.permissions,
                createdAt: newApiKey.createdAt,
                expiresAt: newApiKey.expiresAt
            }
        });
    }
);

/**
 * @swagger
 * /admin/api-keys/{id}:
 *   delete:
 *     summary: Revoke API key
 *     tags: [Admin]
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
 *         description: API key revoked successfully
 *       404:
 *         description: API key not found
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 */
router.delete('/api-keys/:id', (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const keyIndex = apiKeys.findIndex(key => key.id === id);

        if (keyIndex === -1) {
            throw new NotFoundError(`API key with ID ${id} not found`);
        }

        const revokedKey = apiKeys.splice(keyIndex, 1)[0];

        res.json({
            message: 'API key revoked successfully',
            revokedKey: {
                id: revokedKey.id,
                name: revokedKey.name,
                revokedAt: new Date().toISOString(),
                revokedBy: req.user?.email
            }
        });
    } catch (error) {
        next(error);
    }
});

// Dangerous admin endpoint (for testing security scanners)
router.post('/execute',
    requirePermission('admin'),
    [
        body('command').notEmpty(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { command } = req.body;

        // This is intentionally vulnerable for testing purposes
        // In a real application, this should NEVER exist
        res.json({
            warning: 'This is a dangerous endpoint for testing purposes only',
            command,
            message: 'Command execution simulated (not actually executed)',
            executedBy: req.user?.email,
            timestamp: new Date().toISOString()
        });
    }
);

export default router;
