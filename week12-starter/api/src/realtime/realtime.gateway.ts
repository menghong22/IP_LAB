import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtPayload } from '../auth/auth-user.js';

export interface SeatsMessage {
  eventId: number;
  booked: number;
  capacity: number;
}
export interface Notification {
  text: string;
  eventId: number;
}

@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = client.handshake.auth?.token;
    if (typeof token !== 'string' || token.length === 0) {
      return;
    }

    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      await client.join(`user:${payload.sub}`);
    } catch {
      this.logger.warn(
        `Invalid socket auth token for client ${client.id}; staying anonymous`,
      );
    }
  }

  // To every connected browser: the list and the detail page update the count
  seatsChanged(message: SeatsMessage): void {
    this.server.emit('seats', message);
  }

  // Only to one user's browsers (all their tabs and devices)
  notify(userId: number, notification: Notification): void {
    this.server.to(`user:${userId}`).emit('notification', notification);
  }
}