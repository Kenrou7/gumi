import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_VIEW,
  DEFAULT_VIEW_KEY,
  loadViewMode,
  parseDefaultViewChoice,
  parseViewMode,
  saveDefaultViewChoice,
  saveViewMode,
  viewModeKey,
} from './viewMode';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn((k: string) => Promise.resolve(store.get(k) ?? null)),
      setItem: jest.fn((k: string, v: string) => {
        store.set(k, v);
        return Promise.resolve();
      }),
      removeItem: jest.fn((k: string) => {
        store.delete(k);
        return Promise.resolve();
      }),
    },
  };
});

describe('parseViewMode', () => {
  it('accepts only the two modes', () => {
    expect(parseViewMode('calendar')).toBe('calendar');
    expect(parseViewMode('list')).toBe('list');
    expect(parseViewMode('grid')).toBeNull();
    expect(parseViewMode(null)).toBeNull();
  });
});

describe('view mode storage', () => {
  it('defaults to calendar for teachers and list for students', async () => {
    expect(DEFAULT_VIEW).toEqual({ teacher: 'calendar', student: 'list' });
    expect(await loadViewMode('teacher', 'u-new')).toBe('calendar');
    expect(await loadViewMode('student', 'u-new')).toBe('list');
  });
  it('remembers the choice per user and per side', async () => {
    await saveViewMode('student', 'u1', 'calendar');
    expect(await loadViewMode('student', 'u1')).toBe('calendar');
    expect(await loadViewMode('student', 'u2')).toBe('list');
    expect(await loadViewMode('teacher', 'u1')).toBe('calendar');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(viewModeKey('student', 'u1'), 'calendar');
  });
  it('falls back to the default when the stored value is garbage', async () => {
    await AsyncStorage.setItem(viewModeKey('student', 'u3'), 'nope');
    expect(await loadViewMode('student', 'u3')).toBe('list');
  });
  it('keys signed-out visitors apart from accounts', () => {
    expect(viewModeKey('student', null)).toBe('gumi.classView.student.anon');
  });
});

describe('default view setting', () => {
  it('accepts auto plus the two views', () => {
    expect(parseDefaultViewChoice('auto')).toBe('auto');
    expect(parseDefaultViewChoice('list')).toBe('list');
    expect(parseDefaultViewChoice('x')).toBeNull();
  });
  it('overrides the per-side default but not a remembered pick', async () => {
    await AsyncStorage.setItem(DEFAULT_VIEW_KEY, 'list');
    expect(await loadViewMode('teacher', 'd1')).toBe('list');
    await saveViewMode('teacher', 'd1', 'calendar');
    expect(await loadViewMode('teacher', 'd1')).toBe('calendar');
  });
  it('changing it forgets the remembered picks so it takes effect', async () => {
    await saveViewMode('student', 'd2', 'calendar');
    await saveDefaultViewChoice('list', 'd2');
    expect(await loadViewMode('student', 'd2')).toBe('list');
    expect(await loadViewMode('teacher', 'd2')).toBe('list');
    await saveDefaultViewChoice('auto', 'd2');
    expect(await loadViewMode('teacher', 'd2')).toBe('calendar');
  });
});
