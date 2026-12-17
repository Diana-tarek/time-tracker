import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useColors } from '../lib/theme';
import { Button, Field, Screen, T } from './ui';

type Mode = 'login' | 'register' | 'forgot';
const copy = {
  login: { title: 'Welcome back', subtitle: 'Sign in to clock your time', action: 'Sign in' },
  register: { title: 'Create account', subtitle: 'It only takes a minute', action: 'Register' },
  forgot: { title: 'Reset password', subtitle: 'We will email you a link', action: 'Send reset link' },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const { signIn, notice } = useAuth();
  const c = useColors();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  async function submit() {
    setError('');
    if (mode === 'register' && !name.trim()) return setError('Please enter your name');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email');
    if (mode !== 'forgot' && password.length < 8) return setError('Password needs at least 8 characters');
    setBusy(true);
    try {
      const body = { email: email.trim().toLowerCase(), password };
      if (mode === 'login') await signIn('/auth/login', body);
      else if (mode === 'register') await signIn('/auth/register', { ...body, name: name.trim() });
      else setSent((await request<{ message: string }>('/auth/forgot-password', undefined, 'POST', { email: body.email })).message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const link = { color: c.brand, textAlign: 'center' as const, padding: 6, fontWeight: '600' as const };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen title={copy[mode].title} subtitle={copy[mode].subtitle}>
        {notice ? <T style={{ color: c.warn }}>{notice}</T> : null}
        {mode === 'register' && <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        {mode !== 'forgot' && <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />}
        {error ? <T style={{ color: c.bad }}>{error}</T> : null}
        {sent ? <T style={{ color: c.good }}>{sent}</T> : null}
        <Button label={copy[mode].action} onPress={submit} busy={busy} />
        {mode === 'login' ? (
          <>
            <Link href="/forgot" style={link}>Forgot password?</Link>
            <Link href="/register" style={link}>Create a new account</Link>
          </>
        ) : (
          <Link href="/login" dismissTo style={link}>Back to sign in</Link>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
