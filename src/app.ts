import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';

// Import routes
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import apiV1Routes from './routes/api/v1';
import apiV2Routes from './routes/api/v2';
import fileRoutes from './routes/files';
import adminRoutes from './routes/admin';
import proxyRoutes from './routes/proxy';
// Legacy routes imported with require to handle JavaScript module
const legacyRoutes = require('./routes/legacy');

// Import middleware
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { requestLogger } from './middleware/requestLogger';
import { validateRequest } from './middleware/validation';

// Import utilities
import { swaggerSpec } from './config/swagger';
import { corsOptions } from './config/cors';
import { setupWebSocket } from './websocket/handler';

// Load environment variables
dotenv.config();

class APISecurityTestApp {
    private app: Application;
    private server: any;
    private wss: WebSocketServer;

    constructor() {
        this.app = express();
        this.server = createServer(this.app);
        this.wss = new WebSocketServer({ server: this.server });

        this.setupMiddleware();
        this.setupRoutes();
        this.setupSwagger();
        this.setupWebSocket();
        this.setupErrorHandling();
    }

    private setupMiddleware(): void {
        // Security middleware
        this.app.use(helmet());
        this.app.use(cors(corsOptions));
        this.app.use(compression());

        // Logging
        this.app.use(morgan('combined'));
        this.app.use(requestLogger);

        // Body parsing
        this.app.use(express.json({ limit: '10mb' }));
        this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

        // Rate limiting
        this.app.use(rateLimiter);
    }

    private setupRoutes(): void {
        // Health check endpoint - simple pattern
        this.app.get('/health', (req: Request, res: Response) => {
            res.status(200).json({
                status: 'OK',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                environment: process.env.NODE_ENV || 'development'
            });
        });

        // Root endpoint with different response formats
        this.app.get('/', (req: Request, res: Response) => {
            const format = req.query.format as string;

            switch (format) {
                case 'xml':
                    res.set('Content-Type', 'application/xml');
                    res.send('<?xml version="1.0"?><root><message>Welcome to API Security Test App</message></root>');
                    break;
                case 'text':
                    res.set('Content-Type', 'text/plain');
                    res.send('Welcome to API Security Test App');
                    break;
                default:
                    res.json({
                        message: 'Welcome to API Security Test App',
                        version: '1.0.0',
                        endpoints: [
                            '/health',
                            '/auth/*',
                            '/api/v1/*',
                            '/api/v2/*',
                            '/users/*',
                            '/files/*',
                            '/admin/*',
                            '/proxy/*',
                            '/legacy/*',
                            '/docs'
                        ]
                    });
            }
        });

        // Server-sent events endpoint
        this.app.get('/events', (req: Request, res: Response) => {
            res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*'
            });

            const sendEvent = (data: any) => {
                res.write(`data: ${JSON.stringify(data)}\n\n`);
            };

            sendEvent({ type: 'connected', timestamp: new Date().toISOString() });

            const interval = setInterval(() => {
                sendEvent({
                    type: 'heartbeat',
                    timestamp: new Date().toISOString(),
                    data: Math.random()
                });
            }, 5000);

            req.on('close', () => {
                clearInterval(interval);
            });
        });

        // Dynamic route generation (challenging for static analysis)
        const dynamicRoutes = ['status', 'info', 'metrics'];
        dynamicRoutes.forEach(route => {
            this.app.get(`/dynamic/${route}`, (req: Request, res: Response) => {
                res.json({ route, dynamic: true, timestamp: Date.now() });
            });
        });

        // Route modules
        this.app.use('/auth', authRoutes);
        this.app.use('/users', userRoutes);
        this.app.use('/api/v1', apiV1Routes);
        this.app.use('/api/v2', apiV2Routes);
        this.app.use('/files', fileRoutes);
        this.app.use('/admin', adminRoutes);
        this.app.use('/proxy', proxyRoutes);
        this.app.use('/legacy', legacyRoutes);

        // Conditional routes based on environment
        if (process.env.NODE_ENV === 'development') {
            this.app.get('/debug/routes', (req: Request, res: Response) => {
                const routes: any[] = [];
                this.app._router.stack.forEach((middleware: any) => {
                    if (middleware.route) {
                        routes.push({
                            path: middleware.route.path,
                            method: Object.keys(middleware.route.methods)[0].toUpperCase()
                        });
                    }
                });
                res.json({ routes });
            });
        }
    }

    private setupSwagger(): void {
        // Swagger UI will create its own endpoints automatically
        this.app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
        this.app.get('/swagger.json', (req: Request, res: Response) => {
            res.json(swaggerSpec);
        });
    }

    private setupWebSocket(): void {
        setupWebSocket(this.wss);
    }

    private setupErrorHandling(): void {
        // 404 handler
        this.app.use(notFoundHandler);

        // Global error handler
        this.app.use(errorHandler);
    }

    public start(): void {
        const port = process.env.PORT || 3000;

        this.server.listen(port, () => {
            console.log(`🚀 API Security Test App running on port ${port}`);
            console.log(`📚 API Documentation available at http://localhost:${port}/docs`);
            console.log(`🔍 Health check at http://localhost:${port}/health`);
            console.log(`🌐 WebSocket server running on ws://localhost:${port}`);
        });
    }
}

// Start the application
const app = new APISecurityTestApp();
app.start();

export default app;
