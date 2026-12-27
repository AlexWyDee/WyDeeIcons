// Compiled by `npm test`, never run: checks which props TypeScript accepts.
import { Home, Search } from 'wydee-icons/round';
import { Home as OneFile } from 'wydee-icons/round/Home';

export const ok = [
  <Home fill="tonal" secondaryColor="tomato" size="1em" className="x" />,
  <Search fill="outline" />,
  <OneFile fill="solid" />,
];
export const rejected = [
  // @ts-expect-error Search is outline only
  <Search fill="solid" />,
  // @ts-expect-error not a fill
  <Home fill="red" />,
];
