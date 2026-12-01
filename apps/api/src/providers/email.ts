export interface EmailProvider {
  send(message: {
    to: string;
    subject: string;
    html: string;
    idempotencyKey: string;
  }): Promise<{ id: string }>;
}
// Resend adapter and transactional outbox delivery arrive in Phase 4.
