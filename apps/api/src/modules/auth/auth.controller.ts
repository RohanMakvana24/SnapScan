import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../core/errors/app-error';
import { sendSuccess } from '../../core/responses/api-response';
import {
  AUTH_COOKIES,
  clearAuthCookies,
  setAuthCookies,
  setCsrfCookie,
} from '../../core/security/cookies';
import { generateCsrfToken } from '../../core/security/tokens';
import { AuthService } from './auth.service';

export class AuthController {
  constructor(private readonly authService = new AuthService()) {}

  public csrf = (req: Request, res: Response): void => {
    const existing = req.cookies?.[AUTH_COOKIES.CSRF_TOKEN];
    const csrfToken =
      typeof existing === 'string' && existing.length >= 32 ? existing : generateCsrfToken();

    setCsrfCookie(res, csrfToken);

    sendSuccess(res, {
      statusCode: 200,
      message: 'CSRF token ready',
      data: { csrfToken },
      requestId: req.requestId,
    });
  };

  public login = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body as { email: string; password: string };

    const result = await this.authService.login({
      email,
      password,
      userAgent: req.get('user-agent') ?? 'Unknown',
      ipAddress: req.ip ?? null,
      requestId: req.requestId,
    });

    setAuthCookies(res, result.tokens);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully',
      data: {
        user: result.user,
        csrfToken: result.tokens.csrfToken,
      },
      requestId: req.requestId,
    });
  };

  public refresh = async (req: Request, res: Response): Promise<void> => {
    const rawRefreshToken = req.cookies?.[AUTH_COOKIES.REFRESH_TOKEN];
    if (typeof rawRefreshToken !== 'string' || !rawRefreshToken) {
      clearAuthCookies(res);
      throw new UnauthorizedError('Refresh token is missing');
    }

    try {
      const result = await this.authService.refresh(rawRefreshToken, req.requestId);
      setAuthCookies(res, result.tokens);

      sendSuccess(res, {
        statusCode: 200,
        message: 'Session refreshed',
        data: {
          refreshed: true,
          csrfToken: result.tokens.csrfToken,
        },
        requestId: req.requestId,
      });
    } catch (error) {
      clearAuthCookies(res);
      throw error;
    }
  };

  public logout = async (req: Request, res: Response): Promise<void> => {
    const auth = req.auth!;
    await this.authService.logout(auth.userId, auth.sessionId, req.requestId);
    clearAuthCookies(res);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Signed out successfully',
      data: { loggedOut: true },
      requestId: req.requestId,
    });
  };

  public logoutAll = async (req: Request, res: Response): Promise<void> => {
    const auth = req.auth!;
    await this.authService.logoutAll(auth.userId, req.requestId);
    clearAuthCookies(res);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Signed out from all devices',
      data: { loggedOutAll: true },
      requestId: req.requestId,
    });
  };

  public me = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.getCurrentUser(req.auth!.userId);

    const existingCsrf = req.cookies?.[AUTH_COOKIES.CSRF_TOKEN];
    if (typeof existingCsrf !== 'string' || existingCsrf.length < 32) {
      setCsrfCookie(res, generateCsrfToken());
    }

    sendSuccess(res, {
      statusCode: 200,
      message: 'Current user loaded',
      data: { user },
      requestId: req.requestId,
    });
  };

  public changePassword = async (req: Request, res: Response): Promise<void> => {
    const auth = req.auth!;
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    await this.authService.changePassword({
      userId: auth.userId,
      sessionId: auth.sessionId,
      currentPassword,
      newPassword,
      requestId: req.requestId,
    });

    clearAuthCookies(res);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Password changed successfully. Please sign in again.',
      data: { passwordChanged: true },
      requestId: req.requestId,
    });
  };

  public sessions = async (req: Request, res: Response): Promise<void> => {
    const auth = req.auth!;
    const sessions = await this.authService.listSessions(auth.userId, auth.sessionId);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Active sessions loaded',
      data: { sessions },
      requestId: req.requestId,
    });
  };

  public revokeSession = async (req: Request, res: Response): Promise<void> => {
    const auth = req.auth!;
    const rawSessionId = req.params.sessionId;
    const targetSessionId = Array.isArray(rawSessionId) ? rawSessionId[0] : rawSessionId;

    const result = await this.authService.revokeSession({
      actorUserId: auth.userId,
      currentSessionId: auth.sessionId,
      targetSessionId: targetSessionId ?? '',
      requestId: req.requestId,
    });

    if (result.revokedCurrentSession) {
      clearAuthCookies(res);
    }

    sendSuccess(res, {
      statusCode: 200,
      message: 'Session revoked successfully',
      data: { revoked: true, revokedCurrentSession: result.revokedCurrentSession },
      requestId: req.requestId,
    });
  };
}
