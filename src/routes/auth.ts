import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { body } from 'express-validator';
import { authRateLimiter } from '../middleware/rateLimiter';
import { validateRequest } from '../middleware/validation';
import { AuthenticationError, ValidationError } from '../middleware/errorHandler';

const router = Router();

// Mock user database (in a real app, this would be a database)
const users = [
    {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'admin@example.com',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
        name: 'Admin User',
        role: 'admin',
        permissions: ['read', 'write', 'delete', 'admin']
    },
    {
        id: '550e8400-e29b-41d4-a716-446655440001',
        email: 'user@example.com',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
        name: 'Regular User',
        role: 'user',
        permissions: ['read', 'write']
    }
];

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Authenticate user and return JWT token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         description: Invalid credentials
 */
router.post('/login',
    authRateLimiter,
    [
        body('email').isEmail().normalizeEmail(),
        body('password').notEmpty(),
        validateRequest
    ],
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { email, password } = req.body;

            const user = users.find(u => u.email === email);
            if (!user) {
                throw new AuthenticationError('Invalid credentials');
            }

            const isValidPassword = await bcrypt.compare(password, user.password);
            if (!isValidPassword) {
                throw new AuthenticationError('Invalid credentials');
            }

            const jwtSecret: string = process.env.JWT_SECRET || 'fallback-secret';
            const jwtExpiry: string = process.env.JWT_EXPIRES_IN || '24h';

            const token = jwt.sign(
                {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    permissions: user.permissions
                },
                jwtSecret,
                { expiresIn: jwtExpiry } as jwt.SignOptions
            );

            res.json({
                message: 'Login successful',
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role
                }
            });
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - name
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *               name:
 *                 type: string
 *                 minLength: 2
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Validation error or user already exists
 */
router.post('/register',
    authRateLimiter,
    [
        body('email').isEmail().normalizeEmail(),
        body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
        body('name').trim().isLength({ min: 2, max: 50 }),
        validateRequest
    ],
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { email, password, name } = req.body;

            // Check if user already exists
            const existingUser = users.find(u => u.email === email);
            if (existingUser) {
                throw new ValidationError('User with this email already exists');
            }

            const hashedPassword = await bcrypt.hash(password, 10);
            const newUser = {
                id: `550e8400-e29b-41d4-a716-${Date.now()}`,
                email,
                password: hashedPassword,
                name,
                role: 'user',
                permissions: ['read', 'write']
            };

            users.push(newUser);

            res.status(201).json({
                message: 'User created successfully',
                user: {
                    id: newUser.id,
                    email: newUser.email,
                    name: newUser.name,
                    role: newUser.role
                }
            });
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Refresh JWT token
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *       401:
 *         description: Invalid or expired token
 */
router.post('/refresh', (req: Request, res: Response, next: NextFunction) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.split(' ')[1];

        if (!token) {
            throw new AuthenticationError('Token required');
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;

        const jwtSecretRefresh: string = process.env.JWT_SECRET || 'fallback-secret';
        const jwtExpiryRefresh: string = process.env.JWT_EXPIRES_IN || '24h';

        const newToken = jwt.sign(
            {
                id: decoded.id,
                email: decoded.email,
                role: decoded.role,
                permissions: decoded.permissions
            },
            jwtSecretRefresh,
            { expiresIn: jwtExpiryRefresh } as jwt.SignOptions
        );

        res.json({
            message: 'Token refreshed successfully',
            token: newToken
        });
    } catch (error) {
        next(error);
    }
});

// Password reset endpoints (demonstrating different patterns)
router.post('/forgot-password',
    authRateLimiter,
    [body('email').isEmail(), validateRequest],
    (req: Request, res: Response) => {
        // In a real app, this would send an email
        res.json({ message: 'Password reset email sent (demo mode)' });
    }
);

router.post('/reset-password/:token',
    [
        body('password').isLength({ min: 8 }),
        validateRequest
    ],
    (req: Request, res: Response) => {
        // In a real app, this would validate the token and reset the password
        res.json({ message: 'Password reset successful (demo mode)' });
    }
);

export default router;
