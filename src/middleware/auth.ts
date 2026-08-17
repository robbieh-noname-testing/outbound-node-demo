import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticationError, AuthorizationError } from './errorHandler';

export interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string;
        permissions: string[];
    };
    file?: Express.Multer.File;
    files?: Express.Multer.File[] | { [fieldname: string]: Express.Multer.File[] };
}

export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        throw new AuthenticationError('Access token required');
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
        req.user = decoded;
        next();
    } catch (error) {
        throw new AuthenticationError('Invalid or expired token');
    }
};

export const requireRole = (...roles: string[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
        if (!req.user) {
            throw new AuthenticationError('Authentication required');
        }

        if (!roles.includes(req.user.role)) {
            throw new AuthorizationError(`Required role: ${roles.join(' or ')}`);
        }

        next();
    };
};

export const requirePermission = (...permissions: string[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
        if (!req.user) {
            throw new AuthenticationError('Authentication required');
        }

        const hasPermission = permissions.some(permission =>
            req.user?.permissions.includes(permission)
        );

        if (!hasPermission) {
            throw new AuthorizationError(`Required permission: ${permissions.join(' or ')}`);
        }

        next();
    };
};

export const optionalAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
            req.user = decoded;
        } catch (error) {
            // Ignore token errors for optional auth
        }
    }

    next();
};

export const apiKeyAuth = (req: Request, res: Response, next: NextFunction): void => {
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
        throw new AuthenticationError('API key required');
    }

    // In a real app, you'd validate against a database
    const validApiKeys = [
        process.env.EXTERNAL_API_KEY,
        process.env.ADMIN_API_KEY
    ];

    if (!validApiKeys.includes(apiKey)) {
        throw new AuthenticationError('Invalid API key');
    }

    next();
};
