export class AiError extends Error {
  constructor(message, { status = 500, retryable = false, code = 'ai_error' } = {}) {
    super(message);
    this.name = 'AiError';
    this.status = status;
    this.retryable = retryable;
    this.code = code;
  }
}
