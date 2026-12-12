export const apiUrl = process.env.REVIEWRISK_E2E_API_URL;
export const frontendUrl = process.env.REVIEWRISK_E2E_FRONTEND_URL;

const username = process.env.REVIEWRISK_E2E_ADMIN_USERNAME;
const password = process.env.REVIEWRISK_E2E_ADMIN_PASSWORD;

if (!apiUrl || !frontendUrl || !username || !password) {
  throw new Error("E2E runtime URLs and credentials must be provided by scripts/run-e2e.mjs.");
}

export const e2eCredentials = Object.freeze({ username, password });
