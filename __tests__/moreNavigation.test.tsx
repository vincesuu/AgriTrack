import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import MoreScreen from '../src/screens/MoreScreen';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

test('More screen opens the Farm Map destination', async () => {
  mockNavigate.mockClear();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<MoreScreen />);
  });

  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({
        accessibilityLabel:
          'Farm Map. Explore farm locations across Bohol.',
      })
      .props.onPress();
  });

  expect(mockNavigate).toHaveBeenCalledWith('FarmMap');
  await ReactTestRenderer.act(async () => renderer.unmount());
}, 15000);
