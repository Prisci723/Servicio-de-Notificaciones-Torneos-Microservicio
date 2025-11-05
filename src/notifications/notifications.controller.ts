import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  /**
   * Obtener notificaciones del usuario autenticado
   */
  @Get()
  async getMyNotifications(@Request() req) {
    const userId = req.user.userId || req.user.sub;
    return this.notificationsService.getUserNotifications(userId);
  }

  /**
   * Marcar notificación como leída
   */
  @Post(':id/read')
  async markAsRead(@Param('id') id: string) {
    return this.notificationsService.markAsRead(id);
  }

  /**
   * Actualizar preferencias de notificaciones
   */
  @Post('preferences')
  async updatePreferences(@Request() req, @Body() body: any) {
    const userId = req.user.userId || req.user.sub;
    return this.notificationsService.updatePreferences(userId, body);
  }

  /**
   * Obtener preferencias actuales
   */
  @Get('preferences')
  async getPreferences(@Request() req) {
    const userId = req.user.userId || req.user.sub;
    return this.notificationsService.getUserPreferences(userId);
  }

  /**
   * Endpoint de prueba (solo para desarrollo)
   */
  @Post('test')
  async sendTestNotification(@Request() req, @Body() body: { message: string }) {
    const userId = req.user.userId || req.user.sub;
    
    return this.notificationsService.sendNotification({
      userId,
      type: 'SYSTEM_ANNOUNCEMENT',
      title: 'Test Notification',
      message: body.message || 'This is a test notification',
    });
  }
}