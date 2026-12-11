// Error de aplicación con código HTTP y clave i18n (el mensaje se traduce al presentarlo).
class AppError extends Error {
  constructor(status, code, params = {}, details) {
    super(code);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.params = params;
    this.details = details;
  }

  static notFound(code = 'errors.notFound', params) { return new AppError(404, code, params); }
  static badRequest(code = 'errors.invalidRequest', params, details) { return new AppError(400, code, params, details); }
  static validation(details) { return new AppError(422, 'errors.validation', {}, details); }
  static conflict(code, params) { return new AppError(409, code, params); }
}

module.exports = AppError;
