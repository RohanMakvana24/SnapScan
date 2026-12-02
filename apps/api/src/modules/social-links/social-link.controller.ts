import type { Request, Response } from 'express';
import { sendSuccess } from '../../core/responses/api-response';
import { SocialLinkService } from './social-link.service';
import type { CreateSocialLinkInput, UpdateSocialLinkInput } from './social-link.validation';

export class SocialLinkController {
  constructor(private readonly service = new SocialLinkService()) {}

  private buildCtx(req: Request, businessId: string) {
    return {
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      businessId,
      requestId: req.requestId,
    };
  }

  public list = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const socialLinks = await this.service.listSocialLinks(this.buildCtx(req, businessId));

    sendSuccess(res, {
      statusCode: 200,
      message: 'Social links retrieved successfully',
      data: { socialLinks },
      requestId: req.requestId,
    });
  };

  public create = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as CreateSocialLinkInput;
    const socialLink = await this.service.createSocialLink(this.buildCtx(req, businessId), body);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Social link created successfully',
      data: { socialLink },
      requestId: req.requestId,
    });
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const { businessId, linkId } = res.locals.validated?.params as {
      businessId: string;
      linkId: string;
    };
    const body = res.locals.validated?.body as UpdateSocialLinkInput;
    const socialLink = await this.service.updateSocialLink(
      this.buildCtx(req, businessId),
      linkId,
      body,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Social link updated successfully',
      data: { socialLink },
      requestId: req.requestId,
    });
  };

  public remove = async (req: Request, res: Response): Promise<void> => {
    const { businessId, linkId } = res.locals.validated?.params as {
      businessId: string;
      linkId: string;
    };
    await this.service.removeSocialLink(this.buildCtx(req, businessId), linkId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Social link removed',
      data: null,
      requestId: req.requestId,
    });
  };

  public reorder = async (req: Request, res: Response): Promise<void> => {
    const { businessId } = res.locals.validated?.params as { businessId: string };
    const body = res.locals.validated?.body as { orderedIds: string[] };
    const socialLinks = await this.service.reorderSocialLinks(
      this.buildCtx(req, businessId),
      body.orderedIds,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: 'Social links reordered successfully',
      data: { socialLinks },
      requestId: req.requestId,
    });
  };
}
