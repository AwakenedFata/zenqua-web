import { Inject, Injectable } from '@nestjs/common';
import { type Logger } from 'pino';
import { APP_LOGGER } from '../../common/logging/logger.js';
import { type Prisma } from '../../generated/prisma/client.js';

export interface AuditEventInput {
  householdId: string | null;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  requestId: string;
  metadata: Prisma.InputJsonValue;
}

@Injectable()
export class AuditService {
  constructor(@Inject(APP_LOGGER) private readonly logger: Logger) {}

  async record(tx: Prisma.TransactionClient, input: AuditEventInput): Promise<void> {
    await tx.auditLog.create({
      data: {
        householdId: input.householdId,
        actorUserId: input.actorUserId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        requestId: input.requestId,
        metadata: input.metadata,
      },
    });

    this.logger.info(
      {
        event: 'audit_event_recorded',
        entryPoint: 'http_api',
        requestId: input.requestId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
      },
      'Audit event recorded',
    );
  }
}
