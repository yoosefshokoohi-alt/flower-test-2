// سرویس‌ورکر ساده فقط برای قابل‌نصب‌شدن روی صفحه‌ی اصلی موبایل
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", () => self.clients.claim());
self.addEventListener("fetch", () => {});
