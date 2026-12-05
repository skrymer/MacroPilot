import { scanFrame } from './scanFrame';

describe('scanFrame', () => {
  it.each([
    // A phone 360 dp wide: 32 dp each side of the frame, which is narrower than its cap.
    [360, 800, { width: 296, height: 150, top: 261 }],
    // A narrow phone, 320 dp: the frame keeps 32 dp each side.
    [320, 568, { width: 256, height: 150, top: 163.56 }],
    // A wide one, 600 dp: the frame stops at 340 dp.
    [600, 960, { width: 340, height: 150, top: 328.2 }],
  ])('places an EAN-13’s frame on a screen %i dp by %i dp', (width, height, frame) => {
    // Given a screen of that size

    // When the frame is placed
    const placed = scanFrame(width, height);

    // Then it is 32 dp in from each side up to 340 dp wide, 150 dp high, centred at 42% of the height
    expect(placed.width).toBe(frame.width);
    expect(placed.height).toBe(frame.height);
    expect(placed.top).toBeCloseTo(frame.top, 2);
  });
});
