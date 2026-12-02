import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { BusinessBrandingService } from '../business-branding/business-branding.service';
import type { BusinessBrandingInput } from '../business-branding/business-branding.validation';
import { BusinessHoursService } from '../business-hours/business-hours.service';
import type { BusinessHourInputSlot } from '../business-hours/business-hours.validation';
import { BusinessService } from './business.service';
import type {
  CreateBusinessInput,
  ListBusinessesQuery,
  UpdateBusinessInput,
} from './business.validation';

export class BusinessController {
  constructor(
    private readonly businessService = new BusinessService(),
    private readonly brandingService = new BusinessBrandingService(),
    private readonly hoursService = new BusinessHoursService(),
  ) {}

  public checkSlug = async (req: Request, res: Response): Promise<void> => {
    const query = res.locals.validated?.query as {
      slug: string;
      excludeBusinessId?: string;
    };
    const result = await this.businessService.checkSlugAvailability(
      query.slug,
      query.excludeBusinessId,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Slug availability checked',
      data: result,
      requestId: req.requestId,
    });
  };

  public listAdmin = async (req: Request, res: Response): Promise<void> => {
    const query = res.locals.validated?.query as ListBusinessesQuery;
    const result = await this.businessService.listBusinesses(query);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Businesses retrieved successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public createAdmin = async (req: Request, res: Response): Promise<void> => {
    const body = res.locals.validated?.body as CreateBusinessInput;
    const result = await this.businessService.createBusiness({
      input: body,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 201,
      message: 'Business onboarded successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public getAdminDetail = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const business = await this.businessService.getAdminBusinessDetail(params.businessId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business retrieved successfully',
      data: { business },
      requestId: req.requestId,
    });
  };

  public updateAdmin = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as UpdateBusinessInput;
    const business = await this.businessService.updateBusiness({
      businessId: params.businessId,
      input: body,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business details updated successfully',
      data: { business },
      requestId: req.requestId,
    });
  };

  public updateBranding = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as BusinessBrandingInput;
    const branding = await this.brandingService.updateBusinessBranding({
      businessId: params.businessId,
      branding: body,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business branding updated successfully',
      data: { branding },
      requestId: req.requestId,
    });
  };

  public updateHours = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as { hours: BusinessHourInputSlot[] };
    const hours = await this.hoursService.updateBusinessHours({
      businessId: params.businessId,
      hours: body.hours,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business hours updated successfully',
      data: { hours },
      requestId: req.requestId,
    });
  };

  public updateStatus = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as {
      status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
      reason?: string;
    };
    const business = await this.businessService.updateBusinessStatus({
      businessId: params.businessId,
      status: body.status,
      reason: body.reason,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business status updated successfully',
      data: { business },
      requestId: req.requestId,
    });
  };

  public updatePublication = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as {
      publicationStatus: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';
    };
    const business = await this.businessService.updatePublicationStatus({
      businessId: params.businessId,
      publicationStatus: body.publicationStatus,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business publication status updated successfully',
      data: { business },
      requestId: req.requestId,
    });
  };

  public archiveAdmin = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const business = await this.businessService.archiveBusiness({
      businessId: params.businessId,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business archived safely',
      data: { business },
      requestId: req.requestId,
    });
  };

  public listOwnerBusinesses = async (req: Request, res: Response): Promise<void> => {
    const businesses = await this.businessService.listOwnerBusinesses(req.auth!.userId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Assigned businesses retrieved successfully',
      data: { businesses },
      requestId: req.requestId,
    });
  };

  public getOwnerBusinessDetail = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const business = await this.businessService.getOwnerBusinessDetail(params.businessId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business profile retrieved successfully',
      data: { business },
      requestId: req.requestId,
    });
  };

  public getPublicProfile = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { slug: string };
    const business = await this.businessService.getPublicBusinessProfile(params.slug);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Public business profile retrieved successfully',
      data: { business },
      requestId: req.requestId,
    });
  };
}
