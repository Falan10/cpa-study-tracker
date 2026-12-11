// 数値直接入力用コンポーネント（バックスペースでの全消し・直接打ち込み・全角数字対応）
import React, { useState, useEffect, useRef } from 'react';

interface NumericInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  fallbackValue?: number;
  allowEmpty?: boolean;
  placeholder?: string;
  className?: string;
  required?: boolean;
}

/**
 * 全角数字を半角に変換し、数字以外の文字を除去する
 */
function sanitizeDigits(raw: string): string {
  const halfWidth = raw.replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xfee0));
  return halfWidth.replace(/[^0-9]/g, '');
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  min = 0,
  max,
  fallbackValue,
  allowEmpty = false,
  placeholder,
  className = '',
  required = false,
}) => {
  const [text, setText] = useState<string>(() => (value > 0 || !allowEmpty ? String(value) : ''));
  // 自身が直近で親に通知した値を保持し、入力中の意図しない上書きを防ぐ
  const lastEmittedValueRef = useRef<number>(value);

  useEffect(() => {
    if (value !== lastEmittedValueRef.current) {
      lastEmittedValueRef.current = value;
      setText(allowEmpty && value <= 0 ? '' : String(value));
    }
  }, [value, allowEmpty]);

  const emitChange = (nextValue: number) => {
    lastEmittedValueRef.current = nextValue;
    onChange(nextValue);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = sanitizeDigits(e.target.value);
    setText(digits);

    if (digits === '') {
      if (allowEmpty) {
        emitChange(0);
      }
      return;
    }

    let num = parseInt(digits, 10);
    if (max !== undefined && num > max) {
      num = max;
      setText(String(num));
    }
    emitChange(num);
  };

  const handleBlur = () => {
    if (text === '') {
      if (allowEmpty) {
        emitChange(0);
        return;
      }
      const fallback = fallbackValue !== undefined ? fallbackValue : min;
      setText(String(fallback));
      emitChange(fallback);
      return;
    }

    let num = parseInt(text, 10);
    if (Number.isNaN(num)) {
      const fallback = fallbackValue !== undefined ? fallbackValue : min;
      setText(String(fallback));
      emitChange(fallback);
      return;
    }

    if (num < min) num = min;
    if (max !== undefined && num > max) num = max;
    setText(String(num));
    emitChange(num);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={text}
      placeholder={placeholder}
      required={required}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
};
