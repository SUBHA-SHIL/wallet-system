export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);

    this.name = "AppError";
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409);

    this.name = "ConflictError";
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class InsufficientFundsError extends AppError {
  constructor(message: string) {
    super(message, 409);
    this.name = "InsufficientFundsError";
  }
}

