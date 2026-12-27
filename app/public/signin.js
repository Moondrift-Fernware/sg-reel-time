// Our sign-in ID from Google. It isn't a secret: every page that shows the button carries it.
export const GOOGLE_ID = '137164051465-ale1qvajao8ab6q3thg9eg9kg1frfna6.apps.googleusercontent.com';
// Google only shows the button on these addresses. Anywhere else, people use their book code.
export const canUseGoogle = (origin) =>
  ['https://sg-reel-time.vercel.app', 'http://localhost:4180', 'http://localhost'].includes(origin);
