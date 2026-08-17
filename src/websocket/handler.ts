import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';

interface AuthenticatedWebSocket extends WebSocket {
    user?: {
        id: string;
        email: string;
        role: string;
    };
    isAlive?: boolean;
}

export function setupWebSocket(wss: WebSocketServer): void {
    // Store connected clients
    const clients = new Set<AuthenticatedWebSocket>();

    wss.on('connection', (ws: AuthenticatedWebSocket, request) => {
        console.log('New WebSocket connection from:', request.socket.remoteAddress);

        ws.isAlive = true;

        // Handle authentication
        ws.on('message', (data: Buffer) => {
            try {
                const message = JSON.parse(data.toString());

                if (message.type === 'auth' && message.token) {
                    try {
                        const decoded = jwt.verify(message.token, process.env.JWT_SECRET || 'fallback-secret') as any;
                        ws.user = decoded;
                        clients.add(ws);

                        ws.send(JSON.stringify({
                            type: 'auth_success',
                            message: 'Authentication successful',
                            user: {
                                id: decoded.id,
                                email: decoded.email,
                                role: decoded.role
                            }
                        }));

                        // Send welcome message
                        ws.send(JSON.stringify({
                            type: 'welcome',
                            message: `Welcome ${decoded.email}!`,
                            timestamp: new Date().toISOString()
                        }));

                    } catch (error) {
                        ws.send(JSON.stringify({
                            type: 'auth_error',
                            message: 'Invalid token'
                        }));
                    }
                } else if (message.type === 'ping') {
                    ws.isAlive = true;
                    ws.send(JSON.stringify({
                        type: 'pong',
                        timestamp: new Date().toISOString()
                    }));
                } else if (message.type === 'chat' && ws.user) {
                    // Broadcast chat message to all authenticated clients
                    const chatMessage = {
                        type: 'chat',
                        user: ws.user.email,
                        message: message.message,
                        timestamp: new Date().toISOString()
                    };

                    clients.forEach(client => {
                        if (client.readyState === WebSocket.OPEN && client.user) {
                            client.send(JSON.stringify(chatMessage));
                        }
                    });
                } else if (message.type === 'admin_broadcast' && ws.user?.role === 'admin') {
                    // Admin-only broadcast
                    const adminMessage = {
                        type: 'admin_broadcast',
                        message: message.message,
                        from: ws.user.email,
                        timestamp: new Date().toISOString()
                    };

                    clients.forEach(client => {
                        if (client.readyState === WebSocket.OPEN && client.user) {
                            client.send(JSON.stringify(adminMessage));
                        }
                    });
                } else if (message.type === 'get_online_users' && ws.user) {
                    const onlineUsers = Array.from(clients)
                        .filter(client => client.user)
                        .map(client => ({
                            email: client.user!.email,
                            role: client.user!.role
                        }));

                    ws.send(JSON.stringify({
                        type: 'online_users',
                        users: onlineUsers,
                        count: onlineUsers.length
                    }));
                } else {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Unknown message type or not authenticated'
                    }));
                }
            } catch (error) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: 'Invalid JSON message'
                }));
            }
        });

        ws.on('pong', () => {
            ws.isAlive = true;
        });

        ws.on('close', () => {
            clients.delete(ws);
            console.log('WebSocket connection closed');

            if (ws.user) {
                // Notify other clients about user disconnection
                const disconnectMessage = {
                    type: 'user_disconnected',
                    user: ws.user.email,
                    timestamp: new Date().toISOString()
                };

                clients.forEach(client => {
                    if (client.readyState === WebSocket.OPEN && client.user) {
                        client.send(JSON.stringify(disconnectMessage));
                    }
                });
            }
        });

        ws.on('error', (error) => {
            console.error('WebSocket error:', error);
            clients.delete(ws);
        });

        // Send initial connection message
        ws.send(JSON.stringify({
            type: 'connected',
            message: 'WebSocket connection established. Send auth message with JWT token.',
            timestamp: new Date().toISOString()
        }));
    });

    // Heartbeat to keep connections alive
    const heartbeat = setInterval(() => {
        clients.forEach((ws: AuthenticatedWebSocket) => {
            if (!ws.isAlive) {
                clients.delete(ws);
                return ws.terminate();
            }

            ws.isAlive = false;
            ws.ping();
        });
    }, 30000); // Every 30 seconds

    // Periodic system updates
    const systemUpdates = setInterval(() => {
        const systemMessage = {
            type: 'system_update',
            data: {
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                connectedClients: clients.size,
                memoryUsage: process.memoryUsage()
            }
        };

        clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN && client.user) {
                client.send(JSON.stringify(systemMessage));
            }
        });
    }, 60000); // Every minute

    wss.on('close', () => {
        clearInterval(heartbeat);
        clearInterval(systemUpdates);
    });

    console.log('WebSocket server setup complete');
}
