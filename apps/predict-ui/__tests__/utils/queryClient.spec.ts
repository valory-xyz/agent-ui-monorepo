import { createQueryClient } from '../../src/utils/queryClient';

describe('createQueryClient', () => {
  it('logs a refresh that fails and keeps the data', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(jest.fn());
    const queryClient = createQueryClient();
    const error = new Error('down');
    queryClient.setQueryData(['agentPerformance'], 'old numbers');

    await queryClient.prefetchQuery({
      queryKey: ['agentPerformance'],
      queryFn: () => Promise.reject(error),
      retry: false,
    });

    expect(consoleError).toHaveBeenCalledWith('Error fetching', ['agentPerformance'], error);
    expect(queryClient.getQueryData(['agentPerformance'])).toBe('old numbers');
    consoleError.mockRestore();
  });
});
