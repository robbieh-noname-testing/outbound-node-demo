import { Router, Request, Response, NextFunction } from 'express';
import { query, body } from 'express-validator';
import { authenticateToken, apiKeyAuth, AuthenticatedRequest } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validation';
import { publicRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

// Mock data for API v1
const mockData = {
    products: [
        { id: 1, name: 'Laptop', price: 999.99, category: 'electronics' },
        { id: 2, name: 'Phone', price: 599.99, category: 'electronics' },
        { id: 3, name: 'Book', price: 19.99, category: 'books' }
    ],
    orders: [
        { id: 'order-1', userId: '1', total: 999.99, status: 'completed' },
        { id: 'order-2', userId: '2', total: 599.99, status: 'pending' }
    ]
};

/**
 * @swagger
 * /api/v1/products:
 *   get:
 *     summary: Get products (API v1)
 *     tags: [API v1]
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: List of products
 */
router.get('/products',
    publicRateLimiter,
    [
        query('category').optional().isAlpha(),
        query('minPrice').optional().isFloat({ min: 0 }),
        query('maxPrice').optional().isFloat({ min: 0 }),
        validateRequest
    ],
    (req: Request, res: Response) => {
        let products = [...mockData.products];

        if (req.query.category) {
            products = products.filter(p => p.category === req.query.category);
        }

        if (req.query.minPrice) {
            products = products.filter(p => p.price >= parseFloat(req.query.minPrice as string));
        }

        if (req.query.maxPrice) {
            products = products.filter(p => p.price <= parseFloat(req.query.maxPrice as string));
        }

        res.json({
            version: 'v1',
            products,
            meta: {
                total: products.length,
                timestamp: new Date().toISOString()
            }
        });
    }
);

/**
 * @swagger
 * /api/v1/products/{id}:
 *   get:
 *     summary: Get product by ID (API v1)
 *     tags: [API v1]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Product details
 *       404:
 *         description: Product not found
 */
router.get('/products/:id', (req: Request, res: Response) => {
    const productId = parseInt(req.params.id);
    const product = mockData.products.find(p => p.id === productId);

    if (!product) {
        return res.status(404).json({ error: 'Product not found' });
    }

    res.json({
        version: 'v1',
        product
    });
});

/**
 * @swagger
 * /api/v1/orders:
 *   get:
 *     summary: Get user orders (API v1)
 *     tags: [API v1]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of orders
 *       401:
 *         description: Authentication required
 */
router.get('/orders',
    authenticateToken,
    (req: AuthenticatedRequest, res: Response) => {
        const userOrders = mockData.orders.filter(order => order.userId === req.user?.id);

        res.json({
            version: 'v1',
            orders: userOrders,
            meta: {
                userId: req.user?.id,
                total: userOrders.length
            }
        });
    }
);

/**
 * @swagger
 * /api/v1/orders:
 *   post:
 *     summary: Create new order (API v1)
 *     tags: [API v1]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - productId
 *               - quantity
 *             properties:
 *               productId:
 *                 type: integer
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *     responses:
 *       201:
 *         description: Order created successfully
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Authentication required
 */
router.post('/orders',
    authenticateToken,
    [
        body('productId').isInt({ min: 1 }),
        body('quantity').isInt({ min: 1 }),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const { productId, quantity } = req.body;
        const product = mockData.products.find(p => p.id === productId);

        if (!product) {
            return res.status(400).json({ error: 'Product not found' });
        }

        const newOrder = {
            id: `order-${Date.now()}`,
            userId: req.user?.id || 'unknown',
            productId,
            quantity,
            total: product.price * quantity,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        mockData.orders.push(newOrder);

        res.status(201).json({
            version: 'v1',
            message: 'Order created successfully',
            order: newOrder
        });
    }
);

// API Key protected endpoint
/**
 * @swagger
 * /api/v1/admin/stats:
 *   get:
 *     summary: Get admin statistics (API v1)
 *     tags: [API v1]
 *     security:
 *       - apiKeyAuth: []
 *     responses:
 *       200:
 *         description: Admin statistics
 *       401:
 *         description: API key required
 */
router.get('/admin/stats',
    apiKeyAuth,
    (req: Request, res: Response) => {
        res.json({
            version: 'v1',
            stats: {
                totalProducts: mockData.products.length,
                totalOrders: mockData.orders.length,
                completedOrders: mockData.orders.filter(o => o.status === 'completed').length,
                totalRevenue: mockData.orders.reduce((sum, order) => sum + order.total, 0),
                generatedAt: new Date().toISOString()
            }
        });
    }
);

// Async/await endpoint with error handling
router.get('/async-data', async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Simulate async operation
        await new Promise(resolve => setTimeout(resolve, 100));

        const data = await fetchAsyncData();

        res.json({
            version: 'v1',
            data,
            async: true
        });
    } catch (error) {
        next(error);
    }
});

async function fetchAsyncData(): Promise<any> {
    // Simulate async data fetching
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve({
                timestamp: new Date().toISOString(),
                randomValue: Math.random(),
                processId: process.pid
            });
        }, 50);
    });
}

// PATCH endpoint for partial updates
router.patch('/products/:id',
    authenticateToken,
    [
        body('name').optional().isLength({ min: 1, max: 100 }),
        body('price').optional().isFloat({ min: 0 }),
        body('category').optional().isAlpha(),
        validateRequest
    ],
    (req: AuthenticatedRequest, res: Response) => {
        const productId = parseInt(req.params.id);
        const productIndex = mockData.products.findIndex(p => p.id === productId);

        if (productIndex === -1) {
            return res.status(404).json({ error: 'Product not found' });
        }

        const updates = req.body;
        mockData.products[productIndex] = { ...mockData.products[productIndex], ...updates };

        res.json({
            version: 'v1',
            message: 'Product updated successfully',
            product: mockData.products[productIndex]
        });
    }
);

export default router;
