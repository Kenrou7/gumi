import { menuPosition } from './filterMenuLogic';

const window = { width: 360, height: 640 };

describe('menuPosition', () => {
  it('sits right under the button', () => {
    expect(menuPosition({ x: 100, y: 200, width: 90, height: 44 }, window)).toMatchObject({
      top: 248,
      left: 100,
    });
  });

  it('shifts left so it does not leave the screen', () => {
    const pos = menuPosition({ x: 330, y: 200, width: 20, height: 44 }, window);
    expect(pos.left + pos.minWidth).toBeLessThanOrEqual(352);
    expect(pos.maxWidth).toBe(window.width - pos.left - 8);
  });

  it('never starts left of the margin', () => {
    expect(menuPosition({ x: -20, y: 0, width: 90, height: 44 }, window).left).toBe(8);
  });
});
