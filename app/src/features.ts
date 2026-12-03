// Feature flags (manual §15, §16, D55, D56). Plain constants: flip them here and rebuild.
//  - shop: the 小铺 (shop) and every price, claim button, lock badge, paywall pop-up and shop link. Off → no shop,
//    price or lock appears anywhere.
//  - shopBeta: friend playtest mode. Everything is free ("正式版 ¥X · 内测免费"), nothing is charged, and claiming an
//    item asks one willingness-to-pay question. Off → prices show as plain prices and items unlock with a redeem code
//    (or a real payment once `payments` is on).
//  - payments: a real payment provider is wired in (shop/payment.ts, D56). Off → the paywall pop-up says payment is
//    still being connected and `startCheckout` answers 'unavailable'. Needs a registered provider to do anything.
//  - online: reserved (manual §16); nothing reads it yet.
export const FEATURES = {
  shop: true,
  shopBeta: true,
  payments: false,
  online: false,
} as const;
