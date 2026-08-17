import { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { ValidationError } from './errorHandler';

export const validateRequest = (req: Request, res: Response, next: NextFunction): void => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        throw new ValidationError(`Validation failed: ${errors.array().map(err => err.msg).join(', ')}`);
    }
    next();
};

// Common validation rules
export const userValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
    body('name').trim().isLength({ min: 2, max: 50 }),
    validateRequest
];

export const loginValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
    validateRequest
];

export const idValidation = [
    param('id').isUUID().withMessage('Invalid ID format'),
    validateRequest
];

export const paginationValidation = [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('sort').optional().isIn(['asc', 'desc']),
    validateRequest
];

export const fileUploadValidation = [
    body('description').optional().trim().isLength({ max: 500 }),
    body('category').optional().isIn(['document', 'image', 'video', 'other']),
    validateRequest
];

export const apiKeyValidation = [
    body('name').trim().isLength({ min: 3, max: 50 }),
    body('permissions').isArray().notEmpty(),
    body('expiresAt').optional().isISO8601(),
    validateRequest
];
