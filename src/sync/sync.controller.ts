import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SyncPayloadDto } from './dto/sync-payload.dto';
import { SyncService } from './sync.service';

interface AuthenticatedRequest extends Request {
  user?: { sub?: string };
}

@Controller('sync')
export class SyncController {
  constructor(private readonly service: SyncService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async sync(@Req() req: AuthenticatedRequest, @Body() dto: SyncPayloadDto) {
    const userId = req.user?.sub;
    return this.service.sync(userId ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  async getSnapshot(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.sub;
    return this.service.fetchSnapshot(userId ?? '');
  }
}
