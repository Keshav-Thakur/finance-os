Local development

- Use DATABASE_URL=postgresql://financeuser:financepass@127.0.0.1:5433/finance_os
- Backend: cd services/backend && npm install && node src/index.js
- Data service: python virtualenv, run parser service locally
- Frontend: cd services/frontend && npm install && npm run dev
- No git commits required for local runs (per project mode). Keep session logs under session-state.