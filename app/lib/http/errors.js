// An error whose message is safe to show the visitor.
export const fail = (status, message) => Object.assign(new Error(message), { status });
export function need(ok, message, status = 400) {
  if (!ok) throw fail(status, message);
}
