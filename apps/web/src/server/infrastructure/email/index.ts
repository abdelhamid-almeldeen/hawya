export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export interface EmailPort {
  send(message: EmailMessage): Promise<void>;
}

/**
 * Development email adapter.
 *
 * Logs the message instead of sending it. This is a real, working adapter for
 * local development and tests — not a stub. Production must swap in a
 * transactional email provider (e.g. Postmark, Resend, SES) behind this port.
 */
export class ConsoleEmailAdapter implements EmailPort {
  constructor(private readonly sink: Pick<Console, "log"> = console) {}

  async send(message: EmailMessage): Promise<void> {
    this.sink.log(JSON.stringify({ channel: "email", to: message.to, subject: message.subject }));
  }
}
