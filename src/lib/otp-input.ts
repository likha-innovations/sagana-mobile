export function changeOtpCode(code: string, text: string, index: number, selection?: { start: number; end: number }): string {
  let digits = text.replace(/[^0-9]/g, '');
  const previous = code[index]?.trim();
  if (previous && digits.length > 1 && digits.length !== 6 && !(selection && selection.start !== selection.end)) {
    if (digits.startsWith(previous)) digits = digits.slice(1);
    else if (digits.endsWith(previous)) digits = digits.slice(0, -1);
  }
  if (digits.length >= 6) return digits.slice(0, 6);
  if (!digits) return code;

  const chars = code.padEnd(6, ' ').split('');
  if (digits.length > 1) {
    for (let i = 0; i < digits.length && index + i < 6; i++) {
      chars[index + i] = digits[i];
    }
  } else {
    chars[index] = digits[digits.length - 1];
  }
  return chars.join('').trimEnd();
}

export function formatOtpResendError(err: unknown): string {
  const clerkErr = err as {
    errors?: Array<{ code?: string; longMessage?: string; message?: string }>;
    message?: string;
  };
  const code = clerkErr?.errors?.[0]?.code;
  const raw =
    clerkErr?.errors?.[0]?.longMessage ||
    clerkErr?.errors?.[0]?.message ||
    clerkErr?.message ||
    '';

  if (code === 'too_many_requests' || /too many/i.test(raw)) {
    return 'Too many resend requests. Please wait a moment and try again.';
  }
  return raw || 'Unable to resend OTP. Please try again.';
}
