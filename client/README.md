# Learnloom frontend

React, TypeScript and Vite, styled with CSS Modules.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
npm run lint
npm test
```

The API calls need the backend running on `http://localhost:8000`.

## Structure

```
src/
├── api/          # axios client and shared request code
├── assets/       # images and fonts imported by components
├── components/   # reusable UI, one folder each: Name.tsx + Name.module.css
├── features/     # code for one domain: auth, courses, messaging, profile
├── hooks/        # shared hooks
├── layouts/      # AppShell: the header, menu and footer around every page
├── locales/      # en.json and ar.json: every text on the website
├── pages/        # one folder per route; role-only pages go in student/ or teacher/
├── store/        # Redux store
├── styles/       # global.css: theme variables and reset; panel.module.css: the box around a section
├── types/        # shared types
├── App.tsx       # routes
├── i18n.ts       # language setup, saved choice, page direction
└── main.tsx
```

Colors and spacing live as CSS variables in `src/styles/global.css`. Everything else goes in a `.module.css` file next to its component.

## Languages

The website is in English and Arabic, with react-i18next. Put every text in both `src/locales/en.json` and `ar.json`, and read it with `t('section.key')`. A test fails if the two files differ in keys, plural forms or `{{values}}`. Arabic counts need six plural forms (`_zero`, `_one`, `_two`, `_few`, `_many`, `_other`).

Arabic pages run right to left, so use logical CSS properties: `margin-inline-start`, not `margin-left`, and `text-align: start`, not `left`. Every request sends the language in `Accept-Language`, so the server answers in it too. Put text that people wrote, such as a title or a comment, inside `<bdi>`. Without it, an English sentence on an Arabic page shows its full stop at the wrong end.
