# Code0 Development Notes

## Setup
- Tool: CodeZero (Code0) v2.3.5, VS Code extension
- Provider: OpenRouter (free models), because Copilot/Claude CLI not installed
- Challenges: free tier slow (1-4 min per turn), 50 requests/day limit

---

### Task 1: Project plan using Planned mode
- Date: 19-12-2026
- Mode / provider: Planned / OpenRouter (Auto free)
- Prompt: DevOpsPulse features + structure, "plan only, no code"
- What Code0 did: asked 4 questions (DB, Gemini key, health-check interval, test strategy), then wrote a 7-phase plan
- My decisions: MongoDB Atlas, 60s interval / 5s timeout, mongodb-memory-server for tests
- What I changed: asked to replace Chart.js with Recharts, add validation + error middleware in every phase, add Phase 7 (README + limitations)
- Challenge: first attempt produced no plan, had to re-prompt
- What I verified: read the plan, checked all required features are covered
- Outcome: plan approved, 7 tasks created
- Screenshots: (add)

---

### Task 2: Project scaffolding (Phase 1)
- Date: 19-12-2026
- Mode / provider: Planned / OpenRouter
- What Code0 did: created server/package.json, client setup, ran npm install
- Permission prompts I reviewed: npm install --prefix client (not in plan's allowed list, I allowed once)
- What I verified: (folder structure, npm install success, server starts)
- What I changed / rejected:
- Outcome:
- Screenshots: (add)

### Task 2: Project scaffolding (Phase 1)
- Date: 19-12-2026
- Mode / provider: Planned (plan approved, task run one by one) / OpenRouter free
- How I started: Approved the plan, chose "build on main" branch, then clicked Run on only the Phase 1 task (not "Run all"), so I could review each step.
- What Code0 did:
  - Created the server/ and client/ folders
  - Wrote server/package.json with dependencies: express, mongoose, cors, express-validator, jsonwebtoken; and dev tools: jest, supertest, mongodb-memory-server
  - Ran `npm install --prefix client --no-audit --no-fund` to install the React client dependencies
- Permission prompts I handled:
  - Code0 asked permission for `npm install --prefix client ...` because it was not in the plan's allowed commands (npm test, npm run dev, npm run build).
  - I read the command, understood it only installs packages inside client/, and clicked "Allow" (once, not "Allow always").
  - The prompt came up twice, and I allowed it each time after checking the command.
- What I verified myself:
  - client/ and server/ folders exist in the Explorer
  - package.json lists the packages I expected
  - (add: npm install finished without errors)
- What I noticed / will check later: bcrypt is not in the list yet, it will be needed in Phase 2 for password hashing.
- Outcome: Project structure ready (client + server with dependencies).
- Screenshots: permission popup, package.json diff, Explorer folder structure


- Problem: Code0 ka npm install fail hua (root package.json nahi tha, plan ke allowed commands ke bahar). Maine khud server/ aur client/ mein npm install chalaya.
- Verified: node server.js chalaya, "Server listening on port 5000" aaya.
- Commit: Code0 ne commit roka tha kyunki uski check fail hui thi. Install aur server test khud karne ke baad maine "Commit anyway" dabaya.



### Task 3: (Auth / Services)
- Date:
- Prompt:
- What Code0 did:
- What I verified (Postman):
- What I changed:
- Outcome:

### Task 4: Debugging with Bug Hunter
(fill when a real bug appears)

### Task 5: Tests with Test Writer
(fill after tests are written)




Phase 5 status (21-12-2026)
- Done: server/utils/gemini.js created (needs cleanup: remove abort-controller require)
- Not done: controller suggest(), route /:id/suggest, tests/suggest.test.js,
  Incidents.jsx button + state, style.css .ai-box
- Blocker: CodeZero hit OpenRouter free limit (50 req/day); resets daily
- Lesson: if the same Allow dialog repeats, press Cancel, don't loop
- Lesson: files may have CRLF endings; multi-line edits from CodeZero can fail
- .env: GEMINI_API_KEY + GEMINI_MODEL (key never shown or committed)
- Pending: rotate Atlas DB password and JWT secret
- Commit is done by me manually, not by CodeZero


