import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createClient } from 'redis';
import { RedisService } from '../infra/redis.service';
import { RedisModule } from './redis';

jest.mock('redis', () => ({ createClient: jest.fn() }));

describe('Redis startup', () => {
  const client = {
    connect: jest.fn(),
    disconnect: jest.fn(),
    on: jest.fn(),
    ping: jest.fn(),
    quit: jest.fn(),
    isOpen: true,
    isReady: true,
  };

  function start() {
    return Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        RedisModule,
      ],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({ app: { redisUrl: 'redis://localhost:6379' } }),
      )
      .compile();
  }

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest
      .mocked(createClient)
      .mockReturnValue(client as unknown as ReturnType<typeof createClient>);
    client.isReady = true;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.resetAllMocks();
  });

  it('allows startup after 8 seconds and uses the same client when Redis recovers', async () => {
    client.isReady = false;
    let connected!: () => void;
    client.connect.mockReturnValue(
      new Promise<void>((resolve) => {
        connected = resolve;
      }),
    );
    const startup = start();
    await jest.advanceTimersByTimeAsync(0);
    expect(client.connect).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(8_000);
    const app = await startup;
    const cache = app.get(RedisService);
    await expect(cache.getHealthStatus()).resolves.toEqual({
      mode: 'redis',
      connected: false,
      degraded: true,
    });
    expect(client.disconnect).not.toHaveBeenCalled();
    expect(createClient).toHaveBeenCalledWith(
      expect.objectContaining({ disableOfflineQueue: true }),
    );
    client.isReady = true;
    connected();
    client.ping.mockResolvedValue('PONG');
    await expect(cache.getHealthStatus()).resolves.toEqual({
      mode: 'redis',
      connected: true,
      degraded: false,
    });
    await app.close();
    expect(client.quit).toHaveBeenCalledTimes(1);
  });

  it('stops an unfinished connection on shutdown without queueing QUIT', async () => {
    client.isReady = false;
    client.connect.mockReturnValue(new Promise(() => {}));
    const startup = start();
    await jest.advanceTimersByTimeAsync(8_000);
    const app = await startup;
    await app.close();
    expect(client.disconnect).toHaveBeenCalledTimes(1);
    expect(client.quit).not.toHaveBeenCalled();
  });

  it('keeps a successful connection after the startup deadline', async () => {
    client.connect.mockResolvedValue(undefined);
    client.ping.mockResolvedValue('PONG');
    const app = await start();
    await jest.advanceTimersByTimeAsync(20_000);
    expect(client.disconnect).not.toHaveBeenCalled();
    await expect(app.get(RedisService).getHealthStatus()).resolves.toEqual({
      mode: 'redis',
      connected: true,
      degraded: false,
    });
    await app.close();
    expect(client.quit).toHaveBeenCalledTimes(1);
  });

  it('returns degraded status without queueing a ping while Redis is reconnecting', async () => {
    client.connect.mockResolvedValue(undefined);
    const app = await start();
    client.isReady = false;
    await expect(app.get(RedisService).getHealthStatus()).resolves.toEqual({
      mode: 'redis',
      connected: false,
      degraded: true,
    });
    expect(client.ping).not.toHaveBeenCalled();
    await app.close();
  });
});
