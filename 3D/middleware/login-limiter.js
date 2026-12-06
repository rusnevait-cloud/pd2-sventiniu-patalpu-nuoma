// Prisijungimo bandymų limitas
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

const attempts = {};

function makeKey(ip, email) {
  return ip + '|' + email;
}

function minutesLeft(ip, email) {
  const entry = attempts[makeKey(ip, email)];
  if (!entry || !entry.lockedUntil) {
    return 0;
  }
  const msLeft = entry.lockedUntil - Date.now();
  if (msLeft <= 0) {
    delete attempts[makeKey(ip, email)];
    return 0;
  }
  return Math.ceil(msLeft / 60000);
}

function addFailure(ip, email) {
  const key = makeKey(ip, email);
  if (!attempts[key]) {
    attempts[key] = { count: 0, lockedUntil: 0 };
  }
  attempts[key].count += 1;
  if (attempts[key].count >= MAX_FAILURES) {
    attempts[key].lockedUntil = Date.now() + LOCK_MINUTES * 60 * 1000;
  }
}

function clearFailures(ip, email) {
  delete attempts[makeKey(ip, email)];
}

module.exports = { minutesLeft, addFailure, clearFailures };
