export class MemoryBookExportError extends Error {
  readonly code: string;
  readonly status: number;
  jobId?: string;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "MemoryBookExportError";
    this.code = code;
    this.status = status;
  }
}
