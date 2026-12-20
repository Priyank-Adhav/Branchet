import http from 'k6/http'
import { check, sleep } from 'k6'
import { Counter } from 'k6/metrics'

const BASE = __ENV.BASE_URL || 'http://localhost:8080'
const COOKIE = __ENV.SESSION_COOKIE
const PROJECT = __ENV.PROJECT_ID
const VARIANT = __ENV.VARIANT || 'main'
const compileSuccesses = new Counter('resume_compile_successes')

export const options = {
  scenarios: {
    compile: { executor: 'shared-iterations', vus: 3, iterations: Number(__ENV.COMPILE_ITERATIONS || 12), maxDuration: '8m', exec: 'compile' },
    saves: { executor: 'shared-iterations', vus: 1, iterations: 6, maxDuration: '3m', exec: 'saveVersion' },
  },
  thresholds: { http_req_failed: ['rate<0.15'] },
}

function headers(csrf) {
  return { Cookie: COOKIE, 'Content-Type': 'application/json', ...(csrf ? { [csrf.headerName]: csrf.token } : {}) }
}

export function setup() {
  if (!COOKIE || !PROJECT) throw new Error('Set SESSION_COOKIE and PROJECT_ID; do not put them in the script.')
  if (!/^[0-9a-f-]{36}$/i.test(PROJECT)) throw new Error('PROJECT_ID must be a real project UUID, not the example placeholder.')
  const sessionResponse = http.get(`${BASE}/api/auth/me`, { headers: { Cookie: COOKIE } })
  check(sessionResponse, { 'session is authenticated': response => response.status === 200 })
  if (sessionResponse.status !== 200) throw new Error(`Protected session check returned HTTP ${sessionResponse.status}; SESSION_COOKIE must contain the Cookie header value, such as JSESSIONID=... .`)
  const csrfResponse = http.get(`${BASE}/api/auth/csrf`, { headers: { Cookie: COOKIE } })
  if (csrfResponse.status !== 200) throw new Error(`CSRF token request returned HTTP ${csrfResponse.status}.`)
  const csrf = csrfResponse.json()
  const path = `/api/projects/${PROJECT}/variants/${encodeURIComponent(VARIANT)}/versions`
  const history = http.get(`${BASE}${path}`, { headers: headers(csrf) })
  check(history, { 'test variant is accessible': response => response.status === 200 })
  if (history.status !== 200) throw new Error(`Project/variant preflight returned HTTP ${history.status}: ${history.body.slice(0, 300)}`)
  if (history.json().length > 90) throw new Error('Choose a disposable variant with fewer than 90 saved versions.')
  return { csrf }
}

export function compile(data) {
  const csrf = data.csrf
  const response = http.post(`${BASE}/api/compiles`, JSON.stringify({
    engine: 'PDFLATEX',
    source: '\\documentclass{article}\n\\begin{document}\nLoad probe \\today\\end{document}',
  }), { headers: headers(csrf) })
  if (response.status !== 202) console.error(`Compile request returned HTTP ${response.status}: ${response.body.slice(0, 300)}`)
  check(response, { 'compile accepted': result => result.status === 202 })
  if (response.status !== 202) return
  const id = response.json('id')
  for (let attempt = 0; attempt < 90; attempt++) {
    sleep(1)
    const status = http.get(`${BASE}/api/compiles/${id}`, { headers: headers(csrf) })
    if (status.status !== 200) break
    const state = status.json('state')
    if (state === 'SUCCEEDED') { compileSuccesses.add(1); check(status, { 'compile succeeded': () => true }); return }
    if (state === 'FAILED' || state === 'TIMED_OUT') { check(status, { 'compile succeeded': () => false }); return }
  }
  check(null, { 'compile finished within 90 seconds': () => false })
}

export function saveVersion(data) {
  const csrf = data.csrf
  const path = `/api/projects/${PROJECT}/variants/${encodeURIComponent(VARIANT)}/versions`
  const history = http.get(`${BASE}${path}`, { headers: headers(csrf) })
  if (history.status !== 200) console.error(`Version history returned HTTP ${history.status}: ${history.body.slice(0, 300)}`)
  check(history, { 'version history loaded': response => response.status === 200 })
  if (history.status !== 200) return
  const versions = history.json()
  if (!versions.length) return
  const previous = versions[0]
  const result = http.post(`${BASE}/api/projects/${PROJECT}/versions`, JSON.stringify({
    branch: VARIANT,
    idempotencyKey: `k6-${__VU}-${__ITER}-${Date.now()}`,
    message: 'Local load probe',
    fileName: 'main.tex',
    content: `${previous.content}\n% local load probe ${__VU}-${__ITER}`,
    expectedHead: previous.id,
  }), { headers: headers(csrf) })
  if (result.status !== 201 && result.status !== 409) console.error(`Save request returned HTTP ${result.status}: ${result.body.slice(0, 300)}`)
  check(result, { 'version saved or concurrent conflict': response => response.status === 201 || response.status === 409 })
}
