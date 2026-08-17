# API Security Test Application

A comprehensive Node.js Express application designed to test API source code scanning tools. This application demonstrates various API patterns, security configurations, and potential vulnerabilities for testing purposes.

## Features

### Multiple Endpoint Definition Styles
- Traditional Express routes (`app.get`, `app.post`, etc.)
- Router-based endpoints with `express.Router()`
- Async/await route handlers
- Middleware-wrapped endpoints
- Parameterized routes with different patterns
- Dynamic route generation
- Mixed TypeScript and JavaScript routes

### Authentication & Authorization
- JWT authentication middleware
- Role-based access control (user, admin, moderator)
- Permission-based access control
- API key authentication
- Optional authentication routes

### Security Middleware
- Rate limiting with different configurations
- CORS configuration
- Helmet for security headers
- Input validation with express-validator
- Request logging and monitoring

### File Handling
- Single and multiple file uploads with Multer
- File type validation and size limits
- Different upload configurations
- File download and management endpoints

### API Documentation
- Swagger UI Express integration
- Comprehensive OpenAPI 3.0 documentation
- Auto-generated API documentation endpoints

### WebSocket Support
- Real-time communication
- Authentication over WebSocket
- Chat functionality
- Admin broadcasts
- System updates and heartbeat

### Proxy & External Services
- External API proxying
- Webhook forwarding
- Load balancing simulation
- HTTP redirects

### Response Types
- JSON API responses
- XML responses
- SOAP-style endpoints
- Server-sent events (SSE)
- File downloads
- Error responses

### Legacy Patterns (JavaScript)
- Old-style callback functions
- Parameter preprocessing
- Dynamic path construction
- Form processing
- Error-prone endpoints (for testing)

## Project Structure

```
src/
├── app.ts                 # Main application file (TypeScript)
├── config/
│   ├── cors.ts           # CORS configuration
│   └── swagger.ts        # Swagger/OpenAPI configuration
├── middleware/
│   ├── auth.ts           # Authentication middleware
│   ├── errorHandler.ts   # Error handling
│   ├── notFoundHandler.ts# 404 handler
│   ├── rateLimiter.ts    # Rate limiting
│   ├── requestLogger.ts  # Request logging
│   └── validation.ts     # Input validation
├── routes/
│   ├── api/
│   │   ├── v1.ts         # API v1 endpoints
│   │   └── v2.ts         # API v2 endpoints
│   ├── admin.ts          # Admin endpoints
│   ├── auth.ts           # Authentication routes
│   ├── files.ts          # File upload/management
│   ├── legacy.js         # Legacy JavaScript routes
│   ├── proxy.ts          # Proxy and external services
│   └── users.ts          # User management
└── websocket/
    └── handler.ts        # WebSocket implementation
```

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy environment configuration:
   ```bash
   cp env.example .env
   ```

4. Build the TypeScript code:
   ```bash
   npm run build
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

## Environment Variables

- `NODE_ENV`: Environment (development/production)
- `PORT`: Server port (default: 3000)
- `JWT_SECRET`: Secret for JWT token signing
- `JWT_EXPIRES_IN`: JWT token expiration time
- `RATE_LIMIT_WINDOW_MS`: Rate limiting window
- `RATE_LIMIT_MAX_REQUESTS`: Max requests per window
- `ALLOWED_ORIGINS`: CORS allowed origins
- `MAX_FILE_SIZE`: Maximum file upload size
- `UPLOAD_PATH`: File upload directory

## API Documentation

### Available Documentation
- **Swagger UI**: http://localhost:3000/docs (Interactive API explorer)
- **OpenAPI JSON**: http://localhost:3000/swagger.json (Raw specification)
- **Complete API Specification**: `FINAL_COMPLETE_API_SPECIFICATION.json` (Comprehensive OpenAPI 3.0 spec)
- **API Guide**: `COMPLETE_API_GUIDE.md` (Detailed documentation with authentication details)
- **Visual HTML Reference**: `API_ENDPOINTS.html` (Quick endpoint reference)

### For Security Testing Tools
The `FINAL_COMPLETE_API_SPECIFICATION.json` contains the complete API specification with:
- All 67+ endpoints documented with accurate authentication requirements
- External dependency endpoints (Swagger UI assets)
- Detailed security scheme definitions
- Complete request/response schemas

## Testing Endpoints

### Authentication
```bash
# Register a new user
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123456","name":"Test User"}'

# Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123456"}'
```

### API Endpoints
```bash
# Get products (API v1)
curl http://localhost:3000/api/v1/products

# Get products with filtering (API v2)
curl "http://localhost:3000/api/v2/products?search=laptop&includeMetadata=true"

# Upload file (requires authentication)
curl -X POST http://localhost:3000/files/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@example.txt" \
  -F "description=Test file"
```

### WebSocket Connection
```javascript
const ws = new WebSocket('ws://localhost:3000');

ws.on('open', () => {
  // Authenticate
  ws.send(JSON.stringify({
    type: 'auth',
    token: 'YOUR_JWT_TOKEN'
  }));
});

ws.on('message', (data) => {
  console.log('Received:', JSON.parse(data));
});
```

## Security Testing Features

This application includes intentional security patterns and potential vulnerabilities for testing scanning tools:

1. **Authentication Bypass Routes**: Some legacy routes have no authentication
2. **SQL Injection Simulation**: Legacy routes with unsafe query construction
3. **Command Execution Endpoint**: Admin endpoint that simulates dangerous operations
4. **File Upload Vulnerabilities**: Different file upload configurations
5. **CORS Misconfigurations**: Various CORS settings for testing
6. **Rate Limiting Variations**: Different rate limits on different endpoints
7. **Information Disclosure**: Some endpoints expose sensitive information
8. **Deprecated Endpoints**: Legacy JavaScript routes with warnings

## Default Users

The application includes default users for testing:

- **Admin**: admin@example.com / password
- **User**: user@example.com / password

## Scripts

- `npm start`: Start production server
- `npm run dev`: Start development server with hot reload
- `npm run build`: Build TypeScript code
- `npm test`: Run tests
- `npm run lint`: Run ESLint

## Technologies Used

- **Node.js** with **Express.js**
- **TypeScript** and **JavaScript** (mixed)
- **JWT** for authentication
- **Multer** for file uploads
- **Swagger UI Express** for API documentation
- **WebSocket** for real-time communication
- **Axios** for external API calls
- **bcryptjs** for password hashing
- **Express Rate Limit** for rate limiting
- **CORS** for cross-origin resource sharing
- **Helmet** for security headers

## License

MIT License - This is a testing application for educational and security testing purposes.
