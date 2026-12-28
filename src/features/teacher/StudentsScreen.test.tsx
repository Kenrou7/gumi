import { fireEvent, render, screen } from '@testing-library/react-native';

import type { StudentOverview } from './teacherApi';
import { STUDENTS_PAGE_SIZE, StudentsScreen } from './StudentsScreen';

const mockAvatarRenders = jest.fn();
const mockInvalidate = jest.fn();
let mockStudents: StudentOverview[] = [];

jest.mock('./useAsyncData', () => ({
  useBusinessData: () => ({
    state: { status: 'ready', businessId: 'b1', data: mockStudents },
    reload: jest.fn(),
  }),
}));
jest.mock('./teacherApi', () => ({ loadStudents: jest.fn() }));
jest.mock('./StudentContactPanel', () => ({
  StudentContactPanel: () => {
    const { Text: T } = jest.requireActual('react-native');
    return <T>panel contacto</T>;
  },
}));
jest.mock('./CreditsPanel', () => ({ CreditsPanel: () => null }));
jest.mock('@/lib/supabase/client', () => ({ getSupabase: jest.fn() }));
jest.mock('@/lib/query/useInvalidateBookings', () => ({
  useInvalidateBookings: () => mockInvalidate,
}));
jest.mock('@/features/vocabulary/useBusinessVocabulary', () => ({
  useBusinessVocabulary: () => ({ booker: { plural: 'clientes' } }),
}));
jest.mock('@/ui/Screen', () => ({
  Screen: ({ children }: { children: React.ReactNode }) => {
    const { View } = jest.requireActual('react-native');
    return <View>{children}</View>;
  },
}));
jest.mock('@/ui/Avatar', () => ({
  Avatar: ({ fullName }: { fullName: string }) => {
    mockAvatarRenders(fullName);
    return null;
  },
}));

function makeStudents(count: number): StudentOverview[] {
  return Array.from({ length: count }, (_, i) => ({
    userId: `u${i}`,
    fullName: `Alumno ${i}`,
    avatarPath: null,
    blocked: false,
    credits: 2,
    nextExpiry: null,
  }));
}

describe('StudentsScreen', () => {
  beforeEach(() => mockAvatarRenders.mockClear());

  it('draws one page and loads the rest with "Ver más"', async () => {
    mockStudents = makeStudents(STUDENTS_PAGE_SIZE + 20);
    await render(<StudentsScreen />);

    expect(screen.getAllByText(/^Alumno \d+$/)).toHaveLength(STUDENTS_PAGE_SIZE);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver más (20)' }));
    expect(screen.getAllByText(/^Alumno \d+$/)).toHaveLength(STUDENTS_PAGE_SIZE + 20);
    expect(screen.queryByRole('button', { name: /Ver más/ })).toBeNull();
  });

  it('re-renders only the row whose contact is opened', async () => {
    mockStudents = makeStudents(STUDENTS_PAGE_SIZE);
    await render(<StudentsScreen />);
    mockAvatarRenders.mockClear();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver contacto' }).at(3)!);

    expect(screen.getByText('panel contacto')).toBeOnTheScreen();
    expect(mockAvatarRenders.mock.calls).toEqual([['Alumno 3']]);
  });
});
