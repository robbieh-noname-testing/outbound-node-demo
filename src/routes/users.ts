import { Router, Request, Response, NextFunction } from 'express';
import { param, query } from 'express-validator';
import { authenticateToken, requireRole, optionalAuth, AuthenticatedRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { NotFoundError } from '../middleware/errorHandler';

const router = Router();

// Mock user data
const mockUsers = [
    { id: '1', name: 'John Doe', email: 'john@example.com', role: 'user', active: true },
    { id: '2', name: 'Jane Smith', email: 'jane@example.com', role: 'admin', active: true },
    { id: '3', name: 'Bob Johnson', email: 'bob@example.com', role: 'moderator', active: false }
];

/**
 * @swagger
 * /users:
 *   get:
 *     summary: Get list of users
 *     tags: [Users]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [user, admin, moderator]
 *       - in: query
 *         name: active
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: List of users
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 users:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/User'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 */
router.get('/',
    optionalAuth,
    [
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100 }),
        query('role').optional().isIn(['user', 'admin', 'moderator']),
        query('active').optional().isBoolean(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const role = req.query.role as string;
        const active = req.query.active;

        let filteredUsers = [...mockUsers];

        if (role) {
            filteredUsers = filteredUsers.filter(user => user.role === role);
        }

        if (active !== undefined) {
            filteredUsers = filteredUsers.filter(user => user.active === (active === 'true'));
        }

        // Pagination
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
            }
        });
    }
);

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get user by ID
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       404:
 *         description: User not found
 */
router.get('/:id',
    [param('id').notEmpty(), validateRequest],
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const { id } = req.params;
            const user = mockUsers.find(u => u.id === id);

            if (!user) {
                throw new NotFoundError(`User with ID ${id} not found`);
            }

            res.json(user);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @swagger
 * /users/{id}:
 *   put:
 *     summary: Update user
 *     tags: [Users]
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
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               role:
 *                 type: string
 *                 enum: [user, admin, moderator]
 *               active:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User updated successfully
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: User not found
 */
router.put('/:id',
    authenticateToken,
    requireRole('admin', 'moderator'),
    [param('id').notEmpty(), validateRequest],
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const { id } = req.params;
            const updates = req.body;

            const userIndex = mockUsers.findIndex(u => u.id === id);
            if (userIndex === -1) {
                throw new NotFoundError(`User with ID ${id} not found`);
            }

            mockUsers[userIndex] = { ...mockUsers[userIndex], ...updates };

            res.json({
                message: 'User updated successfully',
                user: mockUsers[userIndex]
            });
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @swagger
 * /users/{id}:
 *   delete:
 *     summary: Delete user
 *     tags: [Users]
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
 *         description: User deleted successfully
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: User not found
 */
router.delete('/:id',
    authenticateToken,
    requireRole('admin'),
    [param('id').notEmpty(), validateRequest],
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const { id } = req.params;
            const userIndex = mockUsers.findIndex(u => u.id === id);

            if (userIndex === -1) {
                throw new NotFoundError(`User with ID ${id} not found`);
            }

            const deletedUser = mockUsers.splice(userIndex, 1)[0];

            res.json({
                message: 'User deleted successfully',
                user: deletedUser
            });
        } catch (error) {
            next(error);
        }
    }
);

// Complex route with multiple parameters and middleware
router.get('/:id/activity/:activityId',
    authenticateToken,
    [
        param('id').notEmpty(),
        param('activityId').isUUID(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { id, activityId } = req.params;

        res.json({
            message: 'User activity retrieved',
            userId: id,
            activityId,
            activity: {
                type: 'login',
                timestamp: new Date().toISOString(),
                ip: req.ip,
                userAgent: req.get('User-Agent')
            }
        });
    }
);

// Route with custom middleware
const customUserMiddleware = (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Custom-Header', 'UserRoute');
    next();
};

router.get('/:id/profile',
    customUserMiddleware,
    optionalAuth,
    (req: AuthenticatedRequest, res: Response) => {
        const { id } = req.params;
        const user = mockUsers.find(u => u.id === id);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Return different data based on authentication
        if (req.user && (req.user.id === id || req.user.role === 'admin')) {
            res.json({
                ...user,
                privateData: {
                    lastLogin: new Date().toISOString(),
                    preferences: { theme: 'dark', notifications: true }
                }
            });
        } else {
            res.json({
                id: user.id,
                name: user.name,
                role: user.role
            });
        }
    }
);

export default router;
