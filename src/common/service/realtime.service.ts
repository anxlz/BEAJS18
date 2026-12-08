import { CacheService, cacheService } from "./cache.service.js";

const PREFIX = "user:sockets:";
const socketsKey = (userId: string): string => `${PREFIX}${userId}`;

// Connected Sockets In Redis
export class RealtimeService {
    constructor(private readonly cache: CacheService = cacheService) {}

    // Returns Total Sockets
    async addSocket(userId: string, socketId: string): Promise<number> {
        await this.cache.sAdd({ key: socketsKey(userId), member: socketId });
        return await this.cache.sCard({ key: socketsKey(userId) });
    }

    // Returns Sockets Left
    async removeSocket(userId: string, socketId: string): Promise<number> {
        await this.cache.sRem({ key: socketsKey(userId), member: socketId });
        const left = await this.cache.sCard({ key: socketsKey(userId) });
        if (left === 0) {
            await this.cache.del({ key: socketsKey(userId) });
        }
        return left;
    }

    async isOnline(userId: string): Promise<boolean> {
        try {
            return (await this.cache.sCard({ key: socketsKey(userId) })) > 0;
        } catch {
            // Redis Down Means Unknown
            return false;
        }
    }

    // Clean Old Sockets
    async reset(): Promise<void> {
        const keys = await this.cache.keys({ prefix: PREFIX });
        if (keys.length) {
            await this.cache.del({ key: keys });
        }
    }
}

export const realtimeService = new RealtimeService();
