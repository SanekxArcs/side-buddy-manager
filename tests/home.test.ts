import { describe, expect, it } from 'vitest';
import { temporaryHome } from '../core/home';

describe('temporary sign-in homes', () => {
  it('recognises sign-in, OAuth and callback addresses', () => {
    for (const url of [
      'https://accounts.google.com/signin?code_challenge=secret',
      'https://app.example/login',
      'https://app.example/app/signin/',
      'https://app.example/Sign-In?next=/',
      'https://id.example/authorize?client_id=1',
      'https://api.example/v2/oauth/token',
      'https://app.example/auth/callback?code=abc&state=xyz',
      'https://app.example/auth/error',
      'https://app.example/?access_token=1',
      'https://app.example/?id_token=1',
      'https://app.example/done?code=abc&state=xyz',
    ])
      expect(temporaryHome(url), url).toBe(true);
  });
  it('keeps ordinary pages that mention sign-in words deeper in the path or carry a plain code', () => {
    for (const url of [
      'https://app.example/project/42',
      'https://docs.example/guides/auth/login',
      'https://docs.example/en/help/signin-problems',
      'https://shop.example/products?code=SAVE10',
      'https://tracker.example/issues/123?code=42&page=2',
      'https://app.example/loginfo',
      'not a url',
    ])
      expect(temporaryHome(url), url).toBe(false);
  });
});
