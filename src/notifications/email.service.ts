import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    // Configurar transporter (puedes usar Gmail, SendGrid, AWS SES, etc.)
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false, // true para 465, false para otros puertos
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  /**
   * Enviar email genérico
   */
  async sendEmail(options: EmailOptions): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: `"Tournament Platform" <${process.env.SMTP_FROM || 'noreply@tournaments.com'}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.html.replace(/<[^>]*>/g, ''), // Fallback a texto plano
      });

      console.log(`📧 Email sent to ${options.to}`);
    } catch (error) {
      console.error('❌ Error sending email:', error);
      throw error;
    }
  }

  /**
   * Template para notificación de partido
   */
  async sendMatchNotification(to: string, matchData: any): Promise<void> {
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; background-color: #f4f4f4; padding: 20px; }
            .container { background: white; padding: 30px; border-radius: 10px; max-width: 600px; margin: 0 auto; }
            .header { color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 10px; }
            .content { margin-top: 20px; line-height: 1.6; }
            .button { display: inline-block; padding: 12px 24px; background: #3498db; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1 class="header">🎮 Actualización de Partido</h1>
            <div class="content">
              <p>Hola,</p>
              <p>${matchData.message}</p>
              <p><strong>Detalles:</strong></p>
              <ul>
                <li><strong>Torneo:</strong> ${matchData.tournamentName || 'N/A'}</li>
                <li><strong>Rival:</strong> ${matchData.opponent || 'N/A'}</li>
                <li><strong>Fecha:</strong> ${matchData.date || 'Por confirmar'}</li>
              </ul>
              <a href="${process.env.FRONTEND_URL}/matches/${matchData.matchId}" class="button">Ver Detalles</a>
            </div>
          </div>
        </body>
      </html>
    `;

    await this.sendEmail({
      to,
      subject: matchData.title,
      html,
    });
  }
}