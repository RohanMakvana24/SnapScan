import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { OwnerService } from './owner.service';
import type { AssignBusinessOwnerInput, ListOwnersQuery } from './owner.validation';

export class OwnerController {
  constructor(private readonly service = new OwnerService()) {}

  public list = async (req: Request, res: Response): Promise<void> => {
    const query = res.locals.validated?.query as ListOwnersQuery;
    const result = await this.service.listOwners(query);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business owners retrieved successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public create = async (req: Request, res: Response): Promise<void> => {
    const body = res.locals.validated?.body as {
      fullName: string;
      email: string;
      phone: string | null;
    };

    const result = await this.service.createOwner({
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 201,
      message: 'Business owner account created successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public getDetail = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { ownerId: string };
    const owner = await this.service.getOwnerDetail(params.ownerId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business owner details retrieved successfully',
      data: { owner },
      requestId: req.requestId,
    });
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { ownerId: string };
    const body = res.locals.validated?.body as {
      fullName?: string;
      email?: string;
      phone?: string | null;
    };

    const owner = await this.service.updateOwner({
      ownerId: params.ownerId,
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business owner updated successfully',
      data: { owner },
      requestId: req.requestId,
    });
  };

  public updateStatus = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { ownerId: string };
    const body = res.locals.validated?.body as {
      status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
      reason?: string;
    };

    const owner = await this.service.updateOwnerStatus({
      ownerId: params.ownerId,
      status: body.status,
      reason: body.reason,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Business owner status updated successfully',
      data: { owner },
      requestId: req.requestId,
    });
  };

  public resetPassword = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { ownerId: string };
    const result = await this.service.resetOwnerPassword({
      ownerId: params.ownerId,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Temporary password reset generated successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public assignToBusiness = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as AssignBusinessOwnerInput;

    const result = await this.service.assignOwnerToBusiness({
      businessId: params.businessId,
      input: body,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 201,
      message: 'Owner assigned to business successfully',
      data: result,
      requestId: req.requestId,
    });
  };

  public removeFromBusiness = async (req: Request, res: Response): Promise<void> => {
    const params = res.locals.validated?.params as { businessId: string; ownerId: string };
    await this.service.removeOwnerFromBusiness({
      businessId: params.businessId,
      ownerId: params.ownerId,
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    sendSuccess(res, {
      statusCode: 200,
      message: 'Owner removed from business',
      data: null,
      requestId: req.requestId,
    });
  };
}
