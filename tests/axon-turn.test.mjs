import test from 'node:test';
import assert from 'node:assert/strict';
import {WIDTH,HEIGHT} from '../dist/island-model.mjs';
import {turn,depthColour,HOME_RISK} from '../dist/axon-view.mjs';

test('each quarter turn maps every world tile to one screen cell and back', () => {
  for (let r = 0; r < 4; r++) {
    const {SW,SH,toWorld,toScreen} = turn(r), seen = new Set();
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      const [sx,sy] = toScreen(x,y);
      assert.ok(sx >= 0 && sy >= 0 && sx < SW && sy < SH);
      assert.deepEqual(toWorld(sx,sy), [x,y]);
      seen.add(sy * SW + sx);
    }
    assert.equal(seen.size, WIDTH * HEIGHT);
  }
});

test('a world step turns with the board', () => {
  for (let r = 0; r < 4; r++) {
    const {toScreen,step} = turn(r), [ax,ay] = toScreen(5,5), [bx,by] = toScreen(6,5);
    assert.deepEqual(step(1,0), [bx - ax, by - ay]);
  }
});

test('deeper water is drawn darker, and home risk has three colours', () => {
  const lum = h => [1,3,5].map(k => parseInt(h.slice(k,k+2),16)).reduce((a,b) => a + b);
  assert.ok(lum(depthColour(.02)) > lum(depthColour(.3)) && lum(depthColour(.3)) > lum(depthColour(1.2)));
  assert.equal(new Set(Object.values(HOME_RISK)).size, 3);
});
