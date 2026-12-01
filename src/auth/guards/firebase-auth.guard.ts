import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { Request } from 'express'
import * as admin from 'firebase-admin' // Switch to Firebase Admin
import { UserService } from 'src/users/user.service'

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly userService: UserService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ])

    if (isPublic) return true

    const request = context.switchToHttp().getRequest<Request>()
    const authHeader = request.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) throw new UnauthorizedException()

    const token = authHeader.replace('Bearer ', '')

    let decodedToken: admin.auth.DecodedIdToken

    try {
      // Firebase verifies the signature, expiration, and audience automatically
      decodedToken = await admin.auth().verifyIdToken(token)
    } catch {
      throw new UnauthorizedException('Invalid or expired Firebase token')
    }

    // Resolve outside the token try/catch so database outages and disabled
    // accounts are not misreported as invalid credentials.
    request.user = await this.resolveUserFromToken(decodedToken)
    return true
  }

  private async resolveUserFromToken(payload: admin.auth.DecodedIdToken) {
    // In Firebase, 'sub' is identical to 'uid'
    const externalId = payload.uid
    const email = payload.email

    // Firebase doesn't have "groups" by default like Cognito.
    // If you use Custom Claims, they're on the payload.
    const roles: string[] = Array.isArray(payload.roles)
      ? (payload.roles as unknown[]).filter(
          (role): role is string => typeof role === 'string',
        )
      : []

    const name =
      typeof payload.name === 'string' ? payload.name : email?.split('@')[0]

    const dbUser = await this.userService.resolveFromExternalIdentity({
      externalId,
      email,
      name,
    })

    return {
      id: dbUser.id,
      email: dbUser.email ?? undefined,
      roles,
      username: dbUser.name ?? undefined,
      authTime: payload.auth_time,
    }
  }
}
