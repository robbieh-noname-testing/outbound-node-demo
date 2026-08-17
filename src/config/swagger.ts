import swaggerJsdoc from 'swagger-jsdoc';

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'API Security Test Application',
            version: '1.0.0',
            description: 'A comprehensive API for testing security scanning tools',
            contact: {
                name: 'API Security Team',
                email: 'api-security@example.com'
            },
            license: {
                name: 'MIT',
                url: 'https://opensource.org/licenses/MIT'
            }
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Development server'
            },
            {
                url: 'https://api-security-test.example.com',
                description: 'Production server'
            }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                },
                apiKeyAuth: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'X-API-Key'
                }
            },
            schemas: {
                User: {
                    type: 'object',
                    required: ['id', 'email', 'name'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'User unique identifier'
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                            description: 'User email address'
                        },
                        name: {
                            type: 'string',
                            description: 'User full name'
                        },
                        role: {
                            type: 'string',
                            enum: ['user', 'admin', 'moderator'],
                            description: 'User role'
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time'
                        }
                    }
                },
                Error: {
                    type: 'object',
                    required: ['message', 'statusCode'],
                    properties: {
                        message: {
                            type: 'string',
                            description: 'Error message'
                        },
                        statusCode: {
                            type: 'integer',
                            description: 'HTTP status code'
                        },
                        timestamp: {
                            type: 'string',
                            format: 'date-time'
                        },
                        path: {
                            type: 'string',
                            description: 'Request path that caused the error'
                        }
                    }
                }
            }
        }
    },
    apis: [
        './src/routes/*.ts',
        './src/routes/**/*.ts',
        './src/app.ts'
    ]
};

export const swaggerSpec = swaggerJsdoc(options);
