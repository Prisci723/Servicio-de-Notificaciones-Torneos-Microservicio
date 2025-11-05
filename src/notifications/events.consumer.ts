import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { NotificationsService } from './notifications.service';

interface MatchFinishedEvent {
  matchId: string;
  tournamentId: string;
  winner: string;
  loser: string;
  score: string;
}

interface TournamentRegistrationEvent {
  tournamentId: string;
  tournamentName: string;
  status: 'open' | 'closed';
}

interface TeamInvitationEvent {
  teamId: string;
  teamName: string;
  invitedUserId: string;
  invitedBy: string;
}

@Controller()
export class EventsConsumer {
  constructor(private readonly notificationsService: NotificationsService) {}

  // Evento: Partido finalizado
  @EventPattern('match.finished')
  async handleMatchFinished(@Payload() data: MatchFinishedEvent) {
    console.log('📩 Event received: match.finished', data);

    // Notificar al ganador
    await this.notificationsService.sendNotification({
      userId: data.winner,
      type: 'MATCH_RESULT',
      title: '🎉 ¡Victoria!',
      message: `Has ganado tu partido en el torneo. Resultado: ${data.score}`,
      metadata: {
        matchId: data.matchId,
        tournamentId: data.tournamentId,
      },
    });

    // Notificar al perdedor
    await this.notificationsService.sendNotification({
      userId: data.loser,
      type: 'MATCH_RESULT',
      title: '😔 Derrota',
      message: `Has perdido tu partido. Resultado: ${data.score}`,
      metadata: {
        matchId: data.matchId,
        tournamentId: data.tournamentId,
      },
    });
  }

  // Evento: Inscripciones de torneo abiertas/cerradas
  @EventPattern('tournament.registrations')
  async handleTournamentRegistrations(@Payload() data: TournamentRegistrationEvent) {
    console.log('📩 Event received: tournament.registrations', data);

    if (data.status === 'open') {
      // Notificar a todos los usuarios interesados (broadcast)
      await this.notificationsService.sendBroadcast({
        type: 'TOURNAMENT_REGISTRATION_OPEN',
        title: '🏆 Nuevo torneo disponible',
        message: `Las inscripciones para "${data.tournamentName}" están abiertas.`,
        metadata: { tournamentId: data.tournamentId },
      });
    } else {
      // Notificar solo a participantes registrados
      await this.notificationsService.notifyTournamentParticipants({
        tournamentId: data.tournamentId,
        type: 'TOURNAMENT_REGISTRATION_CLOSED',
        title: '🔒 Inscripciones cerradas',
        message: `Las inscripciones para "${data.tournamentName}" han finalizado. ¡Prepárate!`,
      });
    }
  }

  // Evento: Invitación a equipo
  @EventPattern('team.invitation')
  async handleTeamInvitation(@Payload() data: TeamInvitationEvent) {
    console.log('📩 Event received: team.invitation', data);

    await this.notificationsService.sendNotification({
      userId: data.invitedUserId,
      type: 'TEAM_INVITATION',
      title: '👥 Invitación a equipo',
      message: `Has sido invitado a unirte al equipo "${data.teamName}"`,
      metadata: {
        teamId: data.teamId,
        invitedBy: data.invitedBy,
      },
    });
  }
}