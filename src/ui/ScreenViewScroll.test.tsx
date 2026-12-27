import { fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView, Text } from 'react-native';

import { Screen } from './Screen';

jest.mock('@/design/ThemeProvider', () => ({ useColors: () => ({ raspberry: '#c00' }) }));

const scrollTo = jest.fn();

function renderView(view: string, rememberScroll = false) {
  return (
    <Screen pullToRefresh={false} view={view} rememberScroll={rememberScroll}>
      <Text>{view}</Text>
    </Screen>
  );
}

async function scrollList(content: string, y: number) {
  await screen.findByText(content);
  await fireEvent.scroll(screen.getByTestId('screen-scroll'), {
    nativeEvent: { contentOffset: { y, x: 0 } },
  });
}

describe('Screen: cambio de vista', () => {
  beforeEach(() => {
    scrollTo.mockReset();
    jest
      .spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, 'scrollTo')
      .mockImplementation(scrollTo);
  });

  it('opens the new view from the top and restores the remembered list on return', async () => {
    const rendered = await render(renderView('list', true));
    await scrollList('list', 640);

    await rendered.rerender(renderView('checkout'));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });

    await rendered.rerender(renderView('list', true));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 640, animated: false });
  });

  it('does not remember a view that did not ask for it', async () => {
    const rendered = await render(renderView('checkout'));
    await scrollList('checkout', 300);
    await rendered.rerender(renderView('list', true));
    await rendered.rerender(renderView('checkout'));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
  });
});
