import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { assertUuid, parseSchema } from '../../common/validation/zod.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import { EndpointRateLimitService } from '../intelligence/endpoint-rate-limit.service.js';
import { TirtaAiService } from './tirta-ai.service.js';

const createSessionSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
});

const sendMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

const quotaQuerySchema = z.object({
  householdId: z.string().uuid().optional(),
});

@Controller()
@UseGuards(AuthGuard)
export class AiController {
  constructor(
    @Inject(TirtaAiService) private readonly tirtaAi: TirtaAiService,
    @Inject(EndpointRateLimitService) private readonly rateLimit: EndpointRateLimitService,
  ) {}

  /**
   * Measurable technical AI & efficiency quota transparency (Screen 18 Efisiensi & AI, DEC-023 Option A).
   */
  @Get('ai/quota-status')
  async getQuotaStatus(
    @CurrentUser() user: AuthUser,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseSchema(quotaQuerySchema, query);
    return this.tirtaAi.getQuotaStatus(user.userId, parsed.householdId, String(req.id));
  }

  @Get('households/:householdId/chat/sessions')
  async listSessions(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    const validHid = assertUuid(householdId, 'householdId');
    return this.tirtaAi.listSessions(user.userId, validHid, String(req.id));
  }

  @Post('households/:householdId/chat/sessions')
  @HttpCode(HttpStatus.CREATED)
  async createSession(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    this.rateLimit.assertWithinLimit(`ai:chat-sessions:${user.userId}`, 20, 60 * 60_000);
    const validHid = assertUuid(householdId, 'householdId');
    const input = body && typeof body === 'object' ? parseSchema(createSessionSchema, body) : {};
    return this.tirtaAi.createSession(user.userId, validHid, input.title, String(req.id));
  }

  @Get('households/:householdId/chat/sessions/:sessionId/messages')
  async getMessages(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('sessionId') sessionId: string,
    @Req() req: FastifyRequest,
  ) {
    const validHid = assertUuid(householdId, 'householdId');
    const validSid = assertUuid(sessionId, 'sessionId');
    return this.tirtaAi.getSessionMessages(user.userId, validHid, validSid, String(req.id));
  }

  @Post('households/:householdId/chat/sessions/:sessionId/messages')
  @HttpCode(HttpStatus.CREATED)
  async sendMessage(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    this.rateLimit.assertWithinLimit(`ai:chat-messages:${user.userId}`, 30, 60 * 60_000);
    const validHid = assertUuid(householdId, 'householdId');
    const validSid = assertUuid(sessionId, 'sessionId');
    const input = parseSchema(sendMessageSchema, body);
    return this.tirtaAi.sendMessage(user.userId, validHid, validSid, input.content, String(req.id));
  }

  @Delete('households/:householdId/chat/sessions/:sessionId')
  async deleteSession(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('sessionId') sessionId: string,
    @Req() req: FastifyRequest,
  ) {
    const validHid = assertUuid(householdId, 'householdId');
    const validSid = assertUuid(sessionId, 'sessionId');
    return this.tirtaAi.deleteSession(user.userId, validHid, validSid, String(req.id));
  }
}
