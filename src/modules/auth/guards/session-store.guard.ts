import { CanActivate, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { RedisService } from "../../../infra/redis.service";

@Injectable()
export class SessionStoreGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  canActivate(): boolean {
    if (!this.redis.isSessionStoreReady()) {
      throw new ServiceUnavailableException({
        message: "Session storage temporarily unavailable",
        errorCode: "SESSION_STORE_UNAVAILABLE",
      });
    }
    return true;
  }
}
