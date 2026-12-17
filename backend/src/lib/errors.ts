export class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/** Unwraps a Supabase result, turning database errors into HTTP errors. */
export function unwrap<T>(res: { data: T; error: { code?: string; message: string } | null }): NonNullable<T> {
  if (res.error) {
    if (res.error.code === '23505') throw new HttpError(409, 'This record already exists');
    if (res.error.code === '23514') throw new HttpError(400, 'Invalid time range');
    if (res.error.code === '23503') throw new HttpError(400, 'Referenced record does not exist');
    throw new Error(res.error.message);
  }
  if (res.data === null || res.data === undefined) throw new HttpError(404, 'Not found');
  return res.data;
}
