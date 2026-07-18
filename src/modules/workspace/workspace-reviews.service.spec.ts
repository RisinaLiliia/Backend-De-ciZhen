import { WorkspaceReviewsService } from './workspace-reviews.service';

describe('WorkspaceReviewsService', () => {
  it('builds a full reviews section payload and resolves overflowing pages', async () => {
    const reviewsMock = {
      getPlatformOverview: jest
        .fn()
        .mockResolvedValueOnce({
          items: [
            {
              _id: 'review-1',
              rating: 2,
              text: 'Antwort kam zu spät.',
              authorName: 'Anna K.',
              createdAt: new Date('2026-07-01T10:00:00.000Z'),
            },
            {
              _id: 'review-2',
              rating: 5,
              text: 'Alles lief perfekt.',
              authorName: 'Ben M.',
              createdAt: new Date('2026-07-02T10:00:00.000Z'),
            },
          ],
          total: 3,
          limit: 5,
          offset: 0,
          summary: {
            total: 3,
            averageRating: 4,
            distribution: {
              '1': 0,
              '2': 1,
              '3': 0,
              '4': 0,
              '5': 2,
            },
          },
        })
        .mockResolvedValueOnce({
          items: [],
          total: 3,
          limit: 2,
          offset: 4,
          summary: {
            total: 3,
            averageRating: 4,
            distribution: {
              '1': 0,
              '2': 1,
              '3': 0,
              '4': 0,
              '5': 2,
            },
          },
        })
        .mockResolvedValueOnce({
          items: [
            {
              _id: 'review-3',
              rating: 5,
              text: 'Sehr zuverlässig.',
              authorName: '',
              createdAt: new Date('2026-07-03T10:00:00.000Z'),
            },
          ],
          total: 3,
          limit: 2,
          offset: 2,
          summary: {
            total: 3,
            averageRating: 4,
            distribution: {
              '1': 0,
              '2': 1,
              '3': 0,
              '4': 0,
              '5': 2,
            },
          },
        }),
    };

    const service = new WorkspaceReviewsService(reviewsMock as never);

    const result = await service.getReviewsOverview(
      { range: '30d', sort: 'created_desc', page: 3, limit: 2 },
      null,
      null,
      'de-DE',
    );

    expect(reviewsMock.getPlatformOverview).toHaveBeenNthCalledWith(1, 5, 0, 'created_desc', '30d');
    expect(reviewsMock.getPlatformOverview).toHaveBeenNthCalledWith(2, 2, 4, 'created_desc', '30d');
    expect(reviewsMock.getPlatformOverview).toHaveBeenNthCalledWith(3, 2, 2, 'created_desc', '30d');
    expect(result.filters.page).toBe(2);
    expect(result.filters.limit).toBe(2);
    expect(result.summary.items.find((item) => item.key === 'critical')?.value).toBe(1);
    expect(result.decisionPanel.queue).toHaveLength(2);
    expect(result.list.totalPages).toBe(2);
    expect(result.list.page).toBe(2);
    expect(result.list.items).toEqual([
      {
        id: 'review-3',
        authorName: 'Anonym',
        rating: 5,
        text: 'Sehr zuverlässig.',
        createdAt: '2026-07-03T10:00:00.000Z',
      },
    ]);
  });
});
