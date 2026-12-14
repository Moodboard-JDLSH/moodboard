import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcrypt";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/moodboard_test";
process.env.JWT_SECRET = "test-suite-jwt-secret-minimum-32-chars";

const {
  AUTH_COOKIE_NAME,
  loginUser,
  registerUser,
  signAuthToken,
  verifyAuthToken,
} = await import("../src/services/authService.js");
const { optionalAuth, requireAuth } = await import("../src/middleware/auth.js");
const { User } = await import("../src/models/User.js");

test("signAuthToken and verifyAuthToken round-trip userId and reject invalid tokens", () => {
  const userId = "65f000000000000000000101";
  const token = signAuthToken(userId);
  const payload = verifyAuthToken(token);
  assert.equal(payload.sub, userId);

  assert.throws(() => verifyAuthToken(`${token}tampered`));
});

test("registerUser hashes password and returns generic conflict error for duplicate email", async (t) => {
  const password = "StrongPassword123!";
  let storedUser = null;

  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async (doc) => {
    storedUser = { _id: "65f000000000000000000102", ...doc };
    return storedUser;
  });

  const created = await registerUser({
    name: "  Alex Rivera  ",
    email: "Alex@Example.com",
    password,
  });

  assert.equal(created.user.name, "Alex Rivera");
  assert.equal(created.user.email, "alex@example.com");
  assert.notEqual(created.user.passwordHash, password);
  assert.equal(await bcrypt.compare(password, created.user.passwordHash), true);
  assert.equal(verifyAuthToken(created.token).sub, "65f000000000000000000102");

  t.mock.restoreAll();
  t.mock.method(User, "findOne", async () => ({ _id: "existing" }));

  await assert.rejects(
    () =>
      registerUser({
        name: "Alex Rivera",
        email: "alex@example.com",
        password,
      }),
    (err) => err.statusCode === 409 && err.message === "Unable to create account with this email",
  );
});

test("loginUser returns generic 401 error for unknown email or wrong password", async (t) => {
  const passwordHash = await bcrypt.hash("CorrectPass123!", 10);

  t.mock.method(User, "findOne", async () => null);
  await assert.rejects(
    () => loginUser({ email: "nobody@example.com", password: "AnyPassword123!" }),
    (err) => err.statusCode === 401 && err.message === "Invalid email or password",
  );

  t.mock.restoreAll();
  t.mock.method(User, "findOne", async () => ({
    _id: "65f000000000000000000103",
    email: "maya@example.com",
    passwordHash,
  }));

  await assert.rejects(
    () => loginUser({ email: "maya@example.com", password: "WrongPassword!" }),
    (err) => err.statusCode === 401 && err.message === "Invalid email or password",
  );

  const success = await loginUser({ email: "MAYA@example.com", password: "CorrectPass123!" });
  assert.equal(verifyAuthToken(success.token).sub, "65f000000000000000000103");
});

test("requireAuth and optionalAuth enforce cookie authentication", async (t) => {
  const missingReq = { cookies: {} };
  let nextErr = null;
  await requireAuth(missingReq, {}, (err) => {
    nextErr = err;
  });
  assert.equal(nextErr?.statusCode, 401);
  assert.equal(nextErr?.message, "Authentication required");

  const optionalReq = { cookies: {} };
  let optionalErr = "unset";
  await optionalAuth(optionalReq, {}, (err) => {
    optionalErr = err;
  });
  assert.equal(optionalErr, undefined);
  assert.equal(optionalReq.user, null);

  const userDoc = { _id: "65f000000000000000000104", name: "Sora" };
  t.mock.method(User, "findById", async () => userDoc);

  const validToken = signAuthToken(userDoc._id);
  const authedReq = { cookies: { [AUTH_COOKIE_NAME]: validToken } };
  let authedErr = "unset";
  await requireAuth(authedReq, {}, (err) => {
    authedErr = err;
  });
  assert.equal(authedErr, undefined);
  assert.deepEqual(authedReq.user, userDoc);
});
