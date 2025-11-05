import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType } from '@prisma/client';

interface SendNotificationDto {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: any;
}

interface BroadcastDto {
  type: NotificationType;
  title: string;
  message: string;
  metadata?: any;
}

interface TournamentNotificationDto {
  tournamentId: string;
  type: NotificationType;
  title: string;
  message: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue('notifications') private notificationQueue: Queue,
  ) {}

  /**
   * Enviar notificación a un usuario específico
   */
  async sendNotification(dto: SendNotificationDto) {
    // Verificar preferencias del usuario
    const preferences = await this.prisma.notificationPreference.findUnique({
      where: { userId: dto.userId },
    });

    // Crear preferencias por defecto si no existen
    if (!preferences) {
      await this.prisma.notificationPreference.create({
        data: { userId: dto.userId },
      });
    }

    // Verificar si el usuario tiene habilitado este tipo de notificación
    if (!this.shouldSendNotification(preferences, dto.type)) {
      console.log(`⏭️  Notification skipped for user ${dto.userId} (preferences)`);
      return;
    }

    // Guardar en base de datos
    const notification = await this.prisma.notification.create({
      data: {
        userId: dto.userId,
        type: dto.type,
        channel: 'EMAIL', // Por defecto, luego se añaden otros canales
        title: dto.title,
        message: dto.message,
        metadata: dto.metadata,
        status: 'PENDING',
      },
    });

    // Añadir a la cola de procesamiento
    if (preferences?.emailEnabled) {
      await this.notificationQueue.add('send-email', {
        notificationId: notification.id,
        userId: dto.userId,
        title: dto.title,
        message: dto.message,
      });
    }

    if (preferences?.pushEnabled) {
      await this.notificationQueue.add('send-push', {
        notificationId: notification.id,
        userId: dto.userId,
        title: dto.title,
        message: dto.message,
      });
    }

    console.log(`✅ Notification queued for user ${dto.userId}`);
    return notification;
  }

  /**
   * Enviar notificación broadcast a todos los usuarios
   */
  async sendBroadcast(dto: BroadcastDto) {
    // En un caso real, esto debería ser paginado o procesado en batch
    const users = await this.prisma.notificationPreference.findMany({
      where: { systemAnnouncements: true },
      take: 1000, // Limitar por seguridad
    });

    const promises = users.map((user) =>
      this.sendNotification({
        userId: user.userId,
        type: dto.type,
        title: dto.title,
        message: dto.message,
        metadata: dto.metadata,
      }),
    );

    await Promise.allSettled(promises);
    console.log(`📢 Broadcast sent to ${users.length} users`);
  }

  /**
   * Notificar a participantes de un torneo
   */
  async notifyTournamentParticipants(dto: TournamentNotificationDto) {
    // Aquí deberías consultar al servicio de Tournaments para obtener los participantes
    // Por ahora, simulamos la lógica
    
    // En un sistema real, harías una llamada HTTP o consumirías un evento con los IDs
    const participantIds = await this.getParticipantIds(dto.tournamentId);

    const promises = participantIds.map((userId) =>
      this.sendNotification({
        userId,
        type: dto.type,
        title: dto.title,
        message: dto.message,
        metadata: { tournamentId: dto.tournamentId },
      }),
    );

    await Promise.allSettled(promises);
    console.log(`🏆 Tournament notification sent to ${participantIds.length} participants`);
  }

  /**
   * Obtener historial de notificaciones de un usuario
   */
  async getUserNotifications(userId: string, limit = 50) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Marcar notificación como leída
   */
  async markAsRead(notificationId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        status: 'READ',
        readAt: new Date(),
      },
    });
  }

  /**
   * Actualizar preferencias de usuario
   */
  async updatePreferences(userId: string, preferences: any) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...preferences },
      update: preferences,
    });
  }

  /**
   * Obtener preferencias de usuario
   */
  async getUserPreferences(userId: string) {
    const preferences = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });

    // Retornar preferencias por defecto si no existen
    if (!preferences) {
      return {
        userId,
        emailEnabled: true,
        pushEnabled: true,
        discordEnabled: false,
        matchReminders: true,
        matchResults: true,
        tournamentUpdates: true,
        teamInvitations: true,
        systemAnnouncements: true,
      };
    }

    return preferences;
  }

  // ============ MÉTODOS PRIVADOS ============

  private shouldSendNotification(preferences: any, type: NotificationType): boolean {
    if (!preferences) return true;

    const typeMapping = {
      MATCH_REMINDER: preferences.matchReminders,
      MATCH_RESULT: preferences.matchResults,
      TOURNAMENT_REGISTRATION_OPEN: preferences.tournamentUpdates,
      TOURNAMENT_REGISTRATION_CLOSED: preferences.tournamentUpdates,
      TOURNAMENT_BRACKET_UPDATED: preferences.tournamentUpdates,
      TEAM_INVITATION: preferences.teamInvitations,
      SYSTEM_ANNOUNCEMENT: preferences.systemAnnouncements,
    };

    return typeMapping[type] ?? true;
  }

  private async getParticipantIds(tournamentId: string): Promise<string[]> {
    // TODO: Implementar llamada al servicio de Tournaments
    // Por ahora retornamos un array vacío
    return [];
  }
}