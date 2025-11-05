import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SyncPayloadDto } from './dto/sync-payload.dto';
import { SyncByEmailDto, SyncEmailQueryDto } from './dto/sync-by-email.dto';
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

  @UseGuards(JwtAuthGuard)
  @Post('family-member')
  async syncByEmail(@Body() dto: SyncByEmailDto) {
    return this.service.syncByEmail(dto.email, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('family-member')
  async getSnapshotByEmail(@Query() query: SyncEmailQueryDto) {
    return this.service.fetchSnapshotByEmail(query.email);
  }
}
