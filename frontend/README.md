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
├── layouts/      # StudentLayout (/), TeacherLayout (/teach) and their shared shell
├── pages/        # one folder per route; role-only pages go in student/ or teacher/
├── store/        # Redux store
├── styles/       # global.css: theme variables and reset
├── types/        # shared types
├── App.tsx       # routes
└── main.tsx
```

Colors and spacing live as CSS variables in `src/styles/global.css`. Everything else goes in a `.module.css` file next to its component.
