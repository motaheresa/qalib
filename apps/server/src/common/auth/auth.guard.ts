import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { AppError } from "../errors/app-error.js";
import { IS_PUBLIC_KEY } from "./public.decorator.js";

/**
 * Global guard, deny by default: every route needs authentication unless it
 * (or its controller) is marked @Public(). There is no real authentication
 * yet, so every non-public route answers 401 UNAUTHENTICATED.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic === true) {
      return true;
    }
    throw new AppError({
      status: 401,
      code: "UNAUTHENTICATED",
      title: "Unauthorized",
      detail: "Authentication is required to access this resource.",
    });
  }
}
