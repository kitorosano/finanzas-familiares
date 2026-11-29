export const DEFAULT_BATCH_SIZE = 50;
export const MAX_BATCH_SIZE = 250;

export const BASE_RETRY_DELAY_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_RETRY_DELAY_MS = 24 * 60 * 60 * 1000; // 24 hours

export const EXECUTION_SAVEPOINT = 'recurring_transaction_creation';

export const PROCESS_RESULTS = ['idle', 'succeeded', 'failed'] as const;
