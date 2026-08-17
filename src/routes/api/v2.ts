import { Router, Request, Response, NextFunction } from 'express';
import { query, body, param } from 'express-validator';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validation';

const router = Router();

// API v2 with enhanced data structure
const mockDataV2 = {
    products: [
        {
            id: '550e8400-e29b-41d4-a716-446655440000',
            name: 'Gaming Laptop',
            price: 1299.99,
            category: 'electronics',
            metadata: {
                brand: 'TechCorp',
                model: 'GL-2024',
                specifications: {
                    cpu: 'Intel i7',
                    ram: '32GB',
                    storage: '1TB SSD'
                },
                tags: ['gaming', 'high-performance', 'portable']
            },
            createdAt: '2024-01-15T10:30:00Z',
            updatedAt: '2024-01-15T10:30:00Z'
        },
        {
            id: '550e8400-e29b-41d4-a716-446655440001',
            name: 'Smartphone Pro',
            price: 899.99,
            category: 'electronics',
            metadata: {
                brand: 'PhoneCorp',
                model: 'SP-Pro-2024',
                specifications: {
                    screen: '6.7 inch OLED',
                    camera: '108MP Triple',
                    battery: '5000mAh'
                },
                tags: ['smartphone', 'professional', 'camera']
            },
            createdAt: '2024-01-10T14:20:00Z',
            updatedAt: '2024-01-12T09:15:00Z'
        }
    ],
    analytics: {
        totalViews: 15420,
        uniqueUsers: 8750,
        conversionRate: 0.034,
        lastUpdated: new Date().toISOString()
    }
};

/**
 * @swagger
 * /api/v2/products:
 *   get:
 *     summary: Get products with enhanced filtering (API v2)
 *     tags: [API v2]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in product name and metadata
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: brand
 *         schema:
 *           type: string
 *       - in: query
 *         name: tags
 *         schema:
 *           type: string
 *         description: Comma-separated list of tags
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [name, price, createdAt, updatedAt]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *       - in: query
 *         name: includeMetadata
 *         schema:
 *           type: boolean
 *           default: false
 *     responses:
 *       200:
 *         description: Enhanced list of products
 */
router.get('/products',
    [
        query('search').optional().isLength({ min: 1, max: 100 }),
        query('category').optional().isAlpha(),
        query('brand').optional().isLength({ min: 1, max: 50 }),
        query('tags').optional().isLength({ min: 1, max: 200 }),
        query('sortBy').optional().isIn(['name', 'price', 'createdAt', 'updatedAt']),
        query('sortOrder').optional().isIn(['asc', 'desc']),
        query('includeMetadata').optional().isBoolean(),
        validateRequest
    ],
    (req: Request, res: Response) => {
        let products = [...mockDataV2.products];

        // Search functionality
        if (req.query.search) {
            const searchTerm = (req.query.search as string).toLowerCase();
            products = products.filter(p =>
                p.name.toLowerCase().includes(searchTerm) ||
                p.metadata.brand.toLowerCase().includes(searchTerm) ||
                p.metadata.model.toLowerCase().includes(searchTerm)
            );
        }

        // Category filter
        if (req.query.category) {
            products = products.filter(p => p.category === req.query.category);
        }

        // Brand filter
        if (req.query.brand) {
            products = products.filter(p =>
                p.metadata.brand.toLowerCase() === (req.query.brand as string).toLowerCase()
            );
        }

        // Tags filter
        if (req.query.tags) {
            const tags = (req.query.tags as string).split(',').map(tag => tag.trim().toLowerCase());
            products = products.filter(p =>
                tags.some(tag => p.metadata.tags.includes(tag))
            );
        }

        // Sorting
        const sortBy = req.query.sortBy as string || 'createdAt';
        const sortOrder = req.query.sortOrder as string || 'desc';

        products.sort((a: any, b: any) => {
            let aValue = a[sortBy];
            let bValue = b[sortBy];

            if (sortBy === 'price') {
                aValue = parseFloat(aValue);
                bValue = parseFloat(bValue);
            }

            if (sortOrder === 'asc') {
                return aValue > bValue ? 1 : -1;
            } else {
                return aValue < bValue ? 1 : -1;
            }
        });

        // Include/exclude metadata
        const includeMetadata = req.query.includeMetadata === 'true';
        const responseProducts = includeMetadata
            ? products
            : products.map(({ metadata, ...product }) => product as any);

        res.json({
            version: 'v2',
            products: responseProducts,
            meta: {
                total: responseProducts.length,
                filters: {
                    search: req.query.search,
                    category: req.query.category,
                    brand: req.query.brand,
                    tags: req.query.tags
                },
                sorting: {
                    sortBy,
                    sortOrder
                },
                timestamp: new Date().toISOString()
            }
        });
    }
);

/**
 * @swagger
 * /api/v2/products/{id}:
 *   get:
 *     summary: Get product by UUID (API v2)
 *     tags: [API v2]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Enhanced product details
 *       400:
 *         description: Invalid UUID format
 *       404:
 *         description: Product not found
 */
router.get('/products/:id',
    [
        param('id').isUUID().withMessage('Invalid UUID format'),
        validateRequest
    ],
    (req: Request, res: Response) => {
        const { id } = req.params;
        const product = mockDataV2.products.find(p => p.id === id);

        if (!product) {
            return res.status(404).json({
                error: 'Product not found',
                version: 'v2',
                productId: id
            });
        }

        res.json({
            version: 'v2',
            product,
            relatedProducts: mockDataV2.products
                .filter(p => p.id !== id && p.category === product.category)
                .slice(0, 3)
                .map(p => ({ id: p.id, name: p.name, price: p.price }))
        });
    }
);

/**
 * @swagger
 * /api/v2/products:
 *   post:
 *     summary: Create new product (API v2)
 *     tags: [API v2]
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
 *               - price
 *               - category
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               price:
 *                 type: number
 *                 minimum: 0
 *               category:
 *                 type: string
 *               metadata:
 *                 type: object
 *                 properties:
 *                   brand:
 *                     type: string
 *                   model:
 *                     type: string
 *                   tags:
 *                     type: array
 *                     items:
 *                       type: string
 *     responses:
 *       201:
 *         description: Product created successfully
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.post('/products',
    authenticateToken,
    requirePermission('write'),
    [
        body('name').isLength({ min: 1, max: 100 }),
        body('price').isFloat({ min: 0 }),
        body('category').isAlpha(),
        body('metadata.brand').optional().isLength({ min: 1, max: 50 }),
        body('metadata.model').optional().isLength({ min: 1, max: 50 }),
        body('metadata.tags').optional().isArray(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { name, price, category, metadata = {} } = req.body;

        const newProduct = {
            id: `550e8400-e29b-41d4-a716-${Date.now()}`,
            name,
            price,
            category,
            metadata: {
                brand: metadata.brand || 'Unknown',
                model: metadata.model || 'N/A',
                specifications: metadata.specifications || {},
                tags: metadata.tags || []
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        mockDataV2.products.push(newProduct);

        res.status(201).json({
            version: 'v2',
            message: 'Product created successfully',
            product: newProduct,
            creator: {
                id: req.user?.id,
                email: req.user?.email
            }
        });
    }
);

/**
 * @swagger
 * /api/v2/analytics:
 *   get:
 *     summary: Get analytics data (API v2)
 *     tags: [API v2]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: metrics
 *         schema:
 *           type: string
 *         description: Comma-separated list of metrics
 *     responses:
 *       200:
 *         description: Analytics data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/analytics',
    authenticateToken,
    requirePermission('read'),
    [
        query('dateFrom').optional().isISO8601(),
        query('dateTo').optional().isISO8601(),
        query('metrics').optional().isLength({ min: 1, max: 200 }),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const requestedMetrics = req.query.metrics ?
            (req.query.metrics as string).split(',').map(m => m.trim()) :
            ['totalViews', 'uniqueUsers', 'conversionRate'];

        const filteredAnalytics: any = {};
        requestedMetrics.forEach(metric => {
            if (mockDataV2.analytics[metric as keyof typeof mockDataV2.analytics] !== undefined) {
                filteredAnalytics[metric] = mockDataV2.analytics[metric as keyof typeof mockDataV2.analytics];
            }
        });

        res.json({
            version: 'v2',
            analytics: filteredAnalytics,
            meta: {
                dateFrom: req.query.dateFrom,
                dateTo: req.query.dateTo,
                requestedMetrics,
                generatedAt: new Date().toISOString(),
                requestedBy: req.user?.email
            }
        });
    }
);

// Bulk operations endpoint
router.post('/products/bulk',
    authenticateToken,
    requirePermission('write'),
    [
        body('operation').isIn(['update', 'delete']),
        body('productIds').isArray().notEmpty(),
        body('data').optional().isObject(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { operation, productIds, data } = req.body;
        const results: any[] = [];

        productIds.forEach((id: string) => {
            const productIndex = mockDataV2.products.findIndex(p => p.id === id);

            if (productIndex === -1) {
                results.push({ id, status: 'not_found' });
                return;
            }

            if (operation === 'update' && data) {
                mockDataV2.products[productIndex] = {
                    ...mockDataV2.products[productIndex],
                    ...data,
                    updatedAt: new Date().toISOString()
                };
                results.push({ id, status: 'updated' });
            } else if (operation === 'delete') {
                mockDataV2.products.splice(productIndex, 1);
                results.push({ id, status: 'deleted' });
            }
        });

        res.json({
            version: 'v2',
            message: `Bulk ${operation} completed`,
            results,
            meta: {
                totalProcessed: productIds.length,
                successful: results.filter(r => r.status !== 'not_found').length,
                failed: results.filter(r => r.status === 'not_found').length
            }
        });
    }
);

export default router;
