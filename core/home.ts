/** Recognize transient authentication addresses without rewriting user URLs. */
export function temporaryHome(url: string): boolean {
  try {
    const u = new URL(url);
    // Sign-in segments count only at the start of the path: /login or /app/login, not
    // /docs/guides/login. A bare `code` parameter is common in ordinary links; OAuth
    // callbacks carry `state` with it.
    const leading = u.pathname.split('/').filter(Boolean).slice(0, 2);
    return (
      /(^|\.)accounts\.google\.com$/i.test(u.hostname) ||
      leading.some((segment) => /^(?:login|signin|sign-in|authorize)$/i.test(segment)) ||
      /\/oauth(?:\/|$)/i.test(u.pathname) ||
      /\/auth\/(?:callback|error)(?:\/|$)/i.test(u.pathname) ||
      ['access_token', 'id_token', 'code_challenge'].some((key) => u.searchParams.has(key)) ||
      (u.searchParams.has('code') && u.searchParams.has('state'))
    );
  } catch {
    return false;
  }
}
