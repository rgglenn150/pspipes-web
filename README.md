# pspipes-web

> Personal portfolio website showcasing mobile and web development projects

Built with [Next.js 16](https://nextjs.org), [React 19](https://react.dev), and [Tailwind CSS v4](https://tailwindcss.com).

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38bdf8?style=flat-square&logo=tailwind-css)

## Features

- Modern, responsive design with dark theme
- Animated gradient backgrounds and hover effects
- Optimized images with Next.js Image component
- SEO-ready with metadata configuration

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 16** | React framework with App Router |
| **React 19** | UI library |
| **TypeScript** | Type safety |
| **Tailwind CSS v4** | Utility-first CSS |
| **Geist Font** | Typography via next/font |

---

**pspipes** - [github.com/pspipes](https://github.com/pspipes)

## 3D print shop

`/3D-Print-Shop` is a small private tool with its own layout and styles. The public pages don't link to it.

- Pages: `app/(shop)/`. Screens and rules: `shop/`. The public site is in `app/(site)/`; neither uses the other's code.
- Records and sign-in are in `motoclub-connect-backend` (its `shop/README.md`). Only this site's server talks to it (`shop/api/backend.ts`), never the browser.
- Settings, all optional: `SITE_PROXY_SECRET` (same value as in the backend, at least 32 characters) lets the backend count wrong passwords per visitor. `SHOP_API_URL` points to another backend, for tests.
- Checks: `npm test`, and `npm run test:e2e` with what `playwright.config.ts` asks for.
