import { useRef } from 'react';

export default function OtpCodeInput({
  value = '',
  onChange,
  disabled = false,
  hasError = false,
  idPrefix = 'otp-digit',
}) {
  const inputsRef = useRef([]);
  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] || '');

  const emit = (nextDigits) => {
    onChange(nextDigits.join('').replace(/\D/g, '').slice(0, 6));
  };

  const handleChange = (idx) => (event) => {
    const raw = event.target.value.replace(/\D/g, '');
    if (!raw) {
      const next = [...digits];
      next[idx] = '';
      emit(next);
      return;
    }

    // Handle multi-digit typing/autofill
    const next = [...digits];
    let cursor = idx;
    for (const ch of raw) {
      if (cursor >= 6) break;
      next[cursor] = ch;
      cursor += 1;
    }
    emit(next);
    const focusIdx = Math.min(cursor, 5);
    inputsRef.current[focusIdx]?.focus();
  };

  const handleKeyDown = (idx) => (event) => {
    if (event.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits];
        next[idx] = '';
        emit(next);
      } else if (idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        emit(next);
        inputsRef.current[idx - 1]?.focus();
      }
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    } else if (event.key === 'ArrowRight' && idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    emit(next);
    const focusIdx = Math.min(pasted.length, 5);
    inputsRef.current[focusIdx]?.focus();
  };

  return (
    <div
      className="grid grid-cols-6 gap-2 sm:gap-2.5"
      role="group"
      aria-label="6-digit verification code"
      onPaste={handlePaste}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          id={`${idPrefix}-${idx}`}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={digit}
          onChange={handleChange(idx)}
          onKeyDown={handleKeyDown(idx)}
          aria-label={`Digit ${idx + 1}`}
          className={`arena-input h-12 sm:h-14 w-full rounded-DEFAULT border text-center font-mono text-[22px] font-bold tracking-wider tabular-nums focus:outline-none disabled:opacity-50 ${
            hasError ? 'input-error' : ''
          }`}
        />
      ))}
    </div>
  );
}
