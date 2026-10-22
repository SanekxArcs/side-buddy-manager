/** Recognize transient authentication addresses without rewriting user URLs. */
export function temporaryHome(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      /(^|\.)accounts\.google\.com$/i.test(u.hostname) ||
      /\/(?:login|signin|sign-in|oauth|authorize)(?:\/|$)/i.test(u.pathname) ||
      /\/auth\/(?:callback|error)(?:\/|$)/i.test(u.pathname) ||
      ['code', 'access_token', 'id_token', 'code_challenge'].some((key) => u.searchParams.has(key))
    );
  } catch {
    return false;
  }
}
