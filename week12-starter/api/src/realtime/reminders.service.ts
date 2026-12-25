import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeGateway } from './realtime.gateway.js';

const HOUR = 60 * 60 * 1000;

@Injectable()
export class RemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async sendReminders(now = new Date()): Promise<number> {
    const from = new Date(now.getTime() + 23 * HOUR);
    const to = new Date(now.getTime() + 24 * HOUR);

    const events = await this.prisma.event.findMany({
      where: {
        startsAt: {
          gt: from,
          lte: to,
        },
      },
      include: {
        bookings: {
          select: { userId: true },
        },
      },
    });

    let sent = 0;
    for (const event of events) {
      const userIds = new Set(event.bookings.map((b) => b.userId));
      for (const userId of userIds) {
        this.realtime.notify(userId, {
          eventId: event.id,
          text: `Reminder: ${event.title} starts tomorrow`,
        });
        sent += 1;
      }
    }

    return sent;
  }
}