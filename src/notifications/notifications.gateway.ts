import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PushService } from './push.service';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  cors: {
    origin: '*', // En producción, especifica tu dominio
  },
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private connectedUsers = new Map<string, string>(); // socketId -> userId

  constructor(
    private pushService: PushService,
    private jwtService: JwtService,
  ) {}

  afterInit() {
    this.pushService.setServer(this.server);
    console.log('🔌 WebSocket server initialized');
  }

  /**
   * Manejar nueva conexión
   */
  async handleConnection(@ConnectedSocket() client: Socket) {
    try {
      // Extraer token del query o header
      const token = client.handshake.auth.token || client.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        console.log('❌ Connection rejected: No token provided');
        client.disconnect();
        return;
      }

      // Verificar JWT
      const payload = this.jwtService.verify(token);
      const userId = payload.sub || payload.userId;

      // Registrar usuario
      this.connectedUsers.set(client.id, userId);

      // Unir a la room personal
      client.join(`user:${userId}`);

      console.log(`✅ User ${userId} connected (socket: ${client.id})`);
      
      // Enviar confirmación al cliente
      client.emit('connected', { userId, message: 'Connected to notifications service' });
    } catch (error) {
      console.error('❌ Authentication error:', error.message);
      client.disconnect();
    }
  }

  /**
   * Manejar desconexión
   */
  handleDisconnect(@ConnectedSocket() client: Socket) {
    const userId = this.connectedUsers.get(client.id);
    this.connectedUsers.delete(client.id);
    
    if (userId) {
      console.log(`👋 User ${userId} disconnected (socket: ${client.id})`);
    }
  }

  /**
   * Cliente marca notificación como leída
   */
  @SubscribeMessage('mark-as-read')
  async handleMarkAsRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { notificationId: string },
  ) {
    const userId = this.connectedUsers.get(client.id);
    
    if (!userId) {
      return { error: 'Unauthorized' };
    }

    // Aquí deberías actualizar la base de datos
    console.log(`✓ Notification ${data.notificationId} marked as read by ${userId}`);
    
    return { success: true };
  }

  /**
   * Obtener usuarios conectados (para debug)
   */
  @SubscribeMessage('get-online-users')
  handleGetOnlineUsers() {
    return {
      count: this.connectedUsers.size,
      users: Array.from(this.connectedUsers.values()),
    };
  }
}