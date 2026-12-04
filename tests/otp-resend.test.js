const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { jest: mock, test, expect } = require("@jest/globals");

function loadAuthContext(signUpState) {
  const clerkSignUp = {
    create: mock.fn().mockResolvedValue({}),
    prepareEmailAddressVerification: mock.fn().mockResolvedValue({}),
    ...signUpState,
  };
  const deps = {
    react: {
      createContext: (def) => ({
        Provider: ({ value, children }) => ({ props: { value, children } }),
        _default: def,
      }),
      useContext: () => null,
      useCallback: (fn) => fn,
      useMemo: (fn) => fn(),
      useEffect: () => {},
      useState: (init) => [init, mock.fn()],
      useRef: (init) => ({ current: init }),
    },
    "@clerk/expo": {
      useAuth: () => ({
        isSignedIn: false,
        isLoaded: true,
        signOut: mock.fn(),
        getToken: mock.fn(),
      }),
      useClerk: () => ({ client: { sessions: [] } }),
      useUser: () => ({ user: null, isLoaded: true }),
      useSSO: () => ({ startSSOFlow: mock.fn() }),
    },
    "@clerk/expo/legacy": {
      useSignIn: () => ({
        signIn: { create: mock.fn() },
        setActive: mock.fn(),
        isLoaded: true,
      }),
      useSignUp: () => ({
        signUp: clerkSignUp,
        setActive: mock.fn(),
        isLoaded: true,
      }),
    },
    "expo-web-browser": {
      maybeCompleteAuthSession: mock.fn(),
      warmUpAsync: mock.fn().mockResolvedValue(),
      coolDownAsync: mock.fn().mockResolvedValue(),
    },
    "expo-linking": {},
    "expo-router": { useRouter: () => ({ replace: mock.fn() }) },
    "@/types": { ApiError: class ApiError extends Error {} },
    "@/lib/auth-token": { setAuthTokenGetter: mock.fn() },
    "@/api/client": { setUnauthorizedHandler: mock.fn() },
    "@/lib/socket": { disconnectSocket: mock.fn() },
    "@/lib/logger": {
      createLogger: () => ({
        info: mock.fn(),
        warn: mock.fn(),
        error: mock.fn(),
      }),
    },
    "@/api/user.api": { userApi: {} },
  };

  const filename = path.join(__dirname, "../src/context/auth-context.tsx");
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module: mod,
      exports: mod.exports,
      require: (name) => deps[name] ?? require(name),
    },
    { filename },
  );
  return {
    context: mod.exports.AuthProvider({ children: null }).props.value,
    clerkSignUp,
  };
}

test("resendSignUpCode reuses active sign-up attempt via prepareEmailAddressVerification", async () => {
  const { context, clerkSignUp } = loadAuthContext({
    status: "missing_requirements",
    emailAddress: "op@barangay.ph",
  });
  await context.resendSignUpCode(" op@barangay.ph ");
  expect(clerkSignUp.create).not.toHaveBeenCalled();
  expect(clerkSignUp.prepareEmailAddressVerification).toHaveBeenCalledWith({
    strategy: "email_code",
  });
});

test("resendSignUpCode creates sign-up only when no active attempt matches email", async () => {
  const { context, clerkSignUp } = loadAuthContext({
    status: null,
    emailAddress: null,
  });
  await context.resendSignUpCode("new@barangay.ph");
  expect(clerkSignUp.create).toHaveBeenCalledWith({
    emailAddress: "new@barangay.ph",
  });
  expect(clerkSignUp.prepareEmailAddressVerification).toHaveBeenCalledWith({
    strategy: "email_code",
  });
});

test("formatOtpResendError translates rate limits and surfaces Clerk messages", () => {
  const mod = { exports: {} };
  const filename = path.join(__dirname, "../src/lib/otp-input.ts");
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    { module: mod, exports: mod.exports },
    { filename },
  );
  const { formatOtpResendError } = mod.exports;
  expect(
    formatOtpResendError({ errors: [{ code: "too_many_requests" }] }),
  ).toContain("Too many resend requests");
  expect(
    formatOtpResendError({ errors: [{ longMessage: "Verification expired" }] }),
  ).toBe("Verification expired");
  expect(formatOtpResendError({})).toBe(
    "Unable to resend OTP. Please try again.",
  );
});
