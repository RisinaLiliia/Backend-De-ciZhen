import { Body, Controller, Get, Headers, HttpCode, Patch, Post, Query, Res, UnauthorizedException, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';

import { ApiErrors, ApiPublicErrors } from '../../common/swagger/api-errors.decorator';
import { WorkspaceService } from './workspace.service';
import { WorkspaceStatisticsService } from './workspace-statistics.service';
import { WorkspacePublicQueryDto } from './dto/workspace-public-query.dto';
import { WorkspacePublicOverviewResponseDto } from './dto/workspace-public-response.dto';
import {
  WorkspacePublicRequestsBatchDto,
  WorkspacePublicRequestsBatchResponseDto,
} from './dto/workspace-public-requests-batch.dto';
import { WorkspacePrivateQueryDto } from './dto/workspace-private-query.dto';
import { WorkspacePrivateOverviewResponseDto } from './dto/workspace-private-response.dto';
import { WorkspaceProvidersQueryDto } from './dto/workspace-providers-query.dto';
import { WorkspaceProvidersResponseDto } from './dto/workspace-providers-response.dto';
import { WorkspaceReviewsQueryDto } from './dto/workspace-reviews-query.dto';
import { WorkspaceReviewsResponseDto } from './dto/workspace-reviews-response.dto';
import { WorkspaceActionsResponseDto } from './dto/workspace-actions-response.dto';
import { WorkspaceChatResponseDto } from './dto/workspace-chat-response.dto';
import { WorkspaceRequestsQueryDto } from './dto/workspace-requests-query.dto';
import { WorkspaceRequestsResponseDto } from './dto/workspace-requests-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AppRole } from '../users/schemas/user.schema';
import { WorkspaceStatisticsQueryDto } from './dto/workspace-statistics-query.dto';
import { WorkspaceStatisticsOverviewResponseDto } from './dto/workspace-statistics-response.dto';
import { RegisterWorkspaceProfileDto, SaveWorkspaceProfileDto, WorkspaceProfileResponseDto } from './dto/workspace-profile.dto';
import { AuthResponseDto } from '../auth/dto/auth-response.dto';
import { IMAGE_MULTER_OPTIONS } from '../uploads/multer.options';

type CurrentUserPayload = { userId: string; role: AppRole; sessionId?: string };

@ApiTags('workspace')
@Controller('workspace')
export class WorkspaceController {
  private static readonly REFRESH_COOKIE_PATH = '/';

  constructor(
    private readonly workspace: WorkspaceService,
    private readonly statistics: WorkspaceStatisticsService,
    private readonly config: ConfigService,
  ) {}

  private setRefreshCookie(res: Response, token: string) {
    const nodeEnv = this.config.get<string>('app.nodeEnv') ?? 'development';
    const isProd = nodeEnv === 'production';

    res.cookie('refreshToken', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: WorkspaceController.REFRESH_COOKIE_PATH,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  @Get('public')
  @ApiOperation({
    summary: 'Public workspace overview (BFF view-model)',
    description:
      'Returns request page + aggregated platform counters + demand map city activity + activity chart in one payload.',
  })
  @ApiSecurity({} as any)
  @ApiOkResponse({ type: WorkspacePublicOverviewResponseDto })
  @ApiPublicErrors()
  async getPublicOverview(@Query() query: WorkspacePublicQueryDto): Promise<WorkspacePublicOverviewResponseDto> {
    return this.workspace.getPublicOverview(query);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('statistics')
  @ApiOperation({
    summary: 'Unified workspace statistics (guest + personalized)',
    description:
      'Returns one Statistik contract for both guests and authenticated users. If auth is present, includes personalized KPI/funnel fields.',
  })
  @ApiSecurity({} as any)
  @ApiBearerAuth('access-token')
  @ApiOkResponse({ type: WorkspaceStatisticsOverviewResponseDto })
  @ApiPublicErrors()
  async getStatisticsOverview(
    @Query() query: WorkspaceStatisticsQueryDto,
    @CurrentUser() user?: CurrentUserPayload | null,
  ): Promise<WorkspaceStatisticsOverviewResponseDto> {
    return this.statistics.getStatisticsOverview(query, user?.userId, user?.role);
  }

  @Post('public/requests-batch')
  @ApiOperation({
    summary: 'Resolve request details by ids in one call',
    description: 'Batch endpoint to avoid N+1 request detail calls from frontend.',
  })
  @ApiSecurity({} as any)
  @ApiOkResponse({ type: WorkspacePublicRequestsBatchResponseDto })
  @ApiPublicErrors()
  @HttpCode(200)
  async getPublicRequestsBatch(
    @Body() body: WorkspacePublicRequestsBatchDto,
  ): Promise<WorkspacePublicRequestsBatchResponseDto> {
    return this.workspace.getPublicRequestsBatch(body.ids);
  }

  @UseGuards(JwtAuthGuard)
  @Get('private')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Private workspace overview (BFF view-model)',
    description:
      'Returns personalized counts, KPI metrics and last-6-month chart series in one payload for authenticated user.',
  })
  @ApiOkResponse({ type: WorkspacePrivateOverviewResponseDto })
  @ApiErrors({ conflict: false, notFound: false })
  async getPrivateOverview(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: WorkspacePrivateQueryDto,
  ): Promise<WorkspacePrivateOverviewResponseDto> {
    return this.workspace.getPrivateOverview(user.userId, user.role, query.period);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('requests')
  @ApiSecurity({} as any)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Unified workspace requests board',
    description:
      'Returns either the authenticated user workflow board (`scope=my`) or the public market board (`scope=market`) with backend-owned summary cards, progress states, list items, and right-rail decision data.',
  })
  @ApiOkResponse({ type: WorkspaceRequestsResponseDto })
  @ApiPublicErrors()
  async getRequestsOverview(
    @CurrentUser() user: CurrentUserPayload | null,
    @Query() query: WorkspaceRequestsQueryDto,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<WorkspaceRequestsResponseDto> {
    if ((query.scope ?? 'my') === 'my' && !user?.userId) {
      throw new UnauthorizedException();
    }

    return this.workspace.getRequestsOverview(user?.userId, user?.role, query, acceptLanguage);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('providers')
  @ApiOperation({
    summary: 'Unified workspace providers board',
    description:
      'Returns backend-owned summary cards, decision-panel recommendations, and paginated provider list items for `workspace?section=providers`.',
  })
  @ApiSecurity({} as any)
  @ApiBearerAuth('access-token')
  @ApiOkResponse({ type: WorkspaceProvidersResponseDto })
  @ApiPublicErrors()
  async getProvidersOverview(
    @Query() query: WorkspaceProvidersQueryDto,
    @CurrentUser() user: CurrentUserPayload | null,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<WorkspaceProvidersResponseDto> {
    return this.workspace.getProvidersOverview(query, user?.userId, acceptLanguage);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('reviews')
  @ApiSecurity({} as any)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Unified workspace reviews section contract',
    description:
      'Returns backend-owned summary cards, decision queue semantics, composer permissions, and paginated review list data for `workspace?section=reviews`.',
  })
  @ApiOkResponse({ type: WorkspaceReviewsResponseDto })
  @ApiPublicErrors()
  async getReviewsOverview(
    @Query() query: WorkspaceReviewsQueryDto,
    @CurrentUser() user: CurrentUserPayload | null,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<WorkspaceReviewsResponseDto> {
    return this.workspace.getReviewsOverview(query, user?.userId, user?.role, acceptLanguage);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('actions')
  @ApiSecurity({} as any)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Unified workspace actions rail contract',
    description:
      'Returns backend-owned readiness summary and next-step queue for `workspace?section=actions`.',
  })
  @ApiOkResponse({ type: WorkspaceActionsResponseDto })
  @ApiPublicErrors()
  async getActionsRail(
    @CurrentUser() user: CurrentUserPayload | null,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<WorkspaceActionsResponseDto> {
    return this.workspace.getActionsRail(user?.userId, user?.role, acceptLanguage);
  }

  @UseGuards(JwtAuthGuard)
  @Get('chat')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Unified workspace chat rail contract',
    description:
      'Returns backend-owned inbox priorities, next conversation queue, and chat overview metrics for `workspace?section=chat`.',
  })
  @ApiOkResponse({ type: WorkspaceChatResponseDto })
  @ApiErrors({ conflict: false, notFound: false })
  async getChatRail(
    @CurrentUser() user: CurrentUserPayload,
    @Headers('accept-language') acceptLanguage?: string | null,
  ): Promise<WorkspaceChatResponseDto> {
    return this.workspace.getChatRail(user.userId, acceptLanguage);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Unified workspace profile contract for authenticated users' })
  @ApiOkResponse({ type: WorkspaceProfileResponseDto })
  @ApiErrors({ conflict: false, notFound: false })
  async getProfile(@CurrentUser() user: CurrentUserPayload): Promise<WorkspaceProfileResponseDto> {
    return this.workspace.getProfile(user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Save unified workspace profile for authenticated users' })
  @ApiOkResponse({ type: WorkspaceProfileResponseDto })
  @ApiErrors({ conflict: false, notFound: false })
  @UseInterceptors(FileInterceptor('avatar', IMAGE_MULTER_OPTIONS))
  async saveProfile(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: SaveWorkspaceProfileDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<WorkspaceProfileResponseDto> {
    return this.workspace.saveProfile(user.userId, dto, file);
  }

  @Post('profile/register')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Register and bootstrap workspace profile in one server-owned flow' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiPublicErrors()
  @UseInterceptors(FileInterceptor('avatar', IMAGE_MULTER_OPTIONS))
  async registerProfile(
    @Body() dto: RegisterWorkspaceProfileDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const { user, accessToken, refreshToken, expiresIn } = await this.workspace.registerProfile(dto, file);
    this.setRefreshCookie(res, refreshToken);
    return { user, accessToken, expiresIn };
  }
}
