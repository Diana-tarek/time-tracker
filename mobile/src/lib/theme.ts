import { useColorScheme } from 'react-native';

const light = { bg: '#F5F6FA', card: '#FFFFFF', line: '#E4E7EE', text: '#141A2A', muted: '#667085', brand: '#4F46E5', good: '#059669', warn: '#D97706', bad: '#E11D48' };
const dark: typeof light = { bg: '#0E1220', card: '#171C2E', line: '#2A3147', text: '#EEF0F7', muted: '#98A1B8', brand: '#7C75FF', good: '#10B981', warn: '#F59E0B', bad: '#FB7185' };

export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);
export const space = { s: 8, m: 16, l: 24 };
