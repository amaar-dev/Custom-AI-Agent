export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function jsonError(
  statusCode: number,
  message: string,
  details?: unknown,
): Response {
  return Response.json(
    { error: message, details },
    { status: statusCode },
  );
}
