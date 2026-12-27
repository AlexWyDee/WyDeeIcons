export const SHAPES = ['sharp', 'soft', 'round'];
export const FILLS = ['outline', 'solid', 'tonal'];

const words = (name) => name.replace(/['’]/g, '').replace(/(\d)\/(\d)/g, '$1 of $2').split(/[^A-Za-z0-9]+/).filter(Boolean);

/** "Command Key Box 2" -> "command-key-box-2" */
export const toSlug = (name) => words(name).join('-').toLowerCase();

/** "Command Key Box 2" -> "CommandKeyBox2". Names that start with a digit get an "Icon" prefix. */
export const toComponent = (name) => {
  const pascal = words(name).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return /^\d/.test(pascal) ? `Icon${pascal}` : pascal;
};

/** Figma descriptions are comma-separated search words. */
export const toTags = (description = '') => [
  ...new Set(description.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)),
];
