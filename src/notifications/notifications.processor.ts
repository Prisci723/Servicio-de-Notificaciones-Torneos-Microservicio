import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { PushService } from './push.service';

@Processor('notifications')
export class NotificationsProcessor {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private pushService: PushService,
  ) {}

  /**
   * Procesar envío de email
   */
  @Process('send-email')
  async handleEmailNotification(job: Job) {
    const { notificationId, userId, title, message } = job.data;

    try {
      // Obtener email del usuario (deberías consultarlo del servicio de usuarios)
      const userEmail = await this.getUserEmail(userId);

      // Enviar email
      await this.emailService.sendEmail({
        to: userEmail,
        subject: title,
        html: `<h2>${title}</h2><p>${message}</p>`,
      });

      // Actualizar estado
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
        },
      });

      console.log(`✅ Email sent to ${userEmail}`);
    } catch (error) {
      console.error(`❌ Failed to send email:`, error);

      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { status: 'FAILED' },
      });

      throw error; // Bull reintentará según la configuración
    }
  }

  /**
   * Procesar notificación push
   */
  @Process('send-push')
  async handlePushNotification(job: Job) {
    const { notificationId, userId, title, message } = job.data;

    try {
      // Enviar push mediante WebSocket
      await this.pushService.sendPush(userId, {
        title,
        message,
        timestamp: new Date(),
      });

      await this.prisma.notification.create({
        data: {
          userId,
          type: 'SYSTEM_ANNOUNCEMENT', // Tipo genérico para push
          channel: 'PUSH',
          title,
          message,
          status: 'SENT',
          sentAt: new Date(),
        },
      });

      console.log(`✅ Push sent to user ${userId}`);
    } catch (error) {
      console.error(`❌ Failed to send push:`, error);
      throw error;
    }
  }

  // Método auxiliar (en producción, esto debería consultar el servicio de usuarios)
  private async getUserEmail(userId: string): Promise<string> {
    // TODO: Hacer una llamada HTTP al servicio Auth/Users
    // Por ahora retornamos un email de prueba
    return `user${userId}@example.com`;
  }
}