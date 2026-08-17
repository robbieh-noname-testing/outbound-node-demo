import { Router, Request, Response, NextFunction } from 'express';
import axios from 'axios';
import { query, body } from 'express-validator';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();

/**
 * @swagger
 * /proxy/external:
 *   get:
 *     summary: Proxy request to external API
 *     tags: [Proxy]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: url
 *         required: true
 *         schema:
 *           type: string
 *           format: uri
 *         description: External URL to proxy
 *       - in: query
 *         name: timeout
 *         schema:
 *           type: integer
 *           minimum: 1000
 *           maximum: 30000
 *           default: 5000
 *     responses:
 *       200:
 *         description: Proxied response
 *       400:
 *         description: Invalid URL or request
 *       401:
 *         description: Authentication required
 *       502:
 *         description: Bad gateway - external service error
 */
router.get('/external',
    authenticateToken,
    [
        query('url').isURL(),
        query('timeout').optional().isInt({ min: 1000, max: 30000 }),
        validateRequest
    ],
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const { url, timeout = 5000 } = req.query;

            // Security: Only allow certain domains (in a real app)
            const allowedDomains = [
                'httpbin.org',
                'jsonplaceholder.typicode.com',
                'api.github.com'
            ];

            const urlObj = new URL(url as string);
            if (!allowedDomains.includes(urlObj.hostname)) {
                return res.status(400).json({
                    error: 'Domain not allowed',
                    allowedDomains
                });
            }

            const response = await axios.get(url as string, {
                timeout: parseInt(timeout as string),
                headers: {
                    'User-Agent': 'API-Security-Test-Proxy/1.0',
                    'X-Forwarded-For': req.ip,
                    'X-Requested-By': req.user?.email
                }
            });

            res.json({
                proxiedFrom: url,
                status: response.status,
                headers: response.headers,
                data: response.data,
                meta: {
                    proxiedAt: new Date().toISOString(),
                    proxiedBy: req.user?.email,
                    responseTime: response.headers['x-response-time'] || 'unknown'
                }
            });

        } catch (error: any) {
            if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
                res.status(502).json({
                    error: 'Bad gateway',
                    message: 'Could not connect to external service',
                    details: error.message
                });
            } else if (error.code === 'ECONNABORTED') {
                res.status(408).json({
                    error: 'Request timeout',
                    message: 'External service did not respond in time'
                });
            } else {
                next(error);
            }
        }
    }
);

/**
 * @swagger
 * /proxy/webhook:
 *   post:
 *     summary: Proxy webhook to external service
 *     tags: [Proxy]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - targetUrl
 *               - payload
 *             properties:
 *               targetUrl:
 *                 type: string
 *                 format: uri
 *               payload:
 *                 type: object
 *               headers:
 *                 type: object
 *                 additionalProperties:
 *                   type: string
 *     responses:
 *       200:
 *         description: Webhook delivered successfully
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Authentication required
 *       502:
 *         description: Webhook delivery failed
 */
router.post('/webhook',
    authenticateToken,
    [
        body('targetUrl').isURL(),
        body('payload').isObject(),
        body('headers').optional().isObject(),
        validateRequest
    ],
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const { targetUrl, payload, headers = {} } = req.body;

            const webhookHeaders = {
                'Content-Type': 'application/json',
                'User-Agent': 'API-Security-Test-Webhook/1.0',
                'X-Webhook-Source': 'api-security-test',
                'X-Delivered-By': req.user?.email,
                'X-Timestamp': new Date().toISOString(),
                ...headers
            };

            const response = await axios.post(targetUrl, payload, {
                headers: webhookHeaders,
                timeout: 10000
            });

            res.json({
                message: 'Webhook delivered successfully',
                target: targetUrl,
                status: response.status,
                deliveredAt: new Date().toISOString(),
                deliveredBy: req.user?.email,
                response: {
                    status: response.status,
                    headers: response.headers,
                    data: response.data
                }
            });

        } catch (error: any) {
            res.status(502).json({
                error: 'Webhook delivery failed',
                target: req.body.targetUrl,
                message: error.message,
                attemptedAt: new Date().toISOString(),
                attemptedBy: req.user?.email
            });
        }
    }
);

/**
 * @swagger
 * /proxy/redirect:
 *   get:
 *     summary: Redirect to external URL
 *     tags: [Proxy]
 *     parameters:
 *       - in: query
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *           format: uri
 *       - in: query
 *         name: permanent
 *         schema:
 *           type: boolean
 *           default: false
 *     responses:
 *       301:
 *         description: Permanent redirect
 *       302:
 *         description: Temporary redirect
 *       400:
 *         description: Invalid URL
 */
router.get('/redirect',
    [
        query('to').isURL(),
        query('permanent').optional().isBoolean(),
        validateRequest
    ],
    (req: Request, res: Response) => {
        const { to, permanent } = req.query;

        // Log redirect for security monitoring
        console.log(`Redirect requested: ${to} (permanent: ${permanent}) from IP: ${req.ip}`);

        const statusCode = permanent === 'true' ? 301 : 302;
        res.redirect(statusCode, to as string);
    }
);

/**
 * @swagger
 * /proxy/forward:
 *   all:
 *     summary: Forward request to external service (any HTTP method)
 *     tags: [Proxy]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: header
 *         name: X-Target-URL
 *         required: true
 *         schema:
 *           type: string
 *           format: uri
 *     responses:
 *       200:
 *         description: Forwarded response
 *       400:
 *         description: Missing target URL
 *       401:
 *         description: Authentication required
 *       502:
 *         description: Forward failed
 */
router.all('/forward',
    authenticateToken,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const targetUrl = req.headers['x-target-url'] as string;

            if (!targetUrl) {
                return res.status(400).json({
                    error: 'Missing X-Target-URL header'
                });
            }

            // Validate URL
            try {
                new URL(targetUrl);
            } catch {
                return res.status(400).json({
                    error: 'Invalid target URL'
                });
            }

            const forwardHeaders = { ...req.headers };
            delete forwardHeaders['host'];
            delete forwardHeaders['x-target-url'];
            forwardHeaders['x-forwarded-by'] = 'api-security-test';
            forwardHeaders['x-original-ip'] = req.ip;

            const axiosConfig: any = {
                method: req.method,
                url: targetUrl,
                headers: forwardHeaders,
                timeout: 15000
            };

            if (req.body && Object.keys(req.body).length > 0) {
                axiosConfig.data = req.body;
            }

            const response = await axios(axiosConfig);

            // Forward response headers (except some)
            const responseHeaders = { ...response.headers };
            delete responseHeaders['content-encoding'];
            delete responseHeaders['transfer-encoding'];

            res.set(responseHeaders);
            res.status(response.status).json({
                forwardedFrom: targetUrl,
                method: req.method,
                status: response.status,
                data: response.data,
                meta: {
                    forwardedAt: new Date().toISOString(),
                    forwardedBy: req.user?.email
                }
            });

        } catch (error: any) {
            res.status(502).json({
                error: 'Forward failed',
                message: error.message,
                target: req.headers['x-target-url'],
                method: req.method
            });
        }
    }
);

// Load balancer simulation
const backendServices = [
    'https://httpbin.org',
    'https://jsonplaceholder.typicode.com',
    'https://api.github.com'
];

let currentServiceIndex = 0;

router.get('/load-balance',
    authenticateToken,
    async (req: AuthenticatedRequest, res: Response) => {
        const targetService = backendServices[currentServiceIndex];
        currentServiceIndex = (currentServiceIndex + 1) % backendServices.length;

        try {
            const response = await axios.get(`${targetService}/`, {
                timeout: 5000
            });

            res.json({
                message: 'Load balanced request',
                targetService,
                serviceIndex: currentServiceIndex - 1,
                status: response.status,
                data: response.data,
                loadBalancedAt: new Date().toISOString()
            });
        } catch (error: any) {
            res.status(502).json({
                error: 'Service unavailable',
                targetService,
                message: error.message
            });
        }
    }
);

export default router;
