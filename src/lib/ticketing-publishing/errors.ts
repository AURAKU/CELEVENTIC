export class TicketPublishingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TicketPublishingError";
  }
}
