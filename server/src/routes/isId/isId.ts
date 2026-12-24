/** Whether a value off the wire can name something: a string, not empty. */
export const isId = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';
