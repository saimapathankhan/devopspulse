# My DevOpsPulse development notes

I built DevOpsPulse so a dev team can see whether its services are up, and handle incidents when one goes down. It is a MERN app.

I used Code0 (v2.3.5) with free OpenRouter models such as GLM 5.3 and Nemotron. I used it for planning, Phase 1, Phase 2, Phase 3B and part of Phase 5. The other phases were done without Code0, mainly because of the free limit of 50 requests a day.

## Planning (19 Dec, with Code0)
I gave Code0 my six features and asked for a plan only, no code. The first try produced no plan, so I asked again. It asked about the database, Gemini key, health check timing and testing. I chose MongoDB Atlas, a 60 second check with a 5 second timeout, and mongodb-memory-server for tests. I asked for Recharts instead of Chart.js, a frontend phase (3B), validation and central error handling in every phase, and a README phase. The final plan had 8 tasks.

## Phase 1: Project setup (with Code0)
I ran only this task, not "Run all", so I could review it. Code0 created client and server and the package.json files.

Error: its npm install failed because the root folder has no package.json, and it stopped the commit.
How I solved it: I installed inside client and server myself, ran `node server.js`, saw it on port 5000, then chose "Commit anyway".
I also noticed bcrypt was missing from the first dependency list.

## Phase 2: JWT login and roles (with Code0)
Register, login, admin and developer roles, role middleware and tests.

Error 1: the test command used `tail`, which Windows does not have, so it failed with exit code 255.
Error 2: Code0 wrote test files into `server/test` when the tests belonged in `server/tests`. It tried to move the folder with a tool that did not exist, then added jest.config.js pointing to `tests`. The test runs were still failing when the daily limit was reached (59 of 50).
How it ended: the tests are now in `server/tests` with a setup file, and they pass.

I also found a privilege escalation bug in roles and fixed it.

## Phase 3: Services and health checks
Service create, list, edit, delete and health checks with response time. 22 tests passed at this stage. I noted SSRF as a risk, because a user can enter any URL.

## Phase 3B: Frontend (with Code0)
Code0 built the router, auth context, login, register, services page and styles.

Errors in its first drafts: App.jsx had duplicate routes, Register had empty inputs, the services requests did not send the token, there was no Edit button, and "Add Service" was wrongly limited to admins.
How it was solved: it rewrote App.jsx and Register, and added api.js to send the token and handle errors.

It also tried to run `npm run dev`, which never exits. I told it to use `npm run build`, not to touch server/, and later limited it to Services.jsx and api.js. I reviewed each Allow popup, including the rename to `setActionError`. It checked that the code compiled and showed the changed files with git, then the limit was reached (52 of 50).

## Phase 4: Incidents
Incidents open automatically when a service goes down, resolve when it recovers, do not duplicate, and can be assigned to developers. Tests are in incidents.test.js.

## Phase 5: Gemini AI suggestion (partly with Code0)
Code0 wrote utils/gemini.js and started adding it to incidentController.js.

Error: "old_string was not found". It read the same file again and again and the same popup kept coming. The cause was Windows CRLF line endings. Then the limit was reached (54 of 50).
How I solved it: I stopped allowing the repeated popup, and the controller, route, button and tests were completed without Code0.

## Phase 5b: Automatic health checks
A scheduler checks all services every 60 seconds. Tests are in scheduler.test.js.

## Phase 6: Analytics and charts
Check history, uptime and response time charts.
Problem: the range dropdown stretched across the section.
Fix: I limited its width in style.css.

## Phase 7: README, testing and final checks
Error: `cd ..\client` gave "Cannot find path" because I was already in the root folder. `cd client` worked.
The README was saved as UTF-16, so it needs to be saved as UTF-8.

## Testing and validation
`npm test` in server: 7 suites, 52 tests, all passed (Jest and Supertest, in-memory MongoDB). They cover auth, roles, services, incidents, scheduler, AI suggestion and analytics.

`npm run build` in client passed, with a warning that the bundle is over 500 kB.

In the browser I checked login, dashboard, charts, services, one open incident for a broken URL, and no delete button for a developer.

Validation middleware rejects bad input before the controllers. 401 means not logged in, 403 means no permission. Errors go through one error handler.

## What I learned
Read every command and change before allowing it, keep prompts small and specific, and cancel a popup that keeps repeating.