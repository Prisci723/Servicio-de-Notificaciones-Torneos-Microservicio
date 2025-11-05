import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class PushService {
  private server: Server;

  setServer(server: Server) {
    this.server = server;
  }

  /**
   * Enviar notificación push a un usuario específico
   */
  async sendPush(userId: string, data: any) {
    if (!this.server) {
      console.warn('⚠️  Socket.io server not initialized');
      return;
    }

    // Emitir a la room del usuario (los usuarios se unen a su room al conectarse)
    this.server.to(`user:${userId}`).emit('notification', {
      ...data,
      timestamp: new Date(),
    });

    console.log(`🔔 Push notification sent to user ${userId}`);
  }

  /**
   * Enviar notificación broadcast a todos los conectados
   */
  async sendBroadcast(data: any) {
    if (!this.server) {
      console.warn('⚠️  Socket.io server not initialized');
      return;
    }

    this.server.emit('notification', {
      ...data,
      timestamp: new Date(),
    });

    console.log('📢 Broadcast push notification sent');
  }
}